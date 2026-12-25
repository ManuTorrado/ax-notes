use rusqlite::{params, Connection};
use serde_json::Value;
use std::{path::Path, sync::Mutex};

pub struct Database(Mutex<Connection>);

impl Database {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        let db = Connection::open(path)?;
        db.execute_batch(
            "CREATE TABLE IF NOT EXISTS pages (
            position INTEGER PRIMARY KEY,
            id TEXT NOT NULL UNIQUE,
            document TEXT NOT NULL CHECK(json_valid(document))
        );",
        )?;
        Ok(Self(Mutex::new(db)))
    }

    fn load(&self) -> Result<Vec<Value>, String> {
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

    fn save(&self, pages: &[Value]) -> Result<(), String> {
        let mut db = self.0.lock().map_err(|e| e.to_string())?;
        let tx = db.transaction().map_err(|e| e.to_string())?;
        for page in pages {
            let id = page["id"]
                .as_str()
                .filter(|s| !s.is_empty())
                .ok_or("Página sin identificador")?;
            if !page["title"].is_string() || !page["rows"].is_array() {
                return Err("Página inválida".into());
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
pub async fn load_pages(db: tauri::State<'_, Database>) -> Result<Vec<Value>, String> {
    db.load()
}

#[tauri::command]
pub async fn save_pages(db: tauri::State<'_, Database>, pages: Vec<Value>) -> Result<(), String> {
    db.save(&pages)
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
            json!({"id":"z","title":"Álgebra","rows":[{"cols":2,"items":[{"text":"$$x$$","col":1}]}]}),
            json!({"id":"a","title":"","rows":[]}),
        ];
        {
            let db = Database::open(&path).unwrap();
            assert!(db.load().unwrap().is_empty());
            db.save(&pages).unwrap();
            pages[0]["title"] = json!("Nuevo");
            db.save(&pages[..1]).unwrap();
            assert!(db
                .save(&[json!({"id":"z","title":"error","rows":[]}), json!({})])
                .is_err());
        }
        assert_eq!(Database::open(&path).unwrap().load().unwrap(), pages);
        std::fs::remove_file(path).unwrap();
    }
}
