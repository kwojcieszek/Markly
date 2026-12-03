/**
 * Plain-text Markdown editor built on a textarea.
 * Undo / redo is handled by the application (UndoHistory), shared with the preview.
 */
export class EditorView
{
    private static readonly indent = "    ";

    private readonly textarea: HTMLTextAreaElement;

    public get value(): string
    {
        return this.textarea.value;
    }

    public get selectionStart(): number
    {
        return this.textarea.selectionStart;
    }

    public get selectionEnd(): number
    {
        return this.textarea.selectionEnd;
    }

    public get scrollRatio(): number
    {
        const range = this.textarea.scrollHeight - this.textarea.clientHeight;

        return range > 0 ? this.textarea.scrollTop / range : 0;
    }

    constructor(textarea: HTMLTextAreaElement)
    {
        this.textarea = textarea;

        textarea.addEventListener("keydown", (event) =>
        {
            if (event.key === "Tab" && !event.ctrlKey && !event.altKey)
            {
                event.preventDefault();

                this.handleTab(event.shiftKey);
            }
        });
    }

    public setValue(text: string): void
    {
        this.textarea.value = text;
        this.textarea.setSelectionRange(0, 0);
        this.textarea.scrollTop = 0;
    }

    /** Replaces the text without moving the scroll position (used when syncing from the preview). */
    public replaceValue(text: string): void
    {
        if (this.textarea.value === text)
        {
            return;
        }

        const scrollTop = this.textarea.scrollTop;

        this.textarea.value = text;
        this.textarea.scrollTop = scrollTop;
    }

    /** Sets the selection without scrolling the editor. */
    public select(start: number, end: number): void
    {
        const length = this.textarea.value.length;

        this.textarea.setSelectionRange(Math.min(start, length), Math.min(end, length));
    }

    /** Selects the first occurrence of the text and scrolls it into view. */
    public reveal(text: string): void
    {
        const start = text === "" ? -1 : this.textarea.value.indexOf(text);

        this.textarea.focus();

        if (start < 0)
        {
            return;
        }

        const lineIndex = this.textarea.value.slice(0, start).split("\n").length - 1;
        const lineHeight = Number.parseFloat(getComputedStyle(this.textarea).lineHeight) || 20;

        this.textarea.setSelectionRange(start, start + text.length);
        this.textarea.scrollTop = Math.max(0, lineIndex * lineHeight - this.textarea.clientHeight / 3);
    }

    public onFocus(handler: () => void): void
    {
        this.textarea.addEventListener("focus", handler);
    }

    public onInput(handler: () => void): void
    {
        this.textarea.addEventListener("input", handler);
    }

    public onScroll(handler: () => void): void
    {
        this.textarea.addEventListener("scroll", handler);
    }

    public focus(): void
    {
        this.textarea.focus();
    }

    public setWordWrap(enabled: boolean): void
    {
        this.textarea.wrap = enabled ? "soft" : "off";
        this.textarea.classList.toggle("nowrap", !enabled);
    }

    /** Wraps the selection (or a placeholder) with prefix and suffix; unwraps when already wrapped. */
    public wrapSelection(prefix: string, suffix: string, placeholder: string): void
    {
        const { selectionStart: start, selectionEnd: end, value } = this.textarea;
        const selected = value.slice(start, end);
        const before = value.slice(start - prefix.length, start);
        const after = value.slice(end, end + suffix.length);

        if (selected !== "" && before === prefix && after === suffix)
        {
            this.replaceRange(start - prefix.length, end + suffix.length, selected);
            this.textarea.setSelectionRange(start - prefix.length, end - prefix.length);

            return;
        }

        const text = selected === "" ? placeholder : selected;

        this.replaceRange(start, end, `${prefix}${text}${suffix}`);
        this.textarea.setSelectionRange(start + prefix.length, start + prefix.length + text.length);
    }

    /** Adds the prefix to every selected line, or removes it when all lines already have it. */
    public toggleLinePrefix(prefix: string): void
    {
        const [lineStart, lineEnd] = this.selectedLineRange();
        const lines = this.textarea.value.slice(lineStart, lineEnd).split("\n");
        const allPrefixed = lines.every((line) => line.startsWith(prefix));
        const updated = lines.map((line) => allPrefixed ? line.slice(prefix.length) : `${prefix}${line}`);
        const text = updated.join("\n");

        this.replaceRange(lineStart, lineEnd, text);
        this.textarea.setSelectionRange(lineStart, lineStart + text.length);
    }

    /** Sets the heading level of the current line; the same level again removes the heading. */
    public setHeading(level: number): void
    {
        const [lineStart, lineEnd] = this.selectedLineRange();
        const line = this.textarea.value.slice(lineStart, lineEnd);
        const match = /^(#{1,6})\s+/.exec(line);
        const content = match === null ? line : line.slice(match[0].length);
        const marker = "#".repeat(level);
        const text = match !== null && match[1] === marker ? content : `${marker} ${content}`;

        this.replaceRange(lineStart, lineEnd, text);
        this.textarea.setSelectionRange(lineStart + text.length, lineStart + text.length);
    }

    /** Inserts a block of text on its own lines at the cursor. */
    public insertBlock(block: string): void
    {
        const { selectionStart: start, selectionEnd: end, value } = this.textarea;
        const before = value.slice(0, start);
        let leading = "";

        if (before !== "" && !before.endsWith("\n\n"))
        {
            leading = before.endsWith("\n") ? "\n" : "\n\n";
        }

        const text = `${leading}${block}${block.endsWith("\n") ? "" : "\n"}`;

        this.replaceRange(start, end, text);
        this.textarea.setSelectionRange(start + text.length, start + text.length);
    }

    private handleTab(outdent: boolean): void
    {
        const { selectionStart: start, selectionEnd: end, value } = this.textarea;

        if (!outdent && !value.slice(start, end).includes("\n"))
        {
            this.replaceRange(start, end, EditorView.indent);

            return;
        }

        const [lineStart, lineEnd] = this.selectedLineRange();
        const lines = value.slice(lineStart, lineEnd).split("\n");
        const updated = lines.map((line) => outdent ? line.replace(/^( {1,4}|\t)/, "") : `${EditorView.indent}${line}`);
        const text = updated.join("\n");

        this.replaceRange(lineStart, lineEnd, text);
        this.textarea.setSelectionRange(lineStart, lineStart + text.length);
    }

    private selectedLineRange(): [number, number]
    {
        const { selectionStart: start, selectionEnd: end, value } = this.textarea;
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        let lineEnd = value.indexOf("\n", end > start && value[end - 1] === "\n" ? end - 1 : end);

        if (lineEnd < 0)
        {
            lineEnd = value.length;
        }

        return [lineStart, lineEnd];
    }

    private replaceRange(start: number, end: number, text: string): void
    {
        this.textarea.focus();
        this.textarea.setSelectionRange(start, end);

        const inserted = text === ""
            ? document.execCommand("delete", false)
            : document.execCommand("insertText", false, text);

        if (!inserted)
        {
            this.textarea.setRangeText(text, start, end, "end");
            this.textarea.dispatchEvent(new Event("input", { bubbles: true }));
        }
    }
}
