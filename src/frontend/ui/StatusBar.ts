export class StatusBar
{
    private readonly pathElement: HTMLElement;
    private readonly infoElement: HTMLElement;

    constructor(element: HTMLElement)
    {
        this.pathElement = element.querySelector<HTMLElement>("#status-path")!;
        this.infoElement = element.querySelector<HTMLElement>("#status-info")!;
    }

    public update(path: string | null, content: string, dirty: boolean): void
    {
        const words = content.trim() === "" ? 0 : content.trim().split(/\s+/).length;
        const lines = content === "" ? 1 : content.split("\n").length;
        const state = dirty ? "Modified" : "Saved";

        this.pathElement.textContent = path ?? "Untitled";
        this.pathElement.title = path ?? "";
        this.infoElement.textContent = `${words} words · ${lines} lines · ${state}`;
    }
}
