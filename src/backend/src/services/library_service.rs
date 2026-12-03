use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use crate::models::library::Library;
use crate::models::library_item::LibraryItem;

const LIBRARY_FILE_NAME: &str = "library.json";
const MAX_RECENT_ITEMS: usize = 20;

/// Keeps favorite and recently opened files / folders in the application config directory.
pub struct LibraryService
{
    file_path: PathBuf,
    library: Mutex<Library>,
}

impl LibraryService
{
    pub fn new(config_dir: PathBuf) -> Self
    {
        let file_path = config_dir.join(LIBRARY_FILE_NAME);
        let library = Self::load(&file_path);

        Self
        {
            file_path,
            library: Mutex::new(library),
        }
    }

    /// Returns the library with the existence of every item checked.
    pub fn get(&self) -> Result<Library, String>
    {
        let library = self.library.lock().map_err(|error| error.to_string())?;
        let mut result = library.clone();

        for item in result.favorites.iter_mut().chain(result.recent.iter_mut())
        {
            item.exists = Path::new(&item.path).exists();
        }

        Ok(result)
    }

    pub fn add_recent(&self, path: String, is_directory: bool) -> Result<Library, String>
    {
        self.update(|library|
        {
            library.recent.retain(|item| !item.is_same_path(&path));
            library.recent.insert(0, LibraryItem::new(path, is_directory));
            library.recent.truncate(MAX_RECENT_ITEMS);
        })
    }

    pub fn remove_recent(&self, path: String) -> Result<Library, String>
    {
        self.update(|library|
        {
            library.recent.retain(|item| !item.is_same_path(&path));
        })
    }

    pub fn clear_recent(&self) -> Result<Library, String>
    {
        self.update(|library|
        {
            library.recent.clear();
        })
    }

    /// Adds the path to favorites, or removes it when it is already a favorite.
    pub fn toggle_favorite(&self, path: String, is_directory: bool) -> Result<Library, String>
    {
        self.update(|library|
        {
            let count = library.favorites.len();

            library.favorites.retain(|item| !item.is_same_path(&path));

            if library.favorites.len() == count
            {
                library.favorites.push(LibraryItem::new(path, is_directory));
            }
        })
    }

    fn update(&self, change: impl FnOnce(&mut Library)) -> Result<Library, String>
    {
        {
            let mut library = self.library.lock().map_err(|error| error.to_string())?;

            change(&mut library);

            self.save(&library)?;
        }

        self.get()
    }

    fn save(&self, library: &Library) -> Result<(), String>
    {
        let json = serde_json::to_string_pretty(library).map_err(|error| error.to_string())?;

        if let Some(parent) = self.file_path.parent()
        {
            fs::create_dir_all(parent).map_err(|error| error.to_string())?;
        }

        fs::write(&self.file_path, json).map_err(|error| error.to_string())
    }

    fn load(file_path: &Path) -> Library
    {
        fs::read_to_string(file_path)
            .ok()
            .and_then(|json| serde_json::from_str::<Library>(&json).ok())
            .unwrap_or_default()
    }
}
