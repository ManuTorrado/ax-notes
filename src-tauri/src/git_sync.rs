use crate::database::NotesService;
use serde_json::Value;
use std::{
    fs,
    io::Write,
    path::Path,
    process::{Command, Stdio},
    sync::Mutex,
};
use tauri::Manager;

type Result<T> = std::result::Result<T, String>;
const BRANCH: &str = "refs/heads/ax-notes";
static SYNC: Mutex<()> = Mutex::new(());

struct Repo<'a>(&'a Path);
impl Repo<'_> {
    fn run(&self, args: &[&str], input: &str) -> Result<String> {
        let mut child = Command::new("git")
            .current_dir(self.0)
            .args([
                "-c",
                "core.hooksPath=/dev/null",
                "-c",
                "user.name=Ax Notes",
                "-c",
                "user.email=ax-notes@localhost",
                "-c",
                "protocol.ext.allow=never",
            ])
            .args(args)
            .env("GIT_TERMINAL_PROMPT", "0")
            .env(
                "GIT_SSH_COMMAND",
                "ssh -o BatchMode=yes -o ConnectTimeout=15",
            )
            .env_remove("GIT_DIR")
            .env_remove("GIT_WORK_TREE")
            .env_remove("GIT_INDEX_FILE")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .map_err(|_| "Could not run Git. Check that Git is installed.")?;
        let sent = child.stdin.take().unwrap().write_all(input.as_bytes());
        let out = child.wait_with_output().map_err(|e| e.to_string())?;
        if !out.status.success() || sent.is_err() {
            return Err(
                "Git failed. Check the repository, permissions and credentials, then retry.".into(),
            );
        }
        String::from_utf8(out.stdout)
            .map(|s| s.trim().to_owned())
            .map_err(|_| "Invalid Git response.".into())
    }
    fn snapshot(&self, rev: &str) -> Result<Vec<Value>> {
        if rev.is_empty() {
            return Ok(vec![]);
        }
        let tree = self.run(&["ls-tree", "--name-only", rev], "")?;
        if tree != "notes.json" {
            return Err("The ax-notes branch contains other files. Use another repository.".into());
        }
        let data = self.run(&["show", &format!("{rev}:notes.json")], "")?;
        let pages: Vec<Value> =
            serde_json::from_str(&data).map_err(|_| "Invalid notes.json format.")?;
        validate(&pages)?;
        Ok(pages)
    }
}

fn validate(pages: &[Value]) -> Result<()> {
    let mut ids = std::collections::HashSet::new();
    let valid_id = |v: &Value| {
        v.as_str().is_some_and(|s| {
            !s.is_empty()
                && s.len() <= 128
                && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
        })
    };
    let valid = pages.iter().all(|p| {
        let mut children = std::collections::HashSet::new();
        valid_id(&p["id"])
            && ids.insert(&p["id"])
            && p["title"].is_string()
            && p["rows"].as_array().is_some_and(|rows| {
                rows.iter().all(|r| {
                    let n = r["cols"].as_u64().unwrap_or(0);
                    valid_id(&r["id"])
                        && children.insert(&r["id"])
                        && (1..=4).contains(&n)
                        && r["items"].as_array().is_some_and(|items| {
                            items.iter().all(|b| {
                                valid_id(&b["id"])
                                    && children.insert(&b["id"])
                                    && b["text"].is_string()
                                    && b["done"].is_boolean()
                                    && b["col"].as_u64().is_some_and(|x| x < n)
                                    && b["kind"].as_u64().is_some_and(|x| x <= 15)
                            })
                        })
                })
            })
    });
    if valid {
        Ok(())
    } else {
        Err("Invalid or duplicate pages. Sync stopped.".into())
    }
}

