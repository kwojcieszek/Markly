// Prevents an additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod models;
mod services;

use tauri::{AppHandle, Manager, RunEvent, WindowEvent};

use services::library_service::LibraryService;
use services::settings_service::SettingsService;
use services::startup_service::StartupService;
use services::window_state_service::WindowStateService;

const MAIN_WINDOW_LABEL: &str = "main";

fn main()
{
    let startup_service = StartupService::from_args();

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(startup_service)
        .setup(|app|
        {
            let config_dir = app.path().app_config_dir()?;

            let settings_service = SettingsService::new(config_dir.clone());
            let window_state_service = WindowStateService::new(config_dir.clone());

            // The main window starts hidden and is shown once it has its startup size and position.
            if let Some(window) = app.get_webview_window(MAIN_WINDOW_LABEL)
            {
                window_state_service.apply(&window, settings_service.get().window_startup_mode);
            }

            app.manage(settings_service);
            app.manage(window_state_service);
            app.manage(LibraryService::new(config_dir));

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::export_commands::export_pdf,
            commands::file_commands::read_text_file,
            commands::file_commands::write_text_file,
            commands::file_commands::list_directory,
            commands::file_commands::get_startup_file,
            commands::library_commands::get_library,
            commands::library_commands::add_recent,
            commands::library_commands::remove_recent,
            commands::library_commands::clear_recent,
            commands::library_commands::toggle_favorite,
            commands::settings_commands::get_settings,
            commands::settings_commands::save_settings,
            commands::settings_commands::reset_settings,
            commands::window_commands::open_settings_window
        ])
        .build(tauri::generate_context!())
        .expect("error while building Markly");

    app.run(|app_handle, event|
    {
        let RunEvent::WindowEvent { label, event, .. } = event
        else
        {
            return;
        };

        if label != MAIN_WINDOW_LABEL
        {
            return;
        }

        match event
        {
            WindowEvent::Moved(_) | WindowEvent::Resized(_) =>
            {
                capture_window_state(app_handle);
            }
            WindowEvent::Destroyed =>
            {
                save_window_state(app_handle);
                app_handle.exit(0);
            }
            _ => {}
        }
    });
}

fn capture_window_state(app_handle: &AppHandle)
{
    let (Some(window), Some(service)) = (
        app_handle.get_webview_window(MAIN_WINDOW_LABEL),
        app_handle.try_state::<WindowStateService>())
    else
    {
        return;
    };

    service.capture(&window);
}

fn save_window_state(app_handle: &AppHandle)
{
    if let Some(service) = app_handle.try_state::<WindowStateService>()
    {
        if let Err(error) = service.save()
        {
            eprintln!("Failed to save the window state: {error}");
        }
    }
}
