import { convertFileSrc } from "@tauri-apps/api/core";

import { HtmlToMarkdown } from "../../core/HtmlToMarkdown";
import type { MarkdownRenderer } from "../../core/MarkdownRenderer";
import { PluginMarkup } from "../../core/PluginMarkup";
import { I18n } from "../../i18n/I18n";
import type { AppSettings } from "../../models/AppSettings";
import { PathUtils } from "../../core/PathUtils";
import type { ResolvedTheme } from "../../models/ResolvedTheme";
import type { PluginRegistry } from "../../plugins/PluginRegistry";
import { TableEditor } from "./TableEditor";

/**
 * Renders the Markdown preview, resolves local images and hands link clicks to the application.
 * When editing is enabled the preview is contenteditable and can be converted back to Markdown.
 */
export class PreviewView
{
    private readonly pane: HTMLElement;
    private readonly article: HTMLElement;
    private readonly renderer: MarkdownRenderer;
    private readonly registry: PluginRegistry;
    private readonly converter = new HtmlToMarkdown();
    private readonly tableEditor: TableEditor;
    private renderVersion = 0;
    private editable = false;
    private baseDirectory: string | null = null;
    private theme: ResolvedTheme = "light";
    private settings: AppSettings | null = null;
    private linkHandler: ((href: string) => void) | null = null;
    private sourceRequestHandler: ((source: string) => void) | null = null;

    public get element(): HTMLElement
    {
        return this.article;
    }

    public get isEditable(): boolean
    {
        return this.editable;
    }

    constructor(pane: HTMLElement, article: HTMLElement, renderer: MarkdownRenderer, registry: PluginRegistry)
    {
        this.pane = pane;
        this.article = article;
        this.renderer = renderer;
        this.registry = registry;
        this.tableEditor = new TableEditor(pane, article, () => this.editable);

        article.addEventListener("click", (event) =>
        {
            this.handleClick(event);
        });

        article.addEventListener("dblclick", (event) =>
        {
            this.handleDoubleClick(event);
        });

        article.addEventListener("paste", (event) =>
        {
            this.handlePaste(event);
        });
    }

    public onLinkClick(handler: (href: string) => void): void
    {
        this.linkHandler = handler;
    }

    /** Called with the source of a plugin block that the user wants to edit (double click). */
    public onSourceRequest(handler: (source: string) => void): void
    {
        this.sourceRequestHandler = handler;
    }

    public onEdit(handler: () => void): void
    {
        this.article.addEventListener("input", () =>
        {
            if (this.editable)
            {
                handler();
            }
        });
    }

    public onFocus(handler: () => void): void
    {
        this.article.addEventListener("focusin", handler);
    }

    public setEditable(editable: boolean): void
    {
        this.editable = editable;
        this.article.contentEditable = editable ? "true" : "false";
        this.article.spellcheck = false;
        this.article.classList.toggle("editable", editable);
        this.prepareContent(this.article);
        this.tableEditor.update();
    }

    /** Settings handed to plugins (e.g. the PlantUML server). */
    public setSettings(settings: AppSettings): void
    {
        this.settings = settings;
    }

