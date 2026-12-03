use serde::{Deserialize, Serialize};

use super::library_item::LibraryItem;

/// Favorite and recently opened files and folders shown on the start screen.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Library
{
    pub favorites: Vec<LibraryItem>,
    pub recent: Vec<LibraryItem>,
}
