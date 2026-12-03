import type { ResolvedTheme } from "../models/ResolvedTheme";

export interface PluginRenderContext
{
    /** Theme currently applied to the preview. */
    theme: ResolvedTheme;

    /** Returns false when a newer render has started and this one should stop. */
    isCurrent(): boolean;
}
