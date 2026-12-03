use serde::{Deserialize, Serialize};

use super::theme_mode::ThemeMode;
use super::view_mode::ViewMode;
use super::window_startup_mode::WindowStartupMode;

const MIN_FONT_SIZE: u32 = 8;
const MAX_FONT_SIZE: u32 = 48;
const DEFAULT_FONT_SIZE: u32 = 15;
const MIN_UNDO_LIMIT: u32 = 1;
const MAX_UNDO_LIMIT: u32 = 1000;
const DEFAULT_UNDO_LIMIT: u32 = 50;
const SYSTEM_LANGUAGE: &str = "system";
const SUPPORTED_LANGUAGES: [&str; 7] = [SYSTEM_LANGUAGE, "en", "pl", "de", "es", "fr", "it"];
const DEFAULT_PLANT_UML_SERVER: &str = "https://www.plantuml.com/plantuml";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppSettings
{
    pub theme: ThemeMode,
    pub language: String,
    pub font_family: String,
    pub editor_font_family: String,
    pub font_size: u32,
    pub view_mode: ViewMode,
    pub window_startup_mode: WindowStartupMode,
    pub sidebar_visible: bool,
    pub word_wrap: bool,
    pub show_all_files: bool,
    pub sync_scroll: bool,
    pub preview_editing: bool,
    pub show_recent: bool,
    pub plant_uml_server: String,
    pub undo_limit: u32,
    pub disabled_plugins: Vec<String>,
}

impl AppSettings
{
    /// Returns a copy with all values clamped to supported ranges.
    pub fn normalized(mut self) -> Self
    {
        self.font_size = self.font_size.clamp(MIN_FONT_SIZE, MAX_FONT_SIZE);

        if !SUPPORTED_LANGUAGES.contains(&self.language.as_str())
        {
            self.language = SYSTEM_LANGUAGE.to_string();
        }

        self.undo_limit = self.undo_limit.clamp(MIN_UNDO_LIMIT, MAX_UNDO_LIMIT);

        if self.font_family.trim().is_empty()
        {
            self.font_family = Self::default().font_family;
        }

        self.plant_uml_server = self.plant_uml_server.trim().trim_end_matches('/').to_string();

        if self.plant_uml_server.is_empty()
        {
            self.plant_uml_server = DEFAULT_PLANT_UML_SERVER.to_string();
        }

        if self.editor_font_family.trim().is_empty()
        {
            self.editor_font_family = Self::default().editor_font_family;
        }

        self
    }
}

impl Default for AppSettings
{
    fn default() -> Self
    {
        Self
        {
            theme: ThemeMode::Auto,
            language: SYSTEM_LANGUAGE.to_string(),
            font_family: "Segoe UI".to_string(),
            editor_font_family: "Cascadia Code".to_string(),
            font_size: DEFAULT_FONT_SIZE,
            view_mode: ViewMode::Preview,
            window_startup_mode: WindowStartupMode::Last,
            sidebar_visible: true,
            word_wrap: true,
            show_all_files: false,
            sync_scroll: true,
            preview_editing: true,
            show_recent: true,
            plant_uml_server: DEFAULT_PLANT_UML_SERVER.to_string(),
            undo_limit: DEFAULT_UNDO_LIMIT,
            disabled_plugins: Vec::new(),
        }
    }
}
