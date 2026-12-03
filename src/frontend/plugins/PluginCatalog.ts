import { MermaidPlugin } from "./MermaidPlugin";
import { PluginRegistry } from "./PluginRegistry";

/**
 * The single place where built-in plugins are registered.
 * To add a plugin, implement MarkdownPlugin and register it here.
 */
export class PluginCatalog
{
    public static createRegistry(): PluginRegistry
    {
        const registry = new PluginRegistry();

        registry.register(new MermaidPlugin());

        return registry;
    }
}
