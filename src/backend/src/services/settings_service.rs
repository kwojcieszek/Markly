use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use crate::models::app_settings::AppSettings;

const SETTINGS_FILE_NAME: &str = "settings.json";

/// Loads and persists application settings as JSON in the application config directory.
pub struct SettingsService
{
    file_path: PathBuf,
    settings: Mutex<AppSettings>,
}

impl SettingsService
{
    pub fn new(config_dir: PathBuf) -> Self
    {
        let file_path = config_dir.join(SETTINGS_FILE_NAME);
        let settings = Self::load(&file_path);

        Self
        {
            file_path,
            settings: Mutex::new(settings),
        }
    }

    pub fn get(&self) -> AppSettings
    {
        self.settings
            .lock()
            .map(|settings| settings.clone())
            .unwrap_or_default()
    }

    pub fn save(&self, settings: AppSettings) -> Result<AppSettings, String>
    {
        let normalized = settings.normalized();
        let json = serde_json::to_string_pretty(&normalized).map_err(|error| error.to_string())?;

        if let Some(parent) = self.file_path.parent()
        {
            fs::create_dir_all(parent).map_err(|error| error.to_string())?;
        }

        fs::write(&self.file_path, json).map_err(|error| error.to_string())?;

        let mut current = self.settings.lock().map_err(|error| error.to_string())?;

        *current = normalized.clone();

        Ok(normalized)
    }

    fn load(file_path: &Path) -> AppSettings
    {
        fs::read_to_string(file_path)
            .ok()
            .and_then(|json| serde_json::from_str::<AppSettings>(&json).ok())
            .map(AppSettings::normalized)
            .unwrap_or_default()
    }
}
