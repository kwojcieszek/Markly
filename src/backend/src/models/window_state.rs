use serde::{Deserialize, Serialize};

/// Bounds of the main window (physical pixels) and whether it was maximized.
/// The bounds are those of the normal (not maximized) window.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowState
{
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub maximized: bool,
}
