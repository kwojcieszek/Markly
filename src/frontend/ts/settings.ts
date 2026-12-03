import "../styles/base.css";
import "../styles/settings.css";

import { SettingsWindow } from "./settings/SettingsWindow";

const settingsWindow = new SettingsWindow();

settingsWindow.start().catch((error: unknown) =>
{
    console.error("Settings window failed to start", error);
});
