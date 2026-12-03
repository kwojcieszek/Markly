export class FontCatalog
{
    public static readonly textFonts: readonly string[] =
    [
        "Segoe UI",
        "Calibri",
        "Arial",
        "Verdana",
        "Tahoma",
        "Georgia",
        "Cambria",
        "Times New Roman",
        "Palatino Linotype",
        "Cascadia Code",
        "Consolas"
    ];

    public static readonly monospaceFonts: readonly string[] =
    [
        "Cascadia Code",
        "Cascadia Mono",
        "Consolas",
        "Courier New",
        "Lucida Console"
    ];

    public static toCss(font: string, monospace: boolean): string
    {
        const fallback = monospace ? "ui-monospace, Consolas, monospace" : "system-ui, sans-serif";

        return `"${font.replace(/"/g, "")}", ${fallback}`;
    }

    /** Fills a select element with fonts, keeping a custom current value visible. */
    public static fillSelect(select: HTMLSelectElement, fonts: readonly string[], current: string): void
    {
        const options = fonts.includes(current) ? fonts : [current, ...fonts];

        select.replaceChildren();

        for (const font of options)
        {
            const option = document.createElement("option");

            option.value = font;
            option.textContent = font;
            option.style.fontFamily = FontCatalog.toCss(font, false);
            select.append(option);
        }

        select.value = current;
    }
}
