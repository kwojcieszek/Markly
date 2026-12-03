use std::fs;
use std::path::Path;

use crate::models::dir_entry::DirEntry;

const MARKDOWN_EXTENSIONS: [&str; 5] = ["md", "markdown", "mdown", "mkd", "mdx"];

pub struct FileService;

impl FileService
{
    pub fn read_text(path: &str) -> Result<String, String>
    {
        let bytes = fs::read(path).map_err(|error| format!("Cannot read '{path}': {error}"))?;
        let text = String::from_utf8_lossy(&bytes);

        Ok(text.trim_start_matches('\u{feff}').to_string())
    }

    pub fn write_text(path: &str, content: &str) -> Result<(), String>
    {
        if let Some(parent) = Path::new(path).parent()
        {
            fs::create_dir_all(parent).map_err(|error| format!("Cannot create directory: {error}"))?;
        }

        fs::write(path, content).map_err(|error| format!("Cannot write '{path}': {error}"))
    }

    pub fn list_directory(path: &str, show_all_files: bool) -> Result<Vec<DirEntry>, String>
    {
        let reader = fs::read_dir(path).map_err(|error| format!("Cannot open '{path}': {error}"))?;
        let mut entries: Vec<DirEntry> = reader
            .filter_map(|entry| entry.ok())
            .filter_map(|entry| Self::to_dir_entry(&entry.path(), show_all_files))
            .collect();

        entries.sort_by(|left, right|
        {
            right
                .is_directory
                .cmp(&left.is_directory)
                .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
        });

        Ok(entries)
    }

    pub fn is_markdown(path: &Path) -> bool
    {
        path.extension()
            .and_then(|extension| extension.to_str())
            .map(|extension| MARKDOWN_EXTENSIONS.contains(&extension.to_lowercase().as_str()))
            .unwrap_or(false)
    }

    fn to_dir_entry(path: &Path, show_all_files: bool) -> Option<DirEntry>
    {
        let name = path.file_name()?.to_string_lossy().to_string();

        if name.starts_with('.')
        {
            return None;
        }

        let is_directory = path.is_dir();

        if !is_directory && !show_all_files && !Self::is_markdown(path)
        {
            return None;
        }

        Some(DirEntry
        {
            name,
            path: path.to_string_lossy().to_string(),
            is_directory,
        })
    }
}