fn sync(dir: &Path, remote: &str, db: &NotesService) -> Result<usize> {
    let _guard = SYNC
        .try_lock()
        .map_err(|_| "Sync is already in progress.")?;
    if remote.chars().any(char::is_control)
        || !(Path::new(remote).is_absolute()
            || remote.starts_with("git@")
            || remote.starts_with("ssh://git@")
            || remote.starts_with("https://") && !remote.contains('@') && !remote.contains('?'))
    {
        return Err(
            "Use an HTTPS URL without credentials, SSH with git@ or an absolute path.".into(),
        );
    }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let git = Repo(dir);
    git.run(&["init", "--bare", "-q", "."], "")?;
    let key = git.run(&["hash-object", "--stdin"], remote)?;
    let reference = format!("refs/ax-bases/{key}");
    let base = git.run(&["for-each-ref", "--format=%(objectname)", &reference], "")?;
    let old = git.snapshot(&base)?;
    let head = if git
        .run(&["ls-remote", "--heads", "--", remote, BRANCH], "")?
        .is_empty()
    {
        String::new()
    } else {
        git.run(
            &[
                "fetch",
                "--no-tags",
                "--no-recurse-submodules",
                "--",
                remote,
                BRANCH,
            ],
            "",
        )?;
        git.run(&["rev-parse", "FETCH_HEAD"], "")?
    };
    let incoming = git.snapshot(&head)?;
    let local = db.load()?;
    validate(&local)?;
    // Only propagate deletions when the surviving version has not changed.
    let mut merged = local.clone();
    let mut removed = Vec::new();
    if !head.is_empty() {
        merged.retain(|p| {
            if old.contains(p) && !incoming.iter().any(|q| q["id"] == p["id"]) {
                removed.push(p["id"].as_str().unwrap().to_owned());
                return false;
            }
            true
        });
    }
    let mut conflicts = 0;
    for page in &incoming {
        let Some(i) = merged.iter().position(|p| p["id"] == page["id"]) else {
            if !old.contains(page) {
                merged.push(page.clone());
            }
            continue;
        };
        let original = old.iter().find(|p| p["id"] == page["id"]);
        if merged[i] == *page || original == Some(page) {
            continue;
        }
        if original == Some(&merged[i]) {
            merged[i] = page.clone();
            continue;
        }
        let mut copy = page.clone();
        copy["id"] = Value::String(format!(
            "conflict-{}",
            git.run(&["hash-object", "--stdin"], &page.to_string())?
        ));
        copy["title"] = Value::String(format!(
            "{} (remote conflict)",
            page["title"].as_str().unwrap()
        ));
        if !merged.iter().any(|p| p["id"] == copy["id"]) {
            merged.push(copy);
            conflicts += 1
        }
    }
    if merged.is_empty() {
        let mut blank = serde_json::json!({"title":"","rows":[]});
        blank["id"] = Value::String(format!("empty-{}", head));
        merged.push(blank);
    }
    // Preserve remote order to avoid redundant commits between devices.
    merged.sort_by_key(|p| {
        incoming
            .iter()
            .position(|q| q["id"] == p["id"])
            .unwrap_or(usize::MAX)
    });
    let commit = if merged == incoming && !head.is_empty() {
        head
    } else {
        let data = serde_json::to_string_pretty(&merged).map_err(|e| e.to_string())?;
        let blob = git.run(&["hash-object", "-w", "--stdin"], &data)?;
        let tree = git.run(&["mktree"], &format!("100644 blob {blob}\tnotes.json\n"))?;
        let mut args = vec!["commit-tree", &tree, "-m", "Sync notes"];
        if !head.is_empty() {
            args.extend(["-p", &head]);
        }
        let commit = git.run(&args, "")?;
        git.run(&["push", "--", remote, &format!("{commit}:{BRANCH}")], "")?;
        commit
    };
    if db.load()? != local {
        return Err("Notes changed during sync. Sync again.".into());
    }
    db.update(&merged, &removed)?;
    git.run(&["update-ref", &reference, &commit], "")?;
    Ok(conflicts)
}

#[tauri::command]
pub async fn sync_git(app: tauri::AppHandle, remote: String) -> Result<usize> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = app
            .path()
            .app_data_dir()
            .map_err(|e| e.to_string())?
            .join("git-cache");
        let db = app.state::<NotesService>();
        if !db.plugin_enabled("git")? {
            return Err("Enable the Git plugin.".into());
        }
        sync(&dir, &remote, &db)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn round_trip() {
        let path = std::env::temp_dir().join(format!(
            "ax-git-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&path).unwrap();
        let remote = path.join("notes.git");
        fs::create_dir(&remote).unwrap();
        Repo(&remote).run(&["init", "--bare", "."], "").unwrap();
        let url = remote.to_str().unwrap();
        let a = NotesService::open(&path.join("a.db")).unwrap();
        let b = NotesService::open(&path.join("b.db")).unwrap();
        assert!(!a.plugin_enabled("git").unwrap());
        let ca = path.join("a");
        let cb = path.join("b");
        let mut page = json!({"title":"Note","id":"p","rows":[{"id":"r","cols":2,"items":[{"id":"b","text":"$$x$$","done":false,"kind":0,"col":1}]}]});
        a.save(&[page.clone()]).unwrap();
        sync(&ca, url, &a).unwrap();
        sync(&cb, url, &b).unwrap();
        assert_eq!(b.load().unwrap()[0], page);
        page["title"] = json!("Remote");
        b.save(&[page.clone()]).unwrap();
        sync(&cb, url, &b).unwrap();
        sync(&ca, url, &a).unwrap();
        assert_eq!(a.load().unwrap()[0], page);
        page["title"] = json!("B");
        b.save(&[page.clone()]).unwrap();
        sync(&cb, url, &b).unwrap();
        page["title"] = json!("A");
        a.save(&[page.clone()]).unwrap();
        assert_eq!(sync(&ca, url, &a).unwrap(), 1);
        assert_eq!(sync(&cb, url, &b).unwrap(), 0);
        assert_eq!(b.load().unwrap(), a.load().unwrap());
        assert_eq!(a.load().unwrap().len(), 2);
        assert_eq!(sync(&ca, url, &a).unwrap(), 0);
        a.update(&[], &["p".into()]).unwrap();
        sync(&ca, url, &a).unwrap();
        sync(&cb, url, &b).unwrap();
        assert_eq!(b.load().unwrap(), a.load().unwrap());
        assert_eq!(b.load().unwrap().len(), 1);
        drop((a, b));
        fs::remove_dir_all(path).unwrap();
    }
}
