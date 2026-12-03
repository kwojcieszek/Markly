import { I18n } from "../../i18n/I18n";
import type { TranslationKey } from "../../i18n/TranslationKey";
import { Icons } from "../Icons";

type ColumnAlignment = "left" | "center" | "right";

/**
 * Table editing in the editable preview: a floating toolbar shown above the table that
 * contains the caret (rows, columns, alignment, delete) and spreadsheet-like keyboard
 * navigation (Tab / Shift+Tab between cells, Enter to the cell below).
 *
 * Markdown tables have exactly one header row and no merged cells, so the operations keep
 * that shape. Every change raises an input event on the article so the document is synced.
 */
export class TableEditor
{
    private static readonly buttons: ReadonlyArray<[string, string, TranslationKey | null]> =
    [
        ["rowAbove", "tableRowAbove", "table.rowAbove"],
        ["rowBelow", "tableRowBelow", "table.rowBelow"],
        ["rowDelete", "tableRowDelete", "table.rowDelete"],
        ["|", "", null],
        ["columnLeft", "tableColumnLeft", "table.columnLeft"],
        ["columnRight", "tableColumnRight", "table.columnRight"],
        ["columnDelete", "tableColumnDelete", "table.columnDelete"],
        ["|", "", null],
        ["alignLeft", "alignLeft", "table.alignLeft"],
        ["alignCenter", "alignCenter", "table.alignCenter"],
        ["alignRight", "alignRight", "table.alignRight"],
        ["|", "", null],
        ["tableDelete", "trash", "table.delete"]
    ];

    private readonly pane: HTMLElement;
    private readonly article: HTMLElement;
    private readonly isEditable: () => boolean;
    private readonly toolbar: HTMLElement;
    private activeCell: HTMLTableCellElement | null = null;

    constructor(pane: HTMLElement, article: HTMLElement, isEditable: () => boolean)
    {
        this.pane = pane;
        this.article = article;
        this.isEditable = isEditable;
        this.toolbar = this.createToolbar();

        pane.append(this.toolbar);

        document.addEventListener("selectionchange", () =>
        {
            this.update();
        });

        window.addEventListener("resize", () =>
        {
            this.position();
        });

        article.addEventListener("keydown", (event) =>
        {
            this.handleKeyDown(event);
        });
    }

    public hide(): void
    {
        this.setActiveCell(null);
    }

    /** Shows the toolbar for the cell containing the caret, or hides it. */
    public update(): void
    {
        this.setActiveCell(this.isEditable() ? this.cellAtCaret() : null);
    }

    private static isHeaderRow(row: HTMLTableRowElement): boolean
    {
        return row.parentElement?.nodeName === "THEAD" || (row.cells.length > 0 && row.cells[0].nodeName === "TH");
    }

    private static alignmentOf(cell: HTMLTableCellElement): string
    {
        return (cell.getAttribute("align") ?? cell.style.textAlign ?? "").toLowerCase();
    }

    private static createCell(tag: "td" | "th", alignment: string | null): HTMLTableCellElement
    {
        const cell = document.createElement(tag);

        if (alignment !== null)
        {
            cell.setAttribute("align", alignment);
        }

        cell.append(document.createElement("br"));

        return cell;
    }

    private createToolbar(): HTMLElement
    {
        const toolbar = document.createElement("div");

        toolbar.className = "table-toolbar";
        toolbar.hidden = true;
        toolbar.contentEditable = "false";

        for (const [action, icon, title] of TableEditor.buttons)
        {
            if (action === "|" || title === null)
            {
                const separator = document.createElement("span");

                separator.className = "separator";
                toolbar.append(separator);

                continue;
            }

            const button = document.createElement("button");

            button.className = "tb";
            button.dataset.tableAction = action;
            button.dataset.i18nTitle = title;
            button.title = I18n.t(title);
            button.innerHTML = Icons.svg(icon);
            toolbar.append(button);
        }

        // Keep the caret in the table while clicking the toolbar.
        toolbar.addEventListener("mousedown", (event) =>
        {
            event.preventDefault();
        });

        toolbar.addEventListener("click", (event) =>
        {
            const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-table-action]");

            if (button !== null && !button.disabled)
            {
                this.run(button.dataset.tableAction ?? "");
            }
        });

