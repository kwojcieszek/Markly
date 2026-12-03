import type { Mermaid } from "mermaid";

import { HtmlUtils } from "../core/HtmlUtils";
import { I18n } from "../i18n/I18n";
import type { ResolvedTheme } from "../models/ResolvedTheme";
import type { MarkdownPlugin } from "./MarkdownPlugin";
import type { PluginRenderContext } from "./PluginRenderContext";
import type { PluginSnippet } from "./PluginSnippet";

/**
 * Renders ```mermaid code blocks as SVG diagrams. The Mermaid library is loaded lazily
 * on first use and rendered diagrams are cached per theme, so typing in split mode does
 * not re-render unchanged diagrams.
 */
export class MermaidPlugin implements MarkdownPlugin
{
    private static readonly blockSelector = ".mermaid-block";
    private static readonly sourceSelector = ".mermaid-source";
    private static readonly maxCacheEntries = 100;

    private readonly cache = new Map<string, string>();
    private loader: Promise<Mermaid> | null = null;
    private initializedTheme: ResolvedTheme | null = null;
    private renderCounter = 0;

    public readonly id = "mermaid";
    public readonly name = "Mermaid";
    public readonly description = "Renders ```mermaid code blocks as diagrams: flowcharts, sequence, class, state, ER, Gantt, pie and more.";
    public readonly languages: readonly string[] = ["mermaid"];
    public readonly snippets: readonly PluginSnippet[] =
    [
        {
            id: "mermaid-diagram",
            title: "Insert Mermaid diagram",
            icon: "diagram",
            text: "```mermaid\nflowchart LR\n    A[Start] --> B{Decision}\n    B -->|Yes| C[Done]\n    B -->|No| D[Retry]\n    D --> B\n```\n"
        }
    ];

    public renderCodeBlock(source: string): string
    {
        return `<div class="mermaid-block"><pre class="mermaid-source">${HtmlUtils.escape(source)}</pre></div>`;
    }

    public async afterRender(container: HTMLElement, context: PluginRenderContext): Promise<void>
    {
        const blocks = Array.from(container.querySelectorAll<HTMLElement>(MermaidPlugin.blockSelector));

        if (blocks.length === 0)
        {
            return;
        }

        const mermaid = await this.load();

        this.ensureTheme(mermaid, context.theme);

        for (const block of blocks)
        {
            if (!context.isCurrent())
            {
                return;
            }

            await this.renderBlock(mermaid, block, context.theme);
        }
    }

    private load(): Promise<Mermaid>
    {
        this.loader ??= import("mermaid").then((module) => module.default);

        return this.loader;
    }

    private ensureTheme(mermaid: Mermaid, theme: ResolvedTheme): void
    {
        if (this.initializedTheme === theme)
        {
            return;
        }

        mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            theme: theme === "dark" ? "dark" : "default"
        });

        this.initializedTheme = theme;
    }

    private async renderBlock(mermaid: Mermaid, block: HTMLElement, theme: ResolvedTheme): Promise<void>
    {
        const source = block.querySelector(MermaidPlugin.sourceSelector)?.textContent ?? "";
        const key = `${theme}\u0000${source}`;
        let svg = this.cache.get(key);

        if (svg === undefined)
        {
            try
            {
                svg = await this.renderSvg(mermaid, source);
            }
            catch (error)
            {
                this.showError(block, error);

                return;
            }

            this.remember(key, svg);
        }

        block.innerHTML = svg;
        block.classList.add("rendered");
    }

    private async renderSvg(mermaid: Mermaid, source: string): Promise<string>
    {
        this.renderCounter++;

        const id = `markly-mermaid-${this.renderCounter}`;

        try
        {
            await mermaid.parse(source);

            const result = await mermaid.render(id, source);

            return result.svg;
        }
        finally
        {
            document.getElementById(`d${id}`)?.remove();
        }
    }

    private remember(key: string, svg: string): void
    {
        if (this.cache.size >= MermaidPlugin.maxCacheEntries)
        {
            const oldest = this.cache.keys().next().value;

            if (oldest !== undefined)
            {
                this.cache.delete(oldest);
            }
        }

        this.cache.set(key, svg);
    }

    private showError(block: HTMLElement, error: unknown): void
    {
        const message = error instanceof Error ? error.message : String(error);

        block.classList.add("error");
        block.innerHTML = `<div class="mermaid-error"><strong>${HtmlUtils.escape(I18n.t("plugin.mermaidError"))}</strong><pre>${HtmlUtils.escape(message)}</pre></div>`;
    }
}
