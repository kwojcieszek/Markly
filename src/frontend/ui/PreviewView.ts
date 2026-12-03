import { convertFileSrc } from "@tauri-apps/api/core";

import type { MarkdownRenderer } from "../core/MarkdownRenderer";
import { PathUtils } from "../core/PathUtils";
import type { ResolvedTheme } from "../models/ResolvedTheme";
import type { PluginRegistry } from "../plugins/PluginRegistry";

/**
 * Renders the Markdown preview, resolves local images and hands link clicks to the application.
 */
export class PreviewView
{
    private readonly pane: HTMLElement;
    private readonly article: HTMLElement;
    private readonly renderer: MarkdownRenderer;
    private readonly registry: PluginRegistry;
    private renderVersion = 0;
    private linkHandler: ((href: string) => void) | null = null;

    constructor(pane: HTMLElement, article: HTMLElement, renderer: MarkdownRenderer, registry: PluginRegistry)
    {
        this.pane = pane;
        this.article = article;
        this.renderer = renderer;
        this.registry = registry;

        article.addEventListener("click", (event) =>
        {
            this.handleClick(event);
        });
    }

    public onLinkClick(handler: (href: string) => void): void
    {
        this.linkHandler = handler;
    }

    public async render(markdown: string, baseDirectory: string | null, theme: ResolvedTheme): Promise<void>
    {
        this.renderVersion++;

        const version = this.renderVersion;
        const html = this.renderer.toHtml(markdown);

        this.article.innerHTML = html;
        this.resolveImages(baseDirectory);

        await this.registry.afterRender(this.article, {
            theme,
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

    private resolveImages(baseDirectory: string | null): void
    {
        if (baseDirectory === null)
        {
            return;
        }

        for (const image of Array.from(this.article.querySelectorAll<HTMLImageElement>("img[src]")))
        {
            const source = image.getAttribute("src") ?? "";

            if (source === "" || PathUtils.isExternalUrl(source) || source.startsWith("//"))
            {
                continue;
            }

            const [path] = PathUtils.splitFragment(source);

            image.src = convertFileSrc(PathUtils.resolve(baseDirectory, path));
        }
    }

    private handleClick(event: MouseEvent): void
    {
        const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[href]");

        if (anchor === null)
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
}
