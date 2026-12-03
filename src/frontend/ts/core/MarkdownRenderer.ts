import DOMPurify from "dompurify";
import { Marked, type RendererExtension, type TokenizerExtension, type TokenizerThis, type Tokens } from "marked";

import type { MarkdownPlugin } from "../plugins/MarkdownPlugin";
import type { PluginRegistry } from "../plugins/PluginRegistry";
import { PluginMarkup } from "./PluginMarkup";

/**
 * Converts Markdown into sanitized HTML, delegating claimed code blocks to plugins.
 */
export class MarkdownRenderer
{
    private readonly marked: Marked;
    private readonly registry: PluginRegistry;

    constructor(registry: PluginRegistry)
    {
        this.registry = registry;
        this.marked = new Marked({ gfm: true, breaks: false });

        this.marked.use({
            renderer:
            {
                code: (token: Tokens.Code): string | false =>
                {
                    return this.renderCodeBlock(token);
                }
            }
        });

        this.marked.use({
            extensions: registry.all().flatMap((plugin) => this.pluginExtensions(plugin))
        });
    }

    public toHtml(markdown: string): string
    {
        const html = this.marked.parse(markdown, { async: false });

        return DOMPurify.sanitize(html, {
            FORBID_TAGS: ["style"],
            ADD_ATTR: ["target"]
        });
    }

    /** Plugin syntax extensions that are active only while the plugin is enabled. */
    private pluginExtensions(plugin: MarkdownPlugin): (TokenizerExtension & RendererExtension)[]
    {
        const registry = this.registry;

        return (plugin.markdownExtensions ?? []).map((extension) =>
        {
            const tokenizer = extension.tokenizer;

            return {
                ...extension,
                tokenizer(this: TokenizerThis, source: string, tokens: Tokens.Generic[])
                {
                    return registry.isEnabled(plugin.id) ? tokenizer?.call(this, source, tokens) : undefined;
                }
            } as TokenizerExtension & RendererExtension;
        });
    }

    private renderCodeBlock(token: Tokens.Code): string | false
    {
        const language = (token.lang ?? "").trim().split(/\s+/)[0].toLowerCase();

        if (language === "")
        {
            return false;
        }

        const plugin = this.registry.findForLanguage(language);

        if (plugin === undefined)
        {
            return false;
        }

        const content = plugin.renderCodeBlock(token.text, language);

        return PluginMarkup.block(token.raw.trimEnd(), token.text, language, content);
    }
}
