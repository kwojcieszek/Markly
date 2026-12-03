/**
 * Small modal asking for a link address (used when inserting links in the preview).
 */
export class LinkDialog
{
    private readonly dialog: HTMLDialogElement;
    private readonly input: HTMLInputElement;

    constructor(dialog: HTMLDialogElement)
    {
        this.dialog = dialog;
        this.input = dialog.querySelector<HTMLInputElement>("input")!;

        dialog.querySelector("[data-dialog='cancel']")!.addEventListener("click", () =>
        {
            dialog.close("");
        });
    }

    public ask(initial: string): Promise<string | null>
    {
        this.input.value = initial;
        this.dialog.returnValue = "";

        return new Promise((resolve) =>
        {
            this.dialog.addEventListener("close", () =>
            {
                const value = this.dialog.returnValue === "ok" ? this.input.value.trim() : "";

                resolve(value === "" ? null : value);
            }, { once: true });

            this.dialog.showModal();
            this.input.select();
        });
    }
}
