use std::env;
use std::path::Path;

/// Holds the file passed on the command line (e.g. "Open with Markly").
pub struct StartupService
{
    file_path: Option<String>,
}

impl StartupService
{
    pub fn from_args() -> Self
    {
        let file_path = env::args()
            .skip(1)
            .find(|argument| !argument.starts_with('-') && Path::new(argument).is_file())
            .map(|argument| Self::to_absolute(&argument));

        Self { file_path }
    }

    pub fn file_path(&self) -> Option<String>
    {
        self.file_path.clone()
    }

    fn to_absolute(path: &str) -> String
    {
        std::fs::canonicalize(path)
            .map(|absolute| Self::strip_verbatim_prefix(&absolute.to_string_lossy()))
            .unwrap_or_else(|_| path.to_string())
    }

    fn strip_verbatim_prefix(path: &str) -> String
    {
        path.strip_prefix(r"\\?\").unwrap_or(path).to_string()
    }
}
