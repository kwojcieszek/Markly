// Prevents an additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod models;
mod services;

use tauri::{Manager, RunEvent, WindowEvent};

use services::library_service::LibraryService;
use services::settings_service::SettingsService;
use services::startup_service::StartupService;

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

            app.manage(SettingsService::new(config_dir.clone()));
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
        if let RunEvent::WindowEvent { label, event: WindowEvent::Destroyed, .. } = event
        {
            if label == MAIN_WINDOW_LABEL
            {
                app_handle.exit(0);
            }
        }
    });
}
