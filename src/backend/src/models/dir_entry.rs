use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirEntry
{
    pub name: String,
    pub path: String,
    pub is_directory: bool,
}
