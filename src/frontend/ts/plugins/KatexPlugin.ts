import "katex/dist/katex.min.css";

import type { RendererExtension, TokenizerExtension, Tokens } from "marked";

import { HtmlUtils } from "../core/HtmlUtils";
import { PluginMarkup } from "../core/PluginMarkup";
import type { MarkdownPlugin } from "./MarkdownPlugin";
import type { PluginSnippet } from "./PluginSnippet";

type KatexModule = typeof import("katex").default;

/**
 * Math formulas rendered with KaTeX: $inline$, $$display$$ blocks and ```math code blocks.
 * KaTeX is loaded on first use.
 */
export class KatexPlugin implements MarkdownPlugin
{
    private static readonly renderSelector = ".math-render";
    private static readonly blockPattern = /^\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/;
    private static readonly inlinePattern = /^\$(?![\s$])((?:\\.|[^\\$\n])+?)(?<!\s)\$(?![\d$])/;

    private loader: Promise<KatexModule> | null = null;

    public readonly id = "katex";
    public readonly name = "KaTeX";
    public readonly description = "Math formulas: $inline$, $$display$$ blocks and ```math code blocks.";
    public readonly languages: readonly string[] = ["math", "katex"];
    public readonly snippets: readonly PluginSnippet[] =
    [
        {
            id: "katex-formula",
            title: "Insert math formula",
            icon: "math",
            text: "$$\n\\int_0^1 x^2 \\, dx = \\frac{1}{3}\n$$\n"
        }
    ];
    public readonly markdownExtensions: readonly (TokenizerExtension & RendererExtension)[] =
    [
        {
            name: "mathBlock",
            level: "block",
            start: (source: string) => KatexPlugin.indexOrUndefined(source.search(/^\$\$/m)),
            tokenizer: (source: string) =>
            {
                const match = KatexPlugin.blockPattern.exec(source);

                return match === null ? undefined : { type: "mathBlock", raw: match[0], text: match[1].trim() };
            },
            renderer: (token: Tokens.Generic) =>
            {
                return PluginMarkup.block(token.raw.trimEnd(), token.text, "math", KatexPlugin.placeholder(token.text, true));
            }
        },
        {
            name: "mathInline",
            level: "inline",
            start: (source: string) => KatexPlugin.indexOrUndefined(source.indexOf("$")),
            tokenizer: (source: string) =>
            {
                const match = KatexPlugin.inlinePattern.exec(source);

                return match === null ? undefined : { type: "mathInline", raw: match[0], text: match[1] };
            },
            renderer: (token: Tokens.Generic) =>
            {
                return PluginMarkup.inline(token.raw, token.text, KatexPlugin.placeholder(token.text, false));
            }
        }
    ];

    public renderCodeBlock(source: string): string
    {
        return KatexPlugin.placeholder(source, true);
    }

    public async afterRender(container: HTMLElement): Promise<void>
    {
        const targets = Array.from(container.querySelectorAll<HTMLElement>(KatexPlugin.renderSelector));

        if (targets.length === 0)
        {
            return;
        }

        const katex = await this.load();

        for (const target of targets)
        {
            katex.render(PluginMarkup.sourceOf(target), target, {
                displayMode: target.dataset.display === "block",
                throwOnError: false,
                output: "htmlAndMathml"
            });
        }
    }

    private static placeholder(source: string, display: boolean): string
    {
        const tag = display ? "div" : "span";

        return `<${tag} class="math-render" data-display="${display ? "block" : "inline"}"><code>${HtmlUtils.escape(source)}</code></${tag}>`;
    }

    private static indexOrUndefined(index: number): number | undefined
    {
        return index < 0 ? undefined : index;
    }

    private load(): Promise<KatexModule>
    {
        this.loader ??= import("katex").then((module) => module.default);

        return this.loader;
    }
}
