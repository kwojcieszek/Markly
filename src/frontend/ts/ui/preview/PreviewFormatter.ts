import { HtmlUtils } from "../../core/HtmlUtils";

/**
 * Formatting commands applied directly to the editable preview (WYSIWYG editing).
 * Uses the browser editing commands so that undo / redo keep working.
 */
export class PreviewFormatter
{
    private readonly article: HTMLElement;

    constructor(article: HTMLElement)
    {
        this.article = article;
    }

    public bold(): void
    {
        this.exec("bold");
    }

    public italic(): void
    {
        this.exec("italic");
    }

    public strike(): void
    {
        this.exec("strikeThrough");
    }

    /** Sets the heading level of the current block; the same level again turns it into a paragraph. */
    public heading(level: number): void
    {
        const tag = `H${level}`;
        const block = this.currentBlock();

        this.exec("formatBlock", block?.nodeName === tag ? "p" : tag.toLowerCase());
    }

    public bulletList(): void
    {
        this.exec("insertUnorderedList");
    }

    public orderedList(): void
    {
        this.exec("insertOrderedList");
    }

    public taskList(): void
    {
        if (this.closest("LI") === null)
        {
            this.exec("insertUnorderedList");
        }

        const item = this.closest("LI");

        if (item === null)
        {
            return;
        }

        const existing = item.querySelector(":scope > input[type='checkbox'], :scope > p > input[type='checkbox']");

        if (existing !== null)
        {
            existing.remove();
        }
        else
        {
            const checkbox = document.createElement("input");

            checkbox.type = "checkbox";
            item.prepend(checkbox, document.createTextNode(" "));
        }

        this.notifyChanged();
    }

    public quote(): void
    {
        this.exec("formatBlock", this.closest("BLOCKQUOTE") === null ? "blockquote" : "p");
    }

    /** Wraps the selection in <code>, or unwraps the code element around the caret. */
    public inlineCode(): void
    {
        const code = this.closest("CODE");

        if (code !== null && code.parentElement?.nodeName !== "PRE")
        {
            code.replaceWith(document.createTextNode(code.textContent ?? ""));
            this.notifyChanged();

            return;
        }

        const text = window.getSelection()?.toString() || "code";

        this.exec("insertHTML", `<code>${HtmlUtils.escape(text)}</code>`);
    }

    public link(url: string): void
    {
        const selection = window.getSelection();

        if (selection === null || selection.isCollapsed)
        {
            this.exec("insertHTML", `<a href="${HtmlUtils.escape(url)}">${HtmlUtils.escape(url)}</a>`);

            return;
        }

        this.exec("createLink", url);
    }

    public selectedText(): string
    {
        return window.getSelection()?.toString() ?? "";
    }

    public insertHtml(html: string): void
    {
        this.exec("insertHTML", html);
    }

    /** Saves the selection, e.g. before a dialog takes the focus. */
    public saveSelection(): Range | null
    {
        const selection = window.getSelection();

        if (selection === null || selection.rangeCount === 0)
        {
            return null;
        }

        const range = selection.getRangeAt(0);

        return this.article.contains(range.commonAncestorContainer) ? range.cloneRange() : null;
    }

    public restoreSelection(range: Range | null): void
    {
        this.article.focus();

        if (range === null)
        {
            return;
        }

        const selection = window.getSelection();

        selection?.removeAllRanges();
        selection?.addRange(range);
    }

    private exec(command: string, value?: string): void
    {
        this.ensureFocus();

        document.execCommand("styleWithCSS", false, "false");
        document.execCommand("defaultParagraphSeparator", false, "p");
        document.execCommand(command, false, value);
    }

    private ensureFocus(): void
    {
        const selection = window.getSelection();
        const inside = selection !== null && selection.rangeCount > 0
            && this.article.contains(selection.getRangeAt(0).commonAncestorContainer);

        if (inside)
        {
            return;
        }

        this.article.focus();

        const range = document.createRange();

        range.selectNodeContents(this.article);
        range.collapse(false);
        selection?.removeAllRanges();
        selection?.addRange(range);
    }

    private currentBlock(): HTMLElement | null
    {
        let node = this.anchorElement();

        while (node !== null && node !== this.article)
        {
            if (getComputedStyle(node).display === "block" || /^(H[1-6]|P|LI|BLOCKQUOTE|PRE)$/.test(node.nodeName))
            {
                return node;
            }

            node = node.parentElement;
        }

        return null;
    }

    private closest(tag: string): HTMLElement | null
    {
        let node = this.anchorElement();

        while (node !== null && node !== this.article)
        {
            if (node.nodeName === tag)
            {
                return node;
            }

            node = node.parentElement;
        }

        return null;
    }

    private anchorElement(): HTMLElement | null
    {
        const anchor = window.getSelection()?.anchorNode ?? null;

        if (anchor === null || !this.article.contains(anchor))
        {
            return null;
        }

        return anchor instanceof HTMLElement ? anchor : anchor.parentElement;
    }

    private notifyChanged(): void
    {
        this.article.dispatchEvent(new Event("input", { bubbles: true }));
    }
}
