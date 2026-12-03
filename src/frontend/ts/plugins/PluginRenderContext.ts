import type { AppSettings } from "../models/AppSettings";
import type { ResolvedTheme } from "../models/ResolvedTheme";

export interface PluginRenderContext
{
    /** Theme currently applied to the preview. */
    theme: ResolvedTheme;

    /** Current application settings. */
    settings: AppSettings;

    /** Returns false when a newer render has started and this one should stop. */
    isCurrent(): boolean;
}
