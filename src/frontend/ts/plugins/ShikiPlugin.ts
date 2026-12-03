import type { HighlighterGeneric } from "shiki";

import { HtmlUtils } from "../core/HtmlUtils";
import type { MarkdownPlugin } from "./MarkdownPlugin";
import type { PluginSnippet } from "./PluginSnippet";

type Highlighter = HighlighterGeneric<string, string>;

/**
 * Syntax highlighting of fenced code blocks with Shiki (VS Code grammars).
 *
 * Code keeps its <pre><code class="language-x"> structure (only colored spans are added),
 * so editing in the preview and the conversion back to Markdown are not affected.
 * Each token carries colors for both themes; CSS picks the one of the current theme.
 */
export class ShikiPlugin implements MarkdownPlugin
{
    private static readonly lightTheme = "github-light";
    private static readonly darkTheme = "github-dark";
    private static readonly maxCacheEntries = 200;
    private static readonly codeSelector = "pre > code[class*='language-']";

    private readonly cache = new Map<string, string>();
    private readonly unsupported = new Set<string>();
    private loader: Promise<Highlighter> | null = null;

    public readonly id = "shiki";
    public readonly name = "Shiki";
    public readonly description = "Syntax highlighting of code blocks (```js, ```csharp, ```rust ...) using VS Code grammars.";
    public readonly languages: readonly string[] = [];
    public readonly snippets: readonly PluginSnippet[] = [];

    public renderCodeBlock(): string
    {
        return "";
    }

    public async afterRender(container: HTMLElement): Promise<void>
    {
        const blocks = Array.from(container.querySelectorAll<HTMLElement>(ShikiPlugin.codeSelector))
            .filter((code) => code.closest(".plugin-block") === null);

        if (blocks.length === 0)
        {
            return;
        }

        const highlighter = await this.load();

        for (const code of blocks)
        {
            const language = ShikiPlugin.languageOf(code);

            if (language !== "" && await this.ensureLanguage(highlighter, language))
            {
                code.innerHTML = this.highlight(highlighter, code.textContent ?? "", language);
                code.classList.add("shiki-code");
            }
        }
    }

    private static languageOf(code: HTMLElement): string
    {
        const match = /language-([\w#+.-]+)/.exec(code.className);

        return match === null ? "" : match[1].toLowerCase();
    }

    private load(): Promise<Highlighter>
    {
        this.loader ??= (async () =>
        {
            const { createHighlighter } = await import("shiki");
            const { createJavaScriptRegexEngine } = await import("shiki/engine/javascript");

            return await createHighlighter({
                themes: [ShikiPlugin.lightTheme, ShikiPlugin.darkTheme],
                langs: [],
                engine: createJavaScriptRegexEngine()
            }) as unknown as Highlighter;
        })();

        return this.loader;
    }

    private async ensureLanguage(highlighter: Highlighter, language: string): Promise<boolean>
    {
        if (this.unsupported.has(language))
        {
            return false;
        }

        if (highlighter.getLoadedLanguages().includes(language))
        {
            return true;
        }

        try
        {
            await highlighter.loadLanguage(language as never);

            return true;
        }
        catch
        {
            this.unsupported.add(language);

            return false;
        }
    }

    private highlight(highlighter: Highlighter, code: string, language: string): string
    {
        const key = `${language}\u0000${code}`;
        const cached = this.cache.get(key);

        if (cached !== undefined)
        {
            return cached;
        }

        const result = highlighter.codeToTokens(code, {
            lang: language,
            themes: { light: ShikiPlugin.lightTheme, dark: ShikiPlugin.darkTheme }
        });
        const html = result.tokens
            .map((line) => line.map((token) =>
            {
                const style = Object.entries(token.htmlStyle ?? {})
                    .map(([property, value]) => `${property}:${value}`)
                    .join(";");

                return `<span style="${HtmlUtils.escape(style)}">${HtmlUtils.escape(token.content)}</span>`;
            }).join(""))
            .join("\n");

        if (this.cache.size >= ShikiPlugin.maxCacheEntries)
        {
            this.cache.clear();
        }

        this.cache.set(key, html);

        return html;
    }
}