        return toolbar;
    }

    private run(action: string): void
    {
        const cell = this.activeCell;

        if (cell === null)
        {
            return;
        }

        switch (action)
        {
            case "rowAbove":
                this.insertRow(cell, false);
                break;
            case "rowBelow":
                this.insertRow(cell, true);
                break;
            case "rowDelete":
                this.deleteRow(cell);
                break;
            case "columnLeft":
                this.insertColumn(cell, false);
                break;
            case "columnRight":
                this.insertColumn(cell, true);
                break;
            case "columnDelete":
                this.deleteColumn(cell);
                break;
            case "alignLeft":
                this.alignColumn(cell, "left");
                break;
            case "alignCenter":
                this.alignColumn(cell, "center");
                break;
            case "alignRight":
                this.alignColumn(cell, "right");
                break;
            case "tableDelete":
                this.deleteTable(cell);
                break;
            default:
                return;
        }

        this.notifyChanged();
    }

    private insertRow(cell: HTMLTableCellElement, below: boolean): HTMLTableRowElement | null
    {
        const row = cell.parentElement as HTMLTableRowElement;
        const table = this.tableOf(cell);

        if (TableEditor.isHeaderRow(row) && !below)
        {
            return null;
        }

        const newRow = this.createBodyRow(table);

        if (TableEditor.isHeaderRow(row))
        {
            const body = this.bodyOf(table);

            body.insertBefore(newRow, body.firstChild);
        }
        else
        {
            row.parentElement!.insertBefore(newRow, below ? row.nextSibling : row);
        }

        this.placeCaret(newRow.cells[cell.cellIndex] ?? newRow.cells[0]);

        return newRow;
    }

    private deleteRow(cell: HTMLTableCellElement): void
    {
        const row = cell.parentElement as HTMLTableRowElement;

        if (TableEditor.isHeaderRow(row))
        {
            return;
        }

        const table = this.tableOf(cell);
        const index = row.rowIndex;
        const column = cell.cellIndex;

        row.remove();

        const target = table.rows[Math.min(index, table.rows.length - 1)];

        this.placeCaret(target.cells[column] ?? target.cells[0]);
    }

    private insertColumn(cell: HTMLTableCellElement, right: boolean): void
    {
        const table = this.tableOf(cell);
        const index = cell.cellIndex + (right ? 1 : 0);
        let target: HTMLTableCellElement | null = null;

        for (const row of Array.from(table.rows))
        {
            const newCell = TableEditor.createCell(TableEditor.isHeaderRow(row) ? "th" : "td", null);

            row.insertBefore(newCell, row.cells[index] ?? null);

            if (row === cell.parentElement)
            {
                target = newCell;
            }
        }

        this.placeCaret(target);
    }

    private deleteColumn(cell: HTMLTableCellElement): void
    {
        const table = this.tableOf(cell);
        const index = cell.cellIndex;
        const row = cell.parentElement as HTMLTableRowElement;

        if (row.cells.length <= 1)
        {
            this.deleteTable(cell);

            return;
        }

        for (const current of Array.from(table.rows))
        {
            current.cells[index]?.remove();
        }

        this.placeCaret(row.cells[Math.min(index, row.cells.length - 1)]);
    }

    /** Sets the alignment of the whole column; choosing the current alignment again clears it. */
    private alignColumn(cell: HTMLTableCellElement, alignment: ColumnAlignment): void
    {
        const table = this.tableOf(cell);
        const index = cell.cellIndex;
        const clear = TableEditor.alignmentOf(cell) === alignment;

        for (const row of Array.from(table.rows))
        {
            const current = row.cells[index];

            if (current === undefined)
            {
                continue;
            }

            current.style.textAlign = "";

            if (clear)
            {
                current.removeAttribute("align");
            }
            else
            {
                current.setAttribute("align", alignment);
            }
        }

        this.updateButtons(cell);
    }

    private deleteTable(cell: HTMLTableCellElement): void
    {
        const table = this.tableOf(cell);
        const paragraph = document.createElement("p");

        paragraph.append(document.createElement("br"));
        table.replaceWith(paragraph);

        this.placeCaret(paragraph);
    }

    private handleKeyDown(event: KeyboardEvent): void
    {
        if (!this.isEditable() || event.ctrlKey || event.altKey || event.metaKey)
        {
            return;
        }

        const cell = this.cellAtCaret();

        if (cell === null)
        {
            return;
        }

        if (event.key === "Tab")
        {
            event.preventDefault();

            this.moveHorizontally(cell, event.shiftKey ? -1 : 1);

            return;
        }

        if (event.key === "Enter" && !event.shiftKey)
        {
            // Markdown table cells cannot contain paragraphs: Enter moves to the cell below.
            event.preventDefault();

            this.moveDown(cell);
        }
    }

    private moveHorizontally(cell: HTMLTableCellElement, direction: number): void
    {
        const cells = Array.from(this.tableOf(cell).querySelectorAll<HTMLTableCellElement>("th, td"));
        const index = cells.indexOf(cell) + direction;

        if (index < 0)
        {
            return;
        }

        if (index >= cells.length)
        {
            const row = this.insertRow(cell, true);

            this.placeCaret(row?.cells[0] ?? null);
            this.notifyChanged();

            return;
        }

        this.selectContents(cells[index]);
    }

    private moveDown(cell: HTMLTableCellElement): void
    {
        const table = this.tableOf(cell);
        const row = cell.parentElement as HTMLTableRowElement;
        const next = table.rows[row.rowIndex + 1];

        if (next !== undefined)
        {
            this.placeCaret(next.cells[cell.cellIndex] ?? next.cells[0]);

            return;
        }

        this.insertRow(cell, true);
        this.notifyChanged();
    }

    private setActiveCell(cell: HTMLTableCellElement | null): void
    {
        const previousTable = this.activeCell?.closest("table") ?? null;
        const table = cell?.closest("table") ?? null;

        if (previousTable !== table)
        {
            previousTable?.classList.remove("table-active");
            table?.classList.add("table-active");
        }

        this.activeCell = cell;
        this.toolbar.hidden = cell === null;

        if (cell !== null)
        {
            this.updateButtons(cell);
            this.position();
        }
    }

    private updateButtons(cell: HTMLTableCellElement): void
    {
        const header = TableEditor.isHeaderRow(cell.parentElement as HTMLTableRowElement);
        const alignment = TableEditor.alignmentOf(cell);

        this.button("rowAbove").disabled = header;
        this.button("rowDelete").disabled = header;
        this.button("alignLeft").classList.toggle("active", alignment === "left");
        this.button("alignCenter").classList.toggle("active", alignment === "center");
        this.button("alignRight").classList.toggle("active", alignment === "right");
    }

    private position(): void
    {
        const table = this.activeCell?.closest("table");

        if (table === null || table === undefined || this.toolbar.hidden)
        {
            return;
        }

        const paneRect = this.pane.getBoundingClientRect();
        const tableRect = table.getBoundingClientRect();
        const height = this.toolbar.offsetHeight;
        const above = tableRect.top - paneRect.top + this.pane.scrollTop - height - 6;
        const top = Math.max(this.pane.scrollTop + 4, above);

        this.toolbar.style.top = `${top}px`;
        this.toolbar.style.left = `${Math.max(4, tableRect.left - paneRect.left + this.pane.scrollLeft)}px`;
    }

    private cellAtCaret(): HTMLTableCellElement | null
    {
        const anchor = window.getSelection()?.anchorNode ?? null;

        if (anchor === null || !this.article.contains(anchor))
        {
            return null;
        }

        const element = anchor instanceof HTMLElement ? anchor : anchor.parentElement;

        return element?.closest<HTMLTableCellElement>("td, th") ?? null;
    }

    private placeCaret(element: HTMLElement | null): void
    {
        if (element === null)
        {
            return;
        }

        const range = document.createRange();
        const selection = window.getSelection();

        range.selectNodeContents(element);
        range.collapse(false);

        selection?.removeAllRanges();
        selection?.addRange(range);

        this.update();
    }

    private selectContents(element: HTMLElement): void
    {
        const range = document.createRange();
        const selection = window.getSelection();

        range.selectNodeContents(element);

        selection?.removeAllRanges();
        selection?.addRange(range);
    }

    private createBodyRow(table: HTMLTableElement): HTMLTableRowElement
    {
        const header = table.rows[0];
        const row = document.createElement("tr");
        const count = header?.cells.length ?? 1;

        for (let index = 0; index < count; index++)
        {
            row.append(TableEditor.createCell("td", header?.cells[index]?.getAttribute("align") ?? null));
        }

        return row;
    }

    private bodyOf(table: HTMLTableElement): HTMLTableSectionElement
    {
        return table.tBodies[0] ?? table.createTBody();
    }

    private tableOf(cell: HTMLTableCellElement): HTMLTableElement
    {
        return cell.closest("table")!;
    }

    private button(action: string): HTMLButtonElement
    {
        return this.toolbar.querySelector<HTMLButtonElement>(`[data-table-action="${action}"]`)!;
    }

    private notifyChanged(): void
    {
        this.article.dispatchEvent(new Event("input", { bubbles: true }));
        this.position();
    }
}
