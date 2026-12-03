import { ChartPlugin } from "./ChartPlugin";
import { KatexPlugin } from "./KatexPlugin";
import { MermaidPlugin } from "./MermaidPlugin";
import { PluginRegistry } from "./PluginRegistry";
import { ShikiPlugin } from "./ShikiPlugin";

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
        registry.register(new KatexPlugin());
        registry.register(new ChartPlugin());
        registry.register(new ShikiPlugin());

        return registry;
    }
}
