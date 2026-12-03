import type { ThemeMode } from "./ThemeMode";
import type { ViewMode } from "./ViewMode";

export interface AppSettings
{
    theme: ThemeMode;
    fontFamily: string;
    editorFontFamily: string;
    fontSize: number;
    viewMode: ViewMode;
    sidebarVisible: boolean;
    wordWrap: boolean;
    showAllFiles: boolean;
    syncScroll: boolean;
    previewEditing: boolean;
    showRecent: boolean;
    plantUmlServer: string;
    undoLimit: number;
    disabledPlugins: string[];
}
