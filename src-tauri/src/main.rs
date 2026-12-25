#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod database;
use tauri::Manager;
fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            app.manage(database::Database::open(&dir.join("notes.sqlite3"))?);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            database::load_pages,
            database::save_pages
        ])
        .run(tauri::generate_context!())
        .expect("No se pudo iniciar Ax Notes");
}
