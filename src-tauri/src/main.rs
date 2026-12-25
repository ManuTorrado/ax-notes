#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod database;
mod agents;
mod git_sync;
use tauri::Manager;
fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            app.manage(database::NotesService::open(&dir.join("notes.sqlite3"))?);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            database::load_pages,
            database::delete_page,
            git_sync::sync_git,
            agents::ask_agent,
            agents::mcp::resolve_page_access,
            database::save_pages,
            database::load_plugins,
            database::save_plugins
        ])
        .run(tauri::generate_context!())
        .expect("Could not start Ax Notes");
}
