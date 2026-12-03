import DOMPurify from "dompurify";
import { Marked, type Tokens } from "marked";

import type { PluginRegistry } from "../plugins/PluginRegistry";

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
    }

    public toHtml(markdown: string): string
    {
        const html = this.marked.parse(markdown, { async: false });

        return DOMPurify.sanitize(html, {
            FORBID_TAGS: ["style"],
            ADD_ATTR: ["target"]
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

        return plugin.renderCodeBlock(token.text, language);
    }
}
