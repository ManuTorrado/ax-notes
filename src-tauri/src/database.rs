use rusqlite::{params, Connection};
use serde_json::Value;
use std::{path::Path, sync::Mutex};

pub struct Database(Mutex<Connection>);

impl Database {
    pub(crate) fn plugin_enabled(&self, native: &str) -> Result<bool, String> {
        self.0.lock().map_err(|e|e.to_string())?.query_row("SELECT EXISTS(SELECT 1 FROM plugin_registry,json_each(manifests) WHERE json_extract(value,'$.native')=?1 AND json_extract(value,'$.enabled')=1)",[native],|r|r.get(0)).map_err(|e|e.to_string())
    }
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        let db = Connection::open(path)?;
        db.execute_batch(
            "CREATE TABLE IF NOT EXISTS pages (
            position INTEGER PRIMARY KEY,
            id TEXT NOT NULL UNIQUE,
            document TEXT NOT NULL CHECK(json_valid(document))
        );
        CREATE TABLE IF NOT EXISTS plugin_registry (
        id INTEGER PRIMARY KEY CHECK(id=1),
        manifests TEXT NOT NULL CHECK(json_valid(manifests))
        );
        INSERT OR IGNORE INTO plugin_registry VALUES(1,'[]');",
        )?;
        Ok(Self(Mutex::new(db)))
    }

    pub(crate) fn load(&self) -> Result<Vec<Value>, String> {
        let db = self.0.lock().map_err(|e| e.to_string())?;
        let mut query = db
            .prepare("SELECT document FROM pages ORDER BY position")
            .map_err(|e| e.to_string())?;
        let rows = query
            .query_map([], |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        rows.map(|row| {
            serde_json::from_str(&row.map_err(|e| e.to_string())?).map_err(|e| e.to_string())
        })
        .collect()
    }

    pub(crate) fn save(&self, pages: &[Value]) -> Result<(), String> {
        self.update(pages, &[])
    }

    pub(crate) fn update(&self, pages: &[Value], removed: &[String]) -> Result<(), String> {
        let mut db = self.0.lock().map_err(|e| e.to_string())?;
        let tx = db.transaction().map_err(|e| e.to_string())?;
        for id in removed {
            tx.execute("DELETE FROM pages WHERE id=?1", [id])
                .map_err(|e| e.to_string())?;
        }
        for page in pages {
            let id = page["id"]
                .as_str()
                .filter(|s| !s.is_empty())
                .ok_or("Missing page ID")?;
            if !page["title"].is_string() || !page["rows"].is_array() {
                return Err("Invalid page".into());
            }
            tx.execute(
                "INSERT INTO pages(id,document) VALUES (?1,?2)
            ON CONFLICT(id) DO UPDATE SET document=excluded.document
            WHERE pages.document <> excluded.document",
                params![id, page.to_string()],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.commit().map_err(|e| e.to_string())
    }
}

#[tauri::command]
pub async fn delete_page(
    db: tauri::State<'_, Database>,
    id: String,
    updates: Vec<Value>,
) -> Result<(), String> {
    db.update(&updates, &[id])
}

#[tauri::command]
pub async fn load_pages(db: tauri::State<'_, Database>) -> Result<Vec<Value>, String> {
    db.load()
}

#[tauri::command]
pub async fn save_pages(db: tauri::State<'_, Database>, pages: Vec<Value>) -> Result<(), String> {
    db.save(&pages)
}

#[tauri::command]
pub async fn load_plugins(db: tauri::State<'_, Database>) -> Result<Value, String> {
    let json: String =
        db.0.lock()
            .map_err(|e| e.to_string())?
            .query_row(
                "SELECT manifests FROM plugin_registry WHERE id=1",
                [],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;
    serde_json::from_str(&json).map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn save_plugins(
    db: tauri::State<'_, Database>,
    plugins: Vec<Value>,
) -> Result<(), String> {
    let json = serde_json::to_string(&plugins).map_err(|e| e.to_string())?;
    db.0.lock()
        .map_err(|e| e.to_string())?
        .execute("UPDATE plugin_registry SET manifests=?1 WHERE id=1", [json])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn reopen_update_and_rollback() {
        let path = std::env::temp_dir().join(format!(
            "ax-test-{}-{}.sqlite",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let mut pages = vec![
            json!({"id":"z","title":"Algebra","rows":[{"cols":2,"items":[{"text":"$$x$$","col":1}]}]}),
            json!({"id":"a","title":"","rows":[]}),
        ];
        {
            let db = Database::open(&path).unwrap();
            assert!(db.load().unwrap().is_empty());
            db.save(&pages).unwrap();
            pages[0]["title"] = json!("New");
            db.save(&pages[..1]).unwrap();
            assert!(db
                .save(&[json!({"id":"z","title":"error","rows":[]}), json!({})])
                .is_err());
        }
        assert_eq!(Database::open(&path).unwrap().load().unwrap(), pages);
        std::fs::remove_file(path).unwrap();
    }
}
