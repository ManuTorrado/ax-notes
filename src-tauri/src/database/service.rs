use super::repository::{PageRecord, Repository};
use serde_json::Value;
use std::path::Path;

pub struct NotesService(Repository);

impl NotesService {
    pub fn open(path: &Path) -> Result<Self, Box<dyn std::error::Error>> {
        Repository::open(path).map(Self)
    }

    pub(crate) fn load(&self) -> Result<Vec<Value>, String> {
        self.0
            .documents()
            .map_err(|e| e.to_string())?
            .iter()
            .map(|doc| serde_json::from_str(doc).map_err(|e| e.to_string()))
            .collect()
    }

    pub(crate) fn save(&self, pages: &[Value]) -> Result<(), String> {
        self.update(pages, &[])
    }

    pub(crate) fn update(&self, pages: &[Value], removed: &[String]) -> Result<(), String> {
        let mut records = Vec::with_capacity(pages.len());
        for page in pages {
            let id = page["id"]
                .as_str()
                .filter(|s| !s.is_empty())
                .ok_or("Missing page ID")?;
            if !page["title"].is_string() || !page["rows"].is_array() {
                return Err("Invalid page".into());
            }
            records.push(PageRecord {
                id,
                document: page.to_string(),
            });
        }
        self.0.update(&records, removed).map_err(|e| e.to_string())
    }

    pub(super) fn load_plugins(&self) -> Result<Vec<Value>, String> {
        let json = self.0.manifests().map_err(|e| e.to_string())?;
        serde_json::from_str(&json).map_err(|e| e.to_string())
    }

    pub(super) fn save_plugins(&self, plugins: &[Value]) -> Result<(), String> {
        let json = serde_json::to_string(plugins).map_err(|e| e.to_string())?;
        self.0.save_manifests(&json).map_err(|e| e.to_string())
    }

    pub(crate) fn plugin_enabled(&self, native: &str) -> Result<bool, String> {
        Ok(self
            .load_plugins()?
            .iter()
            .any(|plugin| plugin["native"] == native && plugin["enabled"] == true))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn plugin_registry_round_trip() {
        let service = NotesService::open(Path::new(":memory:")).unwrap();
        assert!(service.load_plugins().unwrap().is_empty());
        let plugins = [
            json!({"native":"git","enabled":true}),
            json!({"native":"agents","enabled":false}),
        ];
        service.save_plugins(&plugins).unwrap();
        assert_eq!(service.load_plugins().unwrap(), plugins);
        assert!(service.plugin_enabled("git").unwrap());
        assert!(!service.plugin_enabled("agents").unwrap());
        service.save_plugins(&[]).unwrap();
        assert!(!service.plugin_enabled("git").unwrap());
    }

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
            let db = NotesService::open(&path).unwrap();
            assert!(db.load().unwrap().is_empty());
            db.save(&pages).unwrap();
            pages[0]["title"] = json!("New");
            db.save(&pages[..1]).unwrap();
            assert!(db
                .save(&[json!({"id":"z","title":"error","rows":[]}), json!({})])
                .is_err());
        }
        assert_eq!(NotesService::open(&path).unwrap().load().unwrap(), pages);
        std::fs::remove_file(path).unwrap();
    }
}
