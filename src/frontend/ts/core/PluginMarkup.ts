import { HtmlUtils } from "./HtmlUtils";

/**
 * Wrappers for HTML produced by plugins.
 *
 * Every wrapper keeps the original Markdown and the plugin source (URI-encoded, because the
 * sanitizer drops attributes containing sequences such as "-->"), so edits made in the preview
 * can be converted back to Markdown without losing diagrams, formulas or charts.
 */
export class PluginMarkup
{
    public static block(markdown: string, source: string, language: string, html: string): string
    {
        return `<div class="plugin-block" data-language="${HtmlUtils.escape(language)}" data-source="${encodeURIComponent(source)}" data-markdown="${encodeURIComponent(markdown)}">${html}</div>`;
    }

    public static inline(markdown: string, source: string, html: string): string
    {
        return `<span class="plugin-inline" data-source="${encodeURIComponent(source)}" data-markdown="${encodeURIComponent(markdown)}">${html}</span>`;
    }

    /** Original plugin source (e.g. the diagram text) of a wrapper element. */
    public static source(element: HTMLElement): string
    {
        return PluginMarkup.decode(element.dataset.source);
    }

    /** Original Markdown of a wrapper element. */
    public static markdown(element: HTMLElement): string
    {
        return PluginMarkup.decode(element.dataset.markdown);
    }

    /** Source of the plugin wrapper that contains the element. */
    public static sourceOf(element: HTMLElement): string
    {
        const wrapper = element.closest<HTMLElement>(".plugin-block, .plugin-inline");

        return wrapper === null ? "" : PluginMarkup.source(wrapper);
    }

    private static decode(value: string | undefined): string
    {
        try
        {
            return decodeURIComponent(value ?? "");
        }
        catch
        {
            return value ?? "";
        }
    }
}
