import { I18n } from "../../i18n/I18n";

export class StatusBar
{
    private readonly pathElement: HTMLElement;
    private readonly infoElement: HTMLElement;
    private messageTimer: number | undefined;
    private lastInfo = "";

    constructor(element: HTMLElement)
    {
        this.pathElement = element.querySelector<HTMLElement>("#status-path")!;
        this.infoElement = element.querySelector<HTMLElement>("#status-info")!;
    }

    public update(path: string | null, content: string, dirty: boolean): void
    {
        const words = content.trim() === "" ? 0 : content.trim().split(/\s+/).length;
        const lines = content === "" ? 1 : content.split("\n").length;
        const state = I18n.t(dirty ? "status.modified" : "status.saved");

        this.pathElement.textContent = path ?? I18n.t("status.untitled");
        this.pathElement.title = path ?? "";
        this.lastInfo = I18n.t("status.info", { words, lines, state });

        if (this.messageTimer === undefined)
        {
            this.infoElement.textContent = this.lastInfo;
        }
    }

    /** Shows a short message in place of the document info for a few seconds. */
    public showMessage(text: string, durationMs = 5000): void
    {
        window.clearTimeout(this.messageTimer);

        this.infoElement.textContent = text;
        this.messageTimer = window.setTimeout(() =>
        {
            this.messageTimer = undefined;
            this.infoElement.textContent = this.lastInfo;
        }, durationMs);
    }
}
