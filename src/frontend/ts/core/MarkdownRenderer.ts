import DOMPurify from "dompurify";
import { Marked, type Tokens } from "marked";

import type { PluginRegistry } from "../plugins/PluginRegistry";
import { HtmlUtils } from "./HtmlUtils";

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

    /** Returns the original source of a plugin block produced by this renderer. */
    public static pluginSource(block: HTMLElement): string
    {
        try
        {
            return decodeURIComponent(block.dataset.source ?? "");
        }
        catch
        {
            return block.dataset.source ?? "";
        }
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

        // The wrapper keeps the original source, so edits made in the preview can be converted
        // back to Markdown without losing the block. The source is URI-encoded because the
        // sanitizer drops attributes containing sequences such as "-->" (common in diagrams).
        const source = encodeURIComponent(token.text);
        const content = plugin.renderCodeBlock(token.text, language);

        return `<div class="plugin-block" data-language="${HtmlUtils.escape(language)}" data-source="${source}">${content}</div>`;
    }
}
