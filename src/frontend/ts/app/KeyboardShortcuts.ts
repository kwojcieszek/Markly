/**
 * Maps key combinations such as "ctrl+shift+s" to application action names.
 */
export class KeyboardShortcuts
{
    private readonly bindings = new Map<string, string>();
    private readonly handler: (action: string) => void;

    constructor(handler: (action: string) => void)
    {
        this.handler = handler;
    }

    public bind(combination: string, action: string): void
    {
        this.bindings.set(combination.toLowerCase(), action);
    }

    public attach(target: Window): void
    {
        target.addEventListener("keydown", (event) =>
        {
            // Single-line fields (dialogs, settings) keep their own shortcuts, e.g. Ctrl+Z.
            if (event.target instanceof HTMLInputElement)
            {
                return;
            }

            const action = this.bindings.get(KeyboardShortcuts.describe(event));

            if (action === undefined)
            {
                return;
            }

            event.preventDefault();

            this.handler(action);
        });
    }

    private static describe(event: KeyboardEvent): string
    {
        const parts: string[] = [];

        if (event.ctrlKey || event.metaKey)
        {
            parts.push("ctrl");
        }

        if (event.shiftKey)
        {
            parts.push("shift");
        }

        if (event.altKey)
        {
            parts.push("alt");
        }

        parts.push(event.key.toLowerCase());

        return parts.join("+");
    }
}