    /** Waits until images in the preview are loaded (or failed), at most the given time. */
    public async waitForImages(timeoutMs: number): Promise<void>
    {
        const pending = Array.from(this.article.querySelectorAll("img"))
            .filter((image) => !image.complete)
            .map((image) => new Promise<void>((resolve) =>
            {
                image.addEventListener("load", () => resolve(), { once: true });
                image.addEventListener("error", () => resolve(), { once: true });
            }));
        const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs));

        await Promise.race([Promise.all(pending).then(() => undefined), timeout]);
    }

    public hasFocus(): boolean
    {
        return this.article.contains(document.activeElement);
    }

    public async render(markdown: string, baseDirectory: string | null, theme: ResolvedTheme): Promise<void>
    {
        this.renderVersion++;
        this.baseDirectory = baseDirectory;
        this.theme = theme;

        const version = this.renderVersion;
        const html = this.renderer.toHtml(markdown);

        this.tableEditor.hide();
        this.article.innerHTML = html;
        this.prepareContent(this.article);

        await this.registry.afterRender(this.article, {
            theme,
            settings: this.requireSettings(),
            isCurrent: () => version === this.renderVersion
        });
    }

    /** Converts the (edited) preview back into Markdown. */
    public toMarkdown(): string
    {
        return this.converter.convert(this.article);
    }

    /** Renders a Markdown fragment and inserts it at the caret (tables, code blocks, diagrams...). */
    public async insertMarkdown(markdown: string, insertHtml: (html: string) => void): Promise<void>
    {
        const template = document.createElement("template");

        template.innerHTML = this.renderer.toHtml(markdown);
        this.prepareContent(template.content);

        const html = Array.from(template.content.childNodes)
            .map((node) => node instanceof Element ? node.outerHTML : node.textContent ?? "")
            .join("");

        insertHtml(html);

        this.prepareContent(this.article);

        const version = this.renderVersion;

        await this.registry.afterRender(this.article, {
            theme: this.theme,
            settings: this.requireSettings(),
            isCurrent: () => version === this.renderVersion
        });
    }

    public setScrollRatio(ratio: number): void
    {
        const range = this.pane.scrollHeight - this.pane.clientHeight;

        this.pane.scrollTop = Math.round(range * ratio);
    }

    public scrollToFragment(fragment: string): void
    {
        const id = decodeURIComponent(fragment).toLowerCase();
        const headings = Array.from(this.article.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6"));
        const target = headings.find((heading) => PreviewView.slug(heading.textContent ?? "") === id);

        target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    private static slug(text: string): string
    {
        return text
            .trim()
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s-]/gu, "")
            .replace(/\s/g, "-");
    }

    /** Resolves local images and sets editing attributes on plugin blocks and task checkboxes. */
    private prepareContent(root: ParentNode): void
    {
        this.resolveImages(root);

        for (const block of Array.from(root.querySelectorAll<HTMLElement>(".plugin-block, .plugin-inline")))
        {
            block.contentEditable = "false";
            block.title = this.editable ? I18n.t("preview.editSource") : "";
        }

        for (const checkbox of Array.from(root.querySelectorAll<HTMLInputElement>("li input[type='checkbox']")))
        {
            checkbox.disabled = !this.editable;
        }
    }

    private requireSettings(): AppSettings
    {
        if (this.settings === null)
        {
            throw new Error("Preview settings are not set.");
        }

        return this.settings;
    }

    private resolveImages(root: ParentNode): void
    {
        if (this.baseDirectory === null)
        {
            return;
        }

        for (const image of Array.from(root.querySelectorAll<HTMLImageElement>("img[src]")))
        {
            const source = image.dataset.originalSrc ?? image.getAttribute("src") ?? "";

            if (source === "" || PathUtils.isExternalUrl(source) || source.startsWith("//"))
            {
                continue;
            }

            const [path] = PathUtils.splitFragment(source);

            image.dataset.originalSrc = source;
            image.src = convertFileSrc(PathUtils.resolve(this.baseDirectory, path));
        }
    }

    private handleClick(event: MouseEvent): void
    {
        const target = event.target as HTMLElement;

        if (target instanceof HTMLInputElement && target.type === "checkbox")
        {
            // Keep the attribute in sync so the checked state survives cloning during conversion.
            target.toggleAttribute("checked", target.checked);
            this.article.dispatchEvent(new Event("input", { bubbles: true }));

            return;
        }

        const anchor = target.closest<HTMLAnchorElement>("a[href]");

        if (anchor === null)
        {
            return;
        }

        // While editing, a plain click places the caret; Ctrl+click follows the link.
        if (this.editable && !event.ctrlKey)
        {
            return;
        }

        event.preventDefault();

        const href = anchor.getAttribute("href") ?? "";

        if (href.startsWith("#"))
        {
            this.scrollToFragment(href.slice(1));

            return;
        }

        this.linkHandler?.(href);
    }

    /** Multi-line plain text pasted into the preview is treated as Markdown and rendered. */
    private handlePaste(event: ClipboardEvent): void
    {
        const data = event.clipboardData;

        if (!this.editable || data === null || data.types.includes("text/html"))
        {
            return;
        }

        const text = data.getData("text/plain");

        if (!text.includes("\n"))
        {
            return;
        }

        event.preventDefault();

        void this.insertMarkdown(text, (html) => document.execCommand("insertHTML", false, html));
    }

    private handleDoubleClick(event: MouseEvent): void
    {
        const block = (event.target as HTMLElement).closest<HTMLElement>(".plugin-block, .plugin-inline");

        if (block === null || !this.editable)
        {
            return;
        }

        event.preventDefault();

        this.sourceRequestHandler?.(PluginMarkup.source(block));
    }
}
