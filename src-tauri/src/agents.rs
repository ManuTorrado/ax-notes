pub mod mcp;
use crate::database::NotesService;
use serde_json::{json, Value};
use std::{
    io::{Read, Write},
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};
use tauri::ipc::Channel;
const FAILED: &str = "Agent failed. Check your CLI login and version.";
fn request(agent: &str, prompt: String, access: Channel<Value>) -> Result<String, String> {
    if prompt.trim().is_empty() || prompt.len() > 128 * 1024 {
        return Err("Enter a prompt up to 128 KiB.".into());
    }
    if !matches!(agent, "codex" | "claude") {
        return Err("Unknown agent.".into());
    }
    let bridge = mcp::Bridge::new(access)?;
    let url = bridge.url();
    let mut command = match agent {
        "codex" => {
            let mut c = Command::new("codex");
            c.args([
                "exec",
                "--ignore-user-config",
                "--ephemeral",
                "--skip-git-repo-check",
                "--sandbox",
                "read-only",
                "-c",
                "features.shell_tool=false",
                "-c",
                &format!("mcp_servers.axnotes.url={url:?}"),
                "-c",
                r#"mcp_servers.axnotes.default_tools_approval_mode="approve""#,
                "-",
            ]);
            c
        }
        "claude" => {
            let mut c = Command::new("claude");
            c.args([
                "-p",
                "--output-format",
                "text",
                "--tools",
                "",
                "--strict-mcp-config",
                "--mcp-config",
                &json!({"mcpServers":{"axnotes":{"type":"http","url":url}}}).to_string(),
                "--allowedTools",
                "mcp__axnotes__read_page",
                "mcp__axnotes__append_page",
                "--disable-slash-commands",
                "--no-session-persistence",
            ]);
            c
        }
        _ => return Err("Unknown agent.".into()),
    };
    let mut child = command
        .current_dir(std::env::temp_dir())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "Could not start the agent. Check your PATH.")?;
    let mut input = child.stdin.take().unwrap();
    let output = child.stdout.take().unwrap();
    let writer = thread::spawn(move || input.write_all(prompt.as_bytes()));
    let reader = thread::spawn(move || {
        let mut answer = String::new();
        output.take(524289).read_to_string(&mut answer)?;
        Ok::<_, std::io::Error>(answer)
    });
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(status)) => {
                if !status.success() {
                    return Err(FAILED.into());
                }
                writer.join().map_err(|_| FAILED)?.map_err(|_| FAILED)?;
                let answer = reader.join().map_err(|_| FAILED)?.map_err(|_| FAILED)?;
                if answer.len() > 524288 || answer.trim().is_empty() {
                    return Err(FAILED.into());
                }
                return Ok(answer.trim().into());
            }
            Ok(None) if start.elapsed() < Duration::from_secs(120) => {
                bridge.poll();
                thread::sleep(Duration::from_millis(20))
            }
            result => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(if result.is_err() {
                    FAILED
                } else {
                    "Agent timed out."
                }
                .into());
            }
        }
    }
}
#[tauri::command]
pub async fn ask_agent(
    db: tauri::State<'_, NotesService>,
    agent: String,
    prompt: String,
    access: Channel<Value>,
) -> Result<String, String> {
    if !db.plugin_enabled("agents")? {
        return Err("Enable Agents.".into());
    }
    tauri::async_runtime::spawn_blocking(move || request(&agent, prompt, access))
        .await
        .map_err(|_| FAILED)?
}
#[cfg(test)]
#[test]
fn rejects_invalid_requests() {
    let request = |agent: &str, prompt| request(agent, prompt, Channel::new(|_| Ok(())));
    assert!(request("sh", "hello".into()).is_err());
    assert!(request("codex", " ".into()).is_err());
    assert!(request("claude", "x".repeat(131073)).is_err());
}
