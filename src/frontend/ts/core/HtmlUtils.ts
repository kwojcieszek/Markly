export class HtmlUtils
{
    private static readonly entities: Record<string, string> =
    {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    };

    public static escape(text: string): string
    {
        return text.replace(/[&<>"']/g, (character) => HtmlUtils.entities[character]);
    }
}
