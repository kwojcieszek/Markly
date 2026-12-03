import type { MarkdownPlugin } from "./MarkdownPlugin";
import type { PluginRenderContext } from "./PluginRenderContext";
import type { PluginSnippet } from "./PluginSnippet";

export class PluginRegistry
{
    private readonly plugins = new Map<string, MarkdownPlugin>();
    private readonly disabled = new Set<string>();

    public register(plugin: MarkdownPlugin): void
    {
        if (this.plugins.has(plugin.id))
        {
            throw new Error(`Plugin '${plugin.id}' is already registered.`);
        }

        this.plugins.set(plugin.id, plugin);
    }

    public all(): MarkdownPlugin[]
    {
        return Array.from(this.plugins.values());
    }

    public enabled(): MarkdownPlugin[]
    {
        return this.all().filter((plugin) => !this.disabled.has(plugin.id));
    }

    public isEnabled(id: string): boolean
    {
        return this.plugins.has(id) && !this.disabled.has(id);
    }

    public setDisabled(ids: readonly string[]): void
    {
        this.disabled.clear();

        for (const id of ids)
        {
            this.disabled.add(id);
        }
    }

    public snippets(): PluginSnippet[]
    {
        return this.enabled().flatMap((plugin) => [...plugin.snippets]);
    }

    public findSnippet(id: string): PluginSnippet | undefined
    {
        return this.snippets().find((snippet) => snippet.id === id);
    }

    public findForLanguage(language: string): MarkdownPlugin | undefined
    {
        return this.enabled().find((plugin) => plugin.languages.includes(language));
    }

    public async afterRender(container: HTMLElement, context: PluginRenderContext): Promise<void>
    {
        for (const plugin of this.enabled())
        {
            if (!context.isCurrent())
            {
                return;
            }

            try
            {
                await plugin.afterRender(container, context);
            }
            catch (error)
            {
                console.error(`Plugin '${plugin.id}' failed`, error);
            }
        }
    }
}
