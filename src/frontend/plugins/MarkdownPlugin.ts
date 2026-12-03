import type { PluginRenderContext } from "./PluginRenderContext";
import type { PluginSnippet } from "./PluginSnippet";

/**
 * Extension point of the Markdown preview.
 *
 * A plugin claims fenced code blocks by language (e.g. ```mermaid), turns them into
 * placeholder HTML during Markdown rendering and finishes the work in afterRender,
 * once the sanitized HTML is in the document.
 */
export interface MarkdownPlugin
{
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly languages: readonly string[];
    readonly snippets: readonly PluginSnippet[];

    renderCodeBlock(source: string, language: string): string;

    afterRender(container: HTMLElement, context: PluginRenderContext): Promise<void>;
}
