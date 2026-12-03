use serde::{Deserialize, Serialize};

/// How the main window is shown when the application starts.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum WindowStartupMode
{
    /// Maximized (full size).
    Maximized,
    /// Default window size, centered on the screen.
    Normal,
    /// Size, position and maximized state from the last session.
    #[default]
    Last,
}
