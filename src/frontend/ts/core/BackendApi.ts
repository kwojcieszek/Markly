import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

import type { AppSettings } from "../models/AppSettings";
import type { DirEntry } from "../models/DirEntry";
import type { Library } from "../models/Library";

/**
 * Typed wrappers around the Rust commands exposed by the Tauri backend.
 */
export class BackendApi
{
    private static readonly settingsChangedEvent = "settings-changed";

    public static readTextFile(path: string): Promise<string>
    {
        return invoke<string>("read_text_file", { path });
    }

    public static writeTextFile(path: string, content: string): Promise<void>
    {
        return invoke<void>("write_text_file", { path, content });
    }

    public static listDirectory(path: string, showAllFiles: boolean): Promise<DirEntry[]>
    {
        return invoke<DirEntry[]>("list_directory", { path, showAllFiles });
    }

    /** Saves the current main window page as PDF (WebView2 PrintToPdf). */
    public static exportPdf(path: string): Promise<void>
    {
        return invoke<void>("export_pdf", { path });
    }

    public static getStartupFile(): Promise<string | null>
    {
        return invoke<string | null>("get_startup_file");
    }

    public static getLibrary(): Promise<Library>
    {
        return invoke<Library>("get_library");
    }

    public static addRecent(path: string, isDirectory: boolean): Promise<Library>
    {
        return invoke<Library>("add_recent", { path, isDirectory });
    }

    public static removeRecent(path: string): Promise<Library>
    {
        return invoke<Library>("remove_recent", { path });
    }

    public static clearRecent(): Promise<Library>
    {
        return invoke<Library>("clear_recent");
    }

    public static toggleFavorite(path: string, isDirectory: boolean): Promise<Library>
    {
        return invoke<Library>("toggle_favorite", { path, isDirectory });
    }

    public static getSettings(): Promise<AppSettings>
    {
        return invoke<AppSettings>("get_settings");
    }

    public static saveSettings(settings: AppSettings): Promise<AppSettings>
    {
        return invoke<AppSettings>("save_settings", { settings });
    }

    public static resetSettings(): Promise<AppSettings>
    {
        return invoke<AppSettings>("reset_settings");
    }

    public static openSettingsWindow(): Promise<void>
    {
        return invoke<void>("open_settings_window");
    }

    public static onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn>
    {
        return listen<AppSettings>(BackendApi.settingsChangedEvent, (event) =>
        {
            handler(event.payload);
        });
    }
}
