import { gfm } from "@joplin/turndown-plugin-gfm";
import TurndownService from "turndown";

import { PluginMarkup } from "./PluginMarkup";

/**
 * Converts the edited preview HTML back into Markdown.
 *
 * Plugin blocks (e.g. Mermaid diagrams) are restored from the source kept in their
 * data attributes, and images keep their original (relative) paths.
 */
export class HtmlToMarkdown
{
    private readonly service: TurndownService;

    constructor()
    {
        this.service = new TurndownService({
            headingStyle: "atx",
            hr: "---",
            bulletListMarker: "-",
            codeBlockStyle: "fenced",
            fence: "```",
            emDelimiter: "*",
            strongDelimiter: "**",
            linkStyle: "inlined",
            // Turndown skips rules for elements without text (e.g. a chart canvas or a diagram
            // image); plugin wrappers must still be restored from their original Markdown.
            blankReplacement: (_content, node) =>
            {
                const element = node as HTMLElement;

                if (element.classList?.contains("plugin-block"))
                {
                    return `\n\n${PluginMarkup.markdown(element)}\n\n`;
                }

                if (element.classList?.contains("plugin-inline"))
                {
                    return PluginMarkup.markdown(element);
                }

                return (node as { isBlock?: boolean }).isBlock === true ? "\n\n" : "";
            }
        });

        this.service.use(gfm);
        this.addListItemRule();
        this.addPluginBlockRule();
        this.addImageRule();
    }

    public convert(container: HTMLElement): string
    {
        const clone = container.cloneNode(true) as HTMLElement;
        const markdown = this.service
            .turndown(clone)
            .replace(/^(\s*(?:[-*+]|\d+\.) \[[ x]\]) {2,}/gm, "$1 ")
            .replace(/[ \t]+$/gm, "")
            .trimEnd();

        return `${HtmlToMarkdown.collapseBlankLines(markdown)}\n`;
    }

    /** Collapses runs of empty lines (left by empty paragraphs) outside fenced code blocks. */
    private static collapseBlankLines(markdown: string): string
    {
        const result: string[] = [];
        let insideFence = false;
        let previousBlank = false;

        for (const line of markdown.split("\n"))
        {
            if (/^\s*(```|~~~)/.test(line))
            {
                insideFence = !insideFence;
            }

            const blank = line.trim() === "";

            if (blank && previousBlank && !insideFence)
            {
                continue;
            }

            result.push(line);
            previousBlank = blank;
        }

        return result.join("\n");
    }

    /** List items with a single space after the marker ("- item", "1. item") instead of padding to four columns. */
    private addListItemRule(): void
    {
        this.service.addRule("compactListItem", {
            filter: "li",
            replacement: (content, node) =>
            {
                const item = node as HTMLElement;
                const parent = item.parentElement;
                let prefix = "- ";

                if (parent?.nodeName === "OL")
                {
                    const start = Number.parseInt(parent.getAttribute("start") ?? "1", 10);
                    const index = Array.prototype.indexOf.call(parent.children, item) as number;

                    prefix = `${(Number.isNaN(start) ? 1 : start) + index}. `;
                }

                const indent = " ".repeat(prefix.length);
                const body = content
                    .replace(/^\n+/, "")
                    .replace(/\n+$/, "\n")
                    .replace(/\n(?!$)/gm, `\n${indent}`);
                const separator = item.nextSibling !== null && !body.endsWith("\n") ? "\n" : "";

                return `${prefix}${body}${separator}`;
            }
        });
    }

    private addPluginBlockRule(): void
    {
        this.service.addRule("pluginBlock", {
            filter: (node) => node.nodeName === "DIV" && node.classList.contains("plugin-block"),
            replacement: (_content, node) =>
            {
                return `\n\n${PluginMarkup.markdown(node as HTMLElement)}\n\n`;
            }
        });

        this.service.addRule("pluginInline", {
            filter: (node) => node.nodeName === "SPAN" && node.classList.contains("plugin-inline"),
            replacement: (_content, node) =>
            {
                return PluginMarkup.markdown(node as HTMLElement);
            }
        });
    }

    private addImageRule(): void
    {
        this.service.addRule("originalImage", {
            filter: "img",
            replacement: (_content, node) =>
            {
                const image = node as HTMLImageElement;
                const source = image.dataset.originalSrc ?? image.getAttribute("src") ?? "";
                const alt = (image.getAttribute("alt") ?? "").replace(/([[\]])/g, "\\$1");
                const title = image.getAttribute("title");
                const titlePart = title ? ` "${title.replace(/"/g, "\\\"")}"` : "";

                return source === "" ? "" : `![${alt}](${source}${titlePart})`;
            }
        });
    }
}
