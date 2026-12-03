import type { ResolvedTheme } from "../models/ResolvedTheme";
import type { ThemeMode } from "../models/ThemeMode";

/**
 * Applies the light / dark / auto theme to the document and follows the system theme in auto mode.
 */
export class ThemeManager
{
    private readonly mediaQuery: MediaQueryList;
    private readonly listeners: Array<(theme: ResolvedTheme) => void> = [];
    private themeMode: ThemeMode = "auto";

    public get mode(): ThemeMode
    {
        return this.themeMode;
    }

    public get resolved(): ResolvedTheme
    {
        if (this.themeMode !== "auto")
        {
            return this.themeMode;
        }

        return this.mediaQuery.matches ? "dark" : "light";
    }

    constructor()
    {
        this.mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

        this.mediaQuery.addEventListener("change", () =>
        {
            if (this.themeMode === "auto")
            {
                this.apply();
            }
        });

        this.apply();
    }

    public setMode(mode: ThemeMode): void
    {
        this.themeMode = mode;

        this.apply();
    }

    public onChange(listener: (theme: ResolvedTheme) => void): void
    {
        this.listeners.push(listener);
    }

    private apply(): void
    {
        const theme = this.resolved;
        const root = document.documentElement;

        if (root.dataset.theme === theme)
        {
            return;
        }

        root.dataset.theme = theme;
        root.style.colorScheme = theme;

        for (const listener of this.listeners)
        {
            listener(theme);
        }
    }
}
