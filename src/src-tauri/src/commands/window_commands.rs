use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

const SETTINGS_WINDOW_LABEL: &str = "settings";
const MAIN_WINDOW_LABEL: &str = "main";

/// Opens the settings window or focuses it when it is already open.
/// The command is async because creating windows from a sync command deadlocks on Windows.
#[tauri::command]
pub async fn open_settings_window(app: AppHandle) -> Result<(), String>
{
    if let Some(window) = app.get_webview_window(SETTINGS_WINDOW_LABEL)
    {
        window.set_focus().map_err(|error| error.to_string())?;

        return Ok(());
    }

    let mut builder = WebviewWindowBuilder::new(&app, SETTINGS_WINDOW_LABEL, WebviewUrl::App("settings.html".into()))
        .title("Markly - Settings")
        .inner_size(520.0, 620.0)
        .min_inner_size(420.0, 480.0)
        .minimizable(false)
        .maximizable(false)
        .center();

    if let Some(main_window) = app.get_webview_window(MAIN_WINDOW_LABEL)
    {
        builder = builder.parent(&main_window).map_err(|error| error.to_string())?;
    }

    builder.build().map_err(|error| error.to_string())?;

    Ok(())
}
