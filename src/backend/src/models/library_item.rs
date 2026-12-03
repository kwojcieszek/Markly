use serde::{Deserialize, Serialize};

/// A file or folder remembered by the application (favorite or recently opened).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryItem
{
    pub path: String,
    pub is_directory: bool,
    /// Filled in when the library is read; not meaningful in the stored file.
    #[serde(default)]
    pub exists: bool,
}

impl LibraryItem
{
    pub fn new(path: String, is_directory: bool) -> Self
    {
        Self
        {
            path,
            is_directory,
            exists: true,
        }
    }

    /// Paths on Windows are case-insensitive and may use either separator.
    pub fn is_same_path(&self, path: &str) -> bool
    {
        Self::normalize(&self.path) == Self::normalize(path)
    }

    fn normalize(path: &str) -> String
    {
        path.replace('/', "\\").trim_end_matches('\\').to_lowercase()
    }
}
