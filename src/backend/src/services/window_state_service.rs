use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use tauri::{Monitor, PhysicalPosition, PhysicalSize, WebviewWindow};

use crate::models::window_startup_mode::WindowStartupMode;
use crate::models::window_state::WindowState;

const WINDOW_STATE_FILE_NAME: &str = "window-state.json";
const MIN_VISIBLE_PIXELS: i32 = 100;

/// Remembers the main window size, position and maximized state between sessions
/// and applies the startup mode chosen in the settings.
pub struct WindowStateService
{
    file_path: PathBuf,
    state: Mutex<Option<WindowState>>,
}

impl WindowStateService
{
    pub fn new(config_dir: PathBuf) -> Self
    {
        let file_path = config_dir.join(WINDOW_STATE_FILE_NAME);
        let state = Self::load(&file_path);

        Self
        {
            file_path,
            state: Mutex::new(state),
        }
    }

    /// Sizes and places the (still hidden) main window according to the startup mode, then shows it.
    pub fn apply(&self, window: &WebviewWindow, mode: WindowStartupMode)
    {
        match mode
        {
            WindowStartupMode::Maximized =>
            {
                let _ = window.maximize();
            }
            WindowStartupMode::Normal =>
            {
                let _ = window.center();
            }
            WindowStartupMode::Last =>
            {
                self.restore(window);
            }
        }

        let _ = window.show();
        let _ = window.set_focus();
    }

    /// Records the current window state; called when the window is moved or resized.
    pub fn capture(&self, window: &WebviewWindow)
    {
        if window.is_minimized().unwrap_or(false)
        {
            return;
        }

        let Ok(mut current) = self.state.lock()
        else
        {
            return;
        };

        let maximized = window.is_maximized().unwrap_or(false);

        // While maximized keep the last normal bounds, so un-maximizing after a restart works as expected.
        if maximized
        {
            if let Some(state) = current.as_mut()
            {
                state.maximized = true;
            }

            return;
        }

        let (Ok(position), Ok(size)) = (window.outer_position(), window.inner_size())
        else
        {
            return;
        };

        *current = Some(WindowState
        {
            x: position.x,
            y: position.y,
            width: size.width,
            height: size.height,
            maximized: false,
        });
    }

    /// Writes the last recorded state to disk; called when the main window is closed.
    pub fn save(&self) -> Result<(), String>
    {
        let state = *self.state.lock().map_err(|error| error.to_string())?;

        let Some(state) = state
        else
        {
            return Ok(());
        };

        let json = serde_json::to_string_pretty(&state).map_err(|error| error.to_string())?;

        if let Some(parent) = self.file_path.parent()
        {
            fs::create_dir_all(parent).map_err(|error| error.to_string())?;
        }

        fs::write(&self.file_path, json).map_err(|error| error.to_string())
    }

    fn load(file_path: &Path) -> Option<WindowState>
    {
        fs::read_to_string(file_path)
            .ok()
            .and_then(|json| serde_json::from_str::<WindowState>(&json).ok())
            .filter(|state| state.width > 0 && state.height > 0)
    }

    /// Restores the last state, or centers the window when there is none or it would be off-screen.
    fn restore(&self, window: &WebviewWindow)
    {
        let state = self.state.lock().ok().and_then(|state| *state);

        let Some(state) = state
        else
        {
            let _ = window.center();

            return;
        };

        let monitors = window.available_monitors().unwrap_or_default();

        if Self::is_visible(&state, &monitors)
        {
            let _ = window.set_size(PhysicalSize::new(state.width, state.height));
            let _ = window.set_position(PhysicalPosition::new(state.x, state.y));
        }
        else
        {
            let _ = window.center();
        }

        if state.maximized
        {
            let _ = window.maximize();
        }
    }

    /// True when a reasonable part of the window title area lies on one of the monitors
    /// (a monitor may have been disconnected since the last session).
    fn is_visible(state: &WindowState, monitors: &[Monitor]) -> bool
    {
        monitors.iter().any(|monitor|
        {
            let position = monitor.position();
            let size = monitor.size();
            let left = state.x.max(position.x);
            let right = (state.x + state.width as i32).min(position.x + size.width as i32);
            let top_visible = state.y >= position.y && state.y < position.y + size.height as i32 - MIN_VISIBLE_PIXELS;

            right - left >= MIN_VISIBLE_PIXELS && top_visible
        })
    }
}
