mod repository;
mod schema;
mod service;

use serde_json::Value;
pub use service::NotesService;

#[tauri::command]
pub async fn delete_page(
    db: tauri::State<'_, NotesService>,
    id: String,
    updates: Vec<Value>,
) -> Result<(), String> {
    db.update(&updates, &[id])
}

#[tauri::command]
pub async fn load_pages(db: tauri::State<'_, NotesService>) -> Result<Vec<Value>, String> {
    db.load()
}

#[tauri::command]
pub async fn save_pages(
    db: tauri::State<'_, NotesService>,
    pages: Vec<Value>,
) -> Result<(), String> {
    db.save(&pages)
}

#[tauri::command]
pub async fn load_plugins(db: tauri::State<'_, NotesService>) -> Result<Vec<Value>, String> {
    db.load_plugins()
}

#[tauri::command]
pub async fn save_plugins(
    db: tauri::State<'_, NotesService>,
    plugins: Vec<Value>,
) -> Result<(), String> {
    db.save_plugins(&plugins)
}
