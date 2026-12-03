import type { RendererExtension, TokenizerExtension } from "marked";

import type { PluginRenderContext } from "./PluginRenderContext";
import type { PluginSnippet } from "./PluginSnippet";

/**
 * Extension point of the Markdown preview.
 *
 * A plugin can:
 * - claim fenced code blocks by language (e.g. ```mermaid) and turn them into placeholder HTML,
 * - add its own Markdown syntax through marked extensions (e.g. $math$); their renderers wrap
 *   the output with PluginMarkup so the original Markdown survives editing in the preview,
 * - finish the work in afterRender, once the sanitized HTML is in the document
 *   (it may also post-process ordinary content, e.g. syntax highlighting of code blocks).
 */
export interface MarkdownPlugin
{
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly languages: readonly string[];
    readonly snippets: readonly PluginSnippet[];
    readonly markdownExtensions?: readonly (TokenizerExtension & RendererExtension)[];

    renderCodeBlock(source: string, language: string): string;

    afterRender(container: HTMLElement, context: PluginRenderContext): Promise<void>;
}
