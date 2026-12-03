use tauri::{AppHandle, Emitter, State};

use crate::models::app_settings::AppSettings;
use crate::services::settings_service::SettingsService;

const SETTINGS_CHANGED_EVENT: &str = "settings-changed";

#[tauri::command]
pub fn get_settings(service: State<'_, SettingsService>) -> AppSettings
{
    service.get()
}

#[tauri::command]
pub fn save_settings(
    app: AppHandle,
    service: State<'_, SettingsService>,
    settings: AppSettings,
) -> Result<AppSettings, String>
{
    let saved = service.save(settings)?;

    broadcast(&app, &saved)?;

    Ok(saved)
}

#[tauri::command]
pub fn reset_settings(app: AppHandle, service: State<'_, SettingsService>) -> Result<AppSettings, String>
{
    let saved = service.save(AppSettings::default())?;

    broadcast(&app, &saved)?;

    Ok(saved)
}

fn broadcast(app: &AppHandle, settings: &AppSettings) -> Result<(), String>
{
    app.emit(SETTINGS_CHANGED_EVENT, settings).map_err(|error| error.to_string())
}
