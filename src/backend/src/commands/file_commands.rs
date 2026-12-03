use tauri::State;

use crate::models::dir_entry::DirEntry;
use crate::services::file_service::FileService;
use crate::services::startup_service::StartupService;

#[tauri::command]
pub fn read_text_file(path: String) -> Result<String, String>
{
    FileService::read_text(&path)
}

#[tauri::command]
pub fn write_text_file(path: String, content: String) -> Result<(), String>
{
    FileService::write_text(&path, &content)
}

#[tauri::command]
pub fn list_directory(path: String, show_all_files: bool) -> Result<Vec<DirEntry>, String>
{
    FileService::list_directory(&path, show_all_files)
}

#[tauri::command]
pub fn get_startup_file(startup: State<'_, StartupService>) -> Option<String>
{
    startup.file_path()
}
