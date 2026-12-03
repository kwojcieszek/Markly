import { I18n } from "../../i18n/I18n";
import { PathUtils } from "../../core/PathUtils";
import type { Library } from "../../models/Library";
import type { LibraryItem } from "../../models/LibraryItem";
import { Icons } from "../Icons";
import type { StartViewHandler } from "./StartViewHandler";

/**
 * Start screen in the main window: quick actions, favorites and recently opened files and folders.
 */
export class StartView
{
    private readonly element: HTMLElement;
    private readonly handler: StartViewHandler;
    private library: Library = { favorites: [], recent: [] };
    private showRecent = true;

    public get isVisible(): boolean
    {
        return !this.element.hidden;
    }

    constructor(element: HTMLElement, handler: StartViewHandler)
    {
        this.element = element;
        this.handler = handler;

        element.addEventListener("click", (event) =>
        {
            this.handleClick(event);
        });
    }

    public show(): void
    {
        this.element.hidden = false;
        this.render();
    }

    public hide(): void
    {
        this.element.hidden = true;
    }

    public setLibrary(library: Library): void
    {
        this.library = library;

        if (this.isVisible)
        {
            this.render();
        }
    }

    public setShowRecent(showRecent: boolean): void
    {
        if (this.showRecent === showRecent)
        {
            return;
        }

        this.showRecent = showRecent;

        if (this.isVisible)
        {
            this.render();
        }
    }

    private render(): void
    {
        const container = document.createElement("div");

        container.className = "start-inner";
        container.innerHTML = `
            <header class="start-header">
                <h1>Markly</h1>
                <p>${I18n.t("app.tagline")}</p>
            </header>
            <div class="start-actions">
                <button class="start-action" data-start-action="new">${Icons.svg("newFile")}<span>${I18n.t("start.newFile")}</span></button>
                <button class="start-action" data-start-action="open">${Icons.svg("file")}<span>${I18n.t("start.openFile")}</span></button>
                <button class="start-action" data-start-action="openFolder">${Icons.svg("folder")}<span>${I18n.t("start.openFolder")}</span></button>
            </div>`;

        container.append(this.createSection(I18n.t("start.favorites"), "favorites", this.library.favorites, false,
            I18n.t("start.favoritesEmpty")));

        if (this.showRecent)
        {
            container.append(this.createSection(I18n.t("start.recent"), "recent", this.library.recent, true,
                I18n.t("start.recentEmpty")));
        }

        this.element.replaceChildren(container);
    }

    private createSection(title: string, kind: string, items: readonly LibraryItem[], clearable: boolean, emptyText: string): HTMLElement
    {
        const section = document.createElement("section");
        const heading = document.createElement("div");
        const list = document.createElement("div");

        section.className = "start-section";
        heading.className = "start-section-header";
        heading.innerHTML = `<h2></h2>`;
        heading.querySelector("h2")!.textContent = title;

        if (clearable && items.length > 0)
        {
            const clear = document.createElement("button");

            clear.className = "link-button";
            clear.dataset.startAction = "clearRecent";
            clear.textContent = I18n.t("start.clear");
            heading.append(clear);
        }

        list.className = "start-list";

        if (items.length === 0)
        {
            const empty = document.createElement("div");

            empty.className = "start-empty";
            empty.textContent = emptyText;
            list.append(empty);
        }

        items.forEach((item, index) =>
        {
            list.append(this.createItem(item, kind, index));
        });

        section.append(heading, list);

        return section;
    }

    private createItem(item: LibraryItem, kind: string, index: number): HTMLElement
    {
        const row = document.createElement("div");
        const favorite = this.isFavorite(item.path);
        const name = PathUtils.basename(item.path.replace(/[\\/]+$/, "")) || item.path;
        const location = PathUtils.dirname(item.path);
        const removeButton = kind === "recent"
            ? `<button class="tb" data-item-action="remove" title="${I18n.t("start.removeFromList")}">${Icons.svg("close")}</button>`
            : "";

        row.className = item.exists ? "start-item" : "start-item missing";
        row.dataset.kind = kind;
        row.dataset.index = String(index);
        row.title = item.exists ? item.path : I18n.t("start.notFound", { path: item.path });
        row.innerHTML = `
            <span class="start-item-icon">${Icons.svg(item.isDirectory ? "folder" : "file")}</span>
            <span class="start-item-text">
                <span class="start-item-name"></span>
                <span class="start-item-path"></span>
            </span>
            <button class="tb star${favorite ? " favorite" : ""}" data-item-action="favorite" title="${I18n.t(favorite ? "toolbar.removeFavorite" : "toolbar.addFavorite")}">${Icons.svg("star")}</button>
            ${removeButton}`;
        row.querySelector(".start-item-name")!.textContent = name;
        row.querySelector(".start-item-path")!.textContent = location;

        return row;
    }

    private isFavorite(path: string): boolean
    {
        return this.library.favorites.some((item) => PathUtils.isSameFile(item.path, path));
    }

    private handleClick(event: MouseEvent): void
    {
        const target = event.target as HTMLElement;
        const startAction = target.closest<HTMLElement>("[data-start-action]");

        if (startAction !== null)
        {
            const action = startAction.dataset.startAction ?? "";

            if (action === "clearRecent")
            {
                this.handler.clearRecent();
            }
            else
            {
                this.handler.runAction(action);
            }

            return;
        }

        const row = target.closest<HTMLElement>(".start-item");

        if (row === null)
        {
            return;
        }

        const items = row.dataset.kind === "favorites" ? this.library.favorites : this.library.recent;
        const item = items[Number(row.dataset.index)];

        if (item === undefined)
        {
            return;
        }

        const itemAction = target.closest<HTMLElement>("[data-item-action]")?.dataset.itemAction;

        if (itemAction === "favorite")
        {
            this.handler.toggleFavorite(item);
        }
        else if (itemAction === "remove")
        {
            this.handler.removeRecent(item);
        }
        else
        {
            this.handler.openItem(item);
        }
    }
}
