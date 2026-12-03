import { FontCatalog } from "../../core/FontCatalog";
import { I18n } from "../../i18n/I18n";
import type { TranslationKey } from "../../i18n/TranslationKey";
import type { AppSettings } from "../../models/AppSettings";
import type { ThemeMode } from "../../models/ThemeMode";
import type { PluginSnippet } from "../../plugins/PluginSnippet";
import { Icons } from "../Icons";

/**
 * Top toolbar: file actions, font controls, formatting, plugin snippets, view mode and theme.
 * Every button with data-action is forwarded to the action handler.
 *
 * The right group (view mode, preview editing, theme, settings) is always visible. Tools that do
 * not fit into the window width are moved, from the end, into the "more" drop-down list.
 */
export class Toolbar
{
    private static readonly themeTitles: Record<ThemeMode, TranslationKey> =
    {
        auto: "toolbar.themeAuto",
        light: "toolbar.themeLight",
        dark: "toolbar.themeDark"
    };

    private readonly element: HTMLElement;
    private readonly tools: HTMLElement;
    private readonly toolItems: readonly HTMLElement[];
    private readonly moreGroup: HTMLElement;
    private readonly moreButton: HTMLElement;
    private readonly overflow: HTMLElement;
    private readonly fontSelect: HTMLSelectElement;
    private readonly fontSizeLabel: HTMLElement;
    private readonly themeButton: HTMLElement;
    private readonly snippetGroup: HTMLElement;
    private layoutFrame = 0;

    constructor(element: HTMLElement, onAction: (action: string) => void, onFontChange: (font: string) => void)
    {
        this.element = element;
        this.tools = element.querySelector<HTMLElement>("#toolbar-tools")!;
        this.toolItems = Array.from(this.tools.children) as HTMLElement[];
        this.moreGroup = element.querySelector<HTMLElement>("#toolbar-more")!;
        this.moreButton = element.querySelector<HTMLElement>("#toolbar-more-button")!;
        this.overflow = element.querySelector<HTMLElement>("#toolbar-overflow")!;
        this.fontSelect = element.querySelector<HTMLSelectElement>("#font-family")!;
        this.fontSizeLabel = element.querySelector<HTMLElement>("#font-size")!;
        this.themeButton = element.querySelector<HTMLElement>("[data-action='cycleTheme']")!;
        this.snippetGroup = element.querySelector<HTMLElement>("#plugin-snippets")!;

        element.addEventListener("click", (event) =>
        {
            const target = event.target as HTMLElement;

            if (target.closest("#toolbar-more-button") !== null)
            {
                this.setMenuOpen(this.overflow.hidden === true);

                return;
            }

            const button = target.closest<HTMLElement>("[data-action]");

            if (button === null)
            {
                return;
            }

            if (this.overflow.contains(button))
            {
                this.setMenuOpen(false);
            }

            onAction(button.dataset.action ?? "");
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

        document.addEventListener("mousedown", (event) =>
        {
            if (!this.moreGroup.contains(event.target as Node))
            {
                this.setMenuOpen(false);
            }
        });

        document.addEventListener("keydown", (event) =>
        {
            if (event.key === "Escape")
            {
                this.setMenuOpen(false);
            }
        });

        new ResizeObserver(() => this.scheduleLayout()).observe(element);
        this.scheduleLayout();
    }

    public update(settings: AppSettings): void
    {
        FontCatalog.fillSelect(this.fontSelect, FontCatalog.textFonts, settings.fontFamily);

        this.fontSizeLabel.textContent = String(settings.fontSize);
        this.themeButton.innerHTML = Icons.svg(settings.theme);
        this.themeButton.title = I18n.t(Toolbar.themeTitles[settings.theme]);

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

        this.scheduleLayout();
    }

    /** Enables the undo / redo buttons according to the history. */
    public setHistory(canUndo: boolean, canRedo: boolean): void
    {
        this.setEnabled("undo", canUndo);
        this.setEnabled("redo", canRedo);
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
        button.title = I18n.t(favorite ? "toolbar.removeFavorite" : "toolbar.addFavorite");
    }

    public renderSnippets(snippets: readonly PluginSnippet[]): void
    {
        this.snippetGroup.replaceChildren();

        for (const snippet of snippets)
        {
            const button = document.createElement("button");

            button.className = "tb";
            button.title = I18n.tryT(`snippet.${snippet.id}`, snippet.title);
            button.dataset.action = `snippet:${snippet.id}`;
            button.innerHTML = Icons.svg(snippet.icon);
            this.snippetGroup.append(button);
        }

        this.snippetGroup.hidden = snippets.length === 0;
        this.scheduleLayout();
    }

    private setEnabled(action: string, enabled: boolean): void
    {
        const button = this.element.querySelector<HTMLButtonElement>(`[data-action='${action}']`);

        if (button !== null)
        {
            button.disabled = !enabled;
        }
    }

    private scheduleLayout(): void
    {
        cancelAnimationFrame(this.layoutFrame);

        this.layoutFrame = requestAnimationFrame(() => this.layout());
    }

    /** Puts every tool back on the toolbar, then moves tools from the end to the drop-down until the rest fits. */
    private layout(): void
    {
        this.tools.append(...this.toolItems);
        this.moreGroup.hidden = true;

        if (!this.isOverflowing())
        {
            this.setMenuOpen(false);

            return;
        }

        this.moreGroup.hidden = false;

        const visible = [...this.toolItems];

        while (visible.length > 0 && this.isOverflowing())
        {
            const item = visible.pop()!;

            this.overflow.prepend(item);
        }

        // Do not leave a separator dangling at the end of the toolbar.
        while (visible.length > 0 && visible[visible.length - 1].classList.contains("separator"))
        {
            this.overflow.prepend(visible.pop()!);
        }
    }

    private isOverflowing(): boolean
    {
        return this.tools.scrollWidth > this.tools.clientWidth + 1;
    }

    private setMenuOpen(open: boolean): void
    {
        this.overflow.hidden = !open;
        this.moreButton.setAttribute("aria-expanded", String(open));
    }
}
