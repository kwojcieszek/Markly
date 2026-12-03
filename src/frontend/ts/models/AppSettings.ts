import type { LanguageSetting } from "../i18n/LanguageSetting";
import type { ThemeMode } from "./ThemeMode";
import type { ViewMode } from "./ViewMode";
import type { WindowStartupMode } from "./WindowStartupMode";

export interface AppSettings
{
    theme: ThemeMode;
    language: LanguageSetting;
    fontFamily: string;
    editorFontFamily: string;
    fontSize: number;
    viewMode: ViewMode;
    windowStartupMode: WindowStartupMode;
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
