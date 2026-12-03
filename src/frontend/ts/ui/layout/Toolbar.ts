import { FontCatalog } from "../../core/FontCatalog";
import type { AppSettings } from "../../models/AppSettings";
import type { ThemeMode } from "../../models/ThemeMode";
import type { PluginSnippet } from "../../plugins/PluginSnippet";
import { Icons } from "../Icons";

/**
 * Top toolbar: file actions, font controls, formatting, plugin snippets, view mode and theme.
 * Every button with data-action is forwarded to the action handler.
 */
export class Toolbar
{
    private static readonly themeTitles: Record<ThemeMode, string> =
    {
        auto: "Theme: auto (follows system)",
        light: "Theme: light",
        dark: "Theme: dark"
    };

    private readonly element: HTMLElement;
    private readonly fontSelect: HTMLSelectElement;
    private readonly fontSizeLabel: HTMLElement;
    private readonly themeButton: HTMLElement;
    private readonly snippetGroup: HTMLElement;

    constructor(element: HTMLElement, onAction: (action: string) => void, onFontChange: (font: string) => void)
    {
        this.element = element;
        this.fontSelect = element.querySelector<HTMLSelectElement>("#font-family")!;
        this.fontSizeLabel = element.querySelector<HTMLElement>("#font-size")!;
        this.themeButton = element.querySelector<HTMLElement>("[data-action='cycleTheme']")!;
        this.snippetGroup = element.querySelector<HTMLElement>("#plugin-snippets")!;

        element.addEventListener("click", (event) =>
        {
            const button = (event.target as HTMLElement).closest<HTMLElement>("[data-action]");

            if (button !== null)
            {
                onAction(button.dataset.action ?? "");
            }
        });

        element.addEventListener("mousedown", (event) =>
        {
            // Keep the editor selection while clicking formatting buttons.
            if ((event.target as HTMLElement).closest("button") !== null)
            {
                event.preventDefault();
            }
        });

        this.fontSelect.addEventListener("change", () =>
        {
            onFontChange(this.fontSelect.value);
        });
    }

    public update(settings: AppSettings): void
    {
        FontCatalog.fillSelect(this.fontSelect, FontCatalog.textFonts, settings.fontFamily);

        this.fontSizeLabel.textContent = String(settings.fontSize);
        this.themeButton.innerHTML = Icons.svg(settings.theme);
        this.themeButton.title = Toolbar.themeTitles[settings.theme];

        for (const button of Array.from(this.element.querySelectorAll<HTMLElement>("[data-mode]")))
        {
            button.classList.toggle("active", button.dataset.mode === settings.viewMode);
        }

        this.element.querySelector("[data-action='toggleSidebar']")?.classList.toggle("active", settings.sidebarVisible);

        const previewEditing = this.element.querySelector<HTMLElement>("[data-action='togglePreviewEditing']");

        if (previewEditing !== null)
        {
            previewEditing.classList.toggle("active", settings.previewEditing);
            previewEditing.hidden = settings.viewMode === "edit";
        }
    }

    /** Shows whether the current document is a favorite; disabled for unsaved documents. */
    public setFavorite(favorite: boolean, enabled: boolean): void
    {
        const button = this.element.querySelector<HTMLButtonElement>("[data-action='toggleFavorite']");

        if (button === null)
        {
            return;
        }

        button.disabled = !enabled;
        button.classList.toggle("favorite", favorite);
        button.title = favorite ? "Remove from favorites" : "Add to favorites";
    }

    public renderSnippets(snippets: readonly PluginSnippet[]): void
    {
        this.snippetGroup.replaceChildren();

        for (const snippet of snippets)
        {
            const button = document.createElement("button");

            button.className = "tb";
            button.title = snippet.title;
            button.dataset.action = `snippet:${snippet.id}`;
            button.innerHTML = Icons.svg(snippet.icon);
            this.snippetGroup.append(button);
        }

        this.snippetGroup.hidden = snippets.length === 0;
    }
}
