use tauri::State;

use crate::models::library::Library;
use crate::services::library_service::LibraryService;

#[tauri::command]
pub fn get_library(service: State<'_, LibraryService>) -> Result<Library, String>
{
    service.get()
}

#[tauri::command]
pub fn add_recent(service: State<'_, LibraryService>, path: String, is_directory: bool) -> Result<Library, String>
{
    service.add_recent(path, is_directory)
}

#[tauri::command]
pub fn remove_recent(service: State<'_, LibraryService>, path: String) -> Result<Library, String>
{
    service.remove_recent(path)
}

#[tauri::command]
pub fn clear_recent(service: State<'_, LibraryService>) -> Result<Library, String>
{
    service.clear_recent()
}

#[tauri::command]
pub fn toggle_favorite(service: State<'_, LibraryService>, path: String, is_directory: bool) -> Result<Library, String>
{
    service.toggle_favorite(path, is_directory)
}
