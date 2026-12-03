import { HtmlUtils } from "../core/HtmlUtils";
import { I18n } from "../i18n/I18n";
import { PluginMarkup } from "../core/PluginMarkup";
import type { MarkdownPlugin } from "./MarkdownPlugin";
import type { PluginRenderContext } from "./PluginRenderContext";
import type { PluginSnippet } from "./PluginSnippet";

/**
 * PlantUML diagrams from ```plantuml code blocks.
 *
 * The diagram text is compressed and encoded the PlantUML way and rendered as SVG by the
 * PlantUML server configured in the settings (by default the public plantuml.com server,
 * which means the diagram text is sent there; a local server can be used instead).
 */
export class PlantUmlPlugin implements MarkdownPlugin
{
    private static readonly blockSelector = ".plantuml-block";
    private static readonly alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";

    private readonly encoded = new Map<string, string>();

    public readonly id = "plantuml";
    public readonly name = "PlantUML";
    public readonly description = "UML diagrams from ```plantuml code blocks, rendered by the PlantUML server set below (the diagram text is sent to that server).";
    public readonly languages: readonly string[] = ["plantuml", "puml", "uml"];
    public readonly snippets: readonly PluginSnippet[] =
    [
        {
            id: "plantuml-sequence",
            title: "Insert PlantUML diagram",
            icon: "uml",
            text: "```plantuml\n@startuml\nAlice -> Bob: Request\nBob --> Alice: Response\n@enduml\n```\n"
        }
    ];

    public renderCodeBlock(): string
    {
        return `<div class="plantuml-block"></div>`;
    }

    public async afterRender(container: HTMLElement, context: PluginRenderContext): Promise<void>
    {
        const server = context.settings.plantUmlServer.replace(/\/+$/, "");

        for (const block of Array.from(container.querySelectorAll<HTMLElement>(PlantUmlPlugin.blockSelector)))
        {
            if (!context.isCurrent())
            {
                return;
            }

            const encoded = await this.encode(PluginMarkup.sourceOf(block));
            const image = document.createElement("img");

            image.alt = I18n.t("plugin.plantUmlAlt");
            image.src = `${server}/svg/${encoded}`;
            image.addEventListener("error", () =>
            {
                block.classList.add("error");
                block.innerHTML = `<div class="plugin-error"><strong>${HtmlUtils.escape(I18n.t("plugin.plantUmlError"))}</strong><pre>${HtmlUtils.escape(I18n.t("plugin.plantUmlLoadError", { server }))}</pre></div>`;
            }, { once: true });

            block.replaceChildren(image);
        }
    }

    private static encode64(bytes: Uint8Array): string
    {
        const alphabet = PlantUmlPlugin.alphabet;
        let result = "";

        for (let index = 0; index < bytes.length; index += 3)
        {
            const first = bytes[index];
            const second = bytes[index + 1] ?? 0;
            const third = bytes[index + 2] ?? 0;

            result += alphabet[first >> 2];
            result += alphabet[((first & 0x3) << 4) | (second >> 4)];
            result += alphabet[((second & 0xf) << 2) | (third >> 6)];
            result += alphabet[third & 0x3f];
        }

        return result;
    }

    private async encode(source: string): Promise<string>
    {
        const text = /@start\w+/.test(source) ? source : `@startuml\n${source}\n@enduml`;
        const cached = this.encoded.get(text);

        if (cached !== undefined)
        {
            return cached;
        }

        const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"));
        const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
        const encoded = PlantUmlPlugin.encode64(bytes);

        this.encoded.set(text, encoded);

        return encoded;
    }
}
