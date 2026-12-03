/**
 * A template a plugin offers in the toolbar, inserted into the editor at the cursor.
 */
export interface PluginSnippet
{
    id: string;
    title: string;
    icon: string;
    text: string;
}
