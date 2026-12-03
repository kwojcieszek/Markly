import { I18n } from "../../i18n/I18n";
import type { TranslationKey } from "../../i18n/TranslationKey";
import { BackendApi } from "../../core/BackendApi";
import { PathUtils } from "../../core/PathUtils";
import type { DirEntry } from "../../models/DirEntry";
import { Icons } from "../Icons";

/**
 * Collapsible file tree showing the folder of the current file.
 */
export class Sidebar
{
    private readonly element: HTMLElement;
    private readonly titleElement: HTMLElement;
    private readonly treeElement: HTMLElement;
    private readonly expanded = new Set<string>();
    private readonly onFileSelected: (path: string) => void;
    private readonly onAction: (action: string) => void;
    private readonly onToggleFavorite: (entry: DirEntry) => void;
    private favorites: readonly string[] = [];
    private rootDirectory: string | null = null;
    private activeFile: string | null = null;
    private showAllFiles = false;

    public get root(): string | null
    {
        return this.rootDirectory;
    }

    constructor(
        element: HTMLElement,
        onFileSelected: (path: string) => void,
        onAction: (action: string) => void,
        onToggleFavorite: (entry: DirEntry) => void)
    {
        this.element = element;
        this.titleElement = element.querySelector<HTMLElement>("#sidebar-title")!;
        this.treeElement = element.querySelector<HTMLElement>("#sidebar-tree")!;
        this.onFileSelected = onFileSelected;
        this.onAction = onAction;
        this.onToggleFavorite = onToggleFavorite;

        element.querySelector(".sidebar-header")!.addEventListener("click", (event) =>
        {
            const button = (event.target as HTMLElement).closest<HTMLElement>("[data-sidebar]");

            if (button !== null)
            {
                void this.handleHeaderAction(button.dataset.sidebar ?? "");
            }
        });

        this.renderEmpty("sidebar.nothingOpen");
    }

    public setVisible(visible: boolean): void
    {
        this.element.classList.toggle("hidden", !visible);
    }

    /** Marks the rows of favorite files and folders with a filled star. */
    public setFavorites(paths: readonly string[]): void
    {
        this.favorites = paths;

        for (const row of Array.from(this.treeElement.querySelectorAll<HTMLElement>(".tree-row")))
        {
            row.querySelector(".star")?.classList.toggle("favorite", this.isFavorite(row.dataset.path ?? ""));
        }

        this.updateRootFavorite();
    }

    public async setShowAllFiles(showAllFiles: boolean): Promise<void>
    {
        if (this.showAllFiles === showAllFiles)
        {
            return;
        }

        this.showAllFiles = showAllFiles;

        await this.refresh();
    }

    public async setRoot(directory: string): Promise<void>
    {
        this.rootDirectory = directory;
        this.expanded.clear();

        await this.refresh();
    }

    /** Highlights the file and switches the root to its folder when the file lies outside the tree. */
    public async setActiveFile(path: string | null): Promise<void>
    {
        this.activeFile = path;

        if (path !== null && (this.rootDirectory === null || !PathUtils.isInside(this.rootDirectory, path)))
        {
            await this.setRoot(PathUtils.dirname(path));

            return;
        }

        this.highlightActive();
    }

    public async refresh(): Promise<void>
    {
        if (this.rootDirectory === null)
        {
            return;
        }

        const name = PathUtils.basename(this.rootDirectory.replace(/[\\/]+$/, "")) || this.rootDirectory;

        this.titleElement.textContent = name;
        this.titleElement.title = this.rootDirectory;
        this.updateRootFavorite();

        const container = document.createElement("div");

        await this.renderDirectory(this.rootDirectory, container, 0);

        this.treeElement.replaceChildren(...Array.from(container.childNodes));

        if (this.treeElement.childElementCount === 0)
        {
            this.renderEmpty("sidebar.noMarkdown");
        }

        this.highlightActive();
    }

    private async handleHeaderAction(action: string): Promise<void>
    {
        if (action === "up")
        {
            await this.goUp();

            return;
        }

        if (action === "refresh")
        {
            await this.refresh();

            return;
        }

        this.onAction(action);
    }

    private async goUp(): Promise<void>
    {
        if (this.rootDirectory === null)
        {
            return;
        }

        const parent = PathUtils.dirname(this.rootDirectory.replace(/[\\/]+$/, ""));

        if (parent === "" || parent === this.rootDirectory)
        {
            return;
        }

        await this.setRoot(parent);
    }

    private async renderDirectory(path: string, container: HTMLElement, depth: number): Promise<void>
    {
        let entries: DirEntry[];

        try
        {
            entries = await BackendApi.listDirectory(path, this.showAllFiles);
        }
        catch (error)
        {
            container.append(this.createTextMessage(String(error), depth));

            return;
        }

        for (const entry of entries)
        {
            const row = this.createRow(entry, depth);

            container.append(row);

            if (entry.isDirectory && this.expanded.has(entry.path))
            {
                const children = this.createChildren();

                container.append(children);

                await this.renderDirectory(entry.path, children, depth + 1);
            }
        }
    }

    private createRow(entry: DirEntry, depth: number): HTMLElement
    {
        const row = document.createElement("div");
        const chevron = entry.isDirectory ? Icons.svg("chevron") : "";

        row.className = entry.isDirectory ? "tree-row directory" : "tree-row file";
        row.dataset.path = entry.path;
        row.title = entry.path;
        row.style.paddingLeft = `${8 + depth * 14}px`;
        row.innerHTML = `<span class="chevron">${chevron}</span><span class="icon">${Icons.svg(entry.isDirectory ? "folder" : "file")}</span><span class="tree-name"></span><button class="tb star" data-i18n-title="sidebar.toggleFavorite" title="${I18n.t("sidebar.toggleFavorite")}">${Icons.svg("star")}</button>`;
        row.querySelector(".tree-name")!.textContent = entry.name;

        if (entry.isDirectory && this.expanded.has(entry.path))
        {
            row.classList.add("expanded");
        }

        row.querySelector(".star")!.classList.toggle("favorite", this.isFavorite(entry.path));

        row.addEventListener("click", (event) =>
        {
            if ((event.target as HTMLElement).closest(".star") !== null)
            {
                this.onToggleFavorite(entry);

                return;
            }

            if (entry.isDirectory)
            {
                void this.toggleDirectory(row, entry, depth);

                return;
            }

            this.onFileSelected(entry.path);
        });

        return row;
    }

    private async toggleDirectory(row: HTMLElement, entry: DirEntry, depth: number): Promise<void>
    {
        const next = row.nextElementSibling;

        if (this.expanded.has(entry.path))
        {
            this.expanded.delete(entry.path);
            row.classList.remove("expanded");

            if (next !== null && next.classList.contains("tree-children"))
            {
                next.remove();
            }

            return;
        }

        this.expanded.add(entry.path);
        row.classList.add("expanded");

        const children = this.createChildren();

        row.after(children);

        await this.renderDirectory(entry.path, children, depth + 1);

        if (children.childElementCount === 0)
        {
            children.append(this.createMessage("sidebar.empty", depth + 1));
        }

        this.highlightActive();
    }

    private createChildren(): HTMLElement
    {
        const children = document.createElement("div");

        children.className = "tree-children";

        return children;
    }

    private createMessage(key: TranslationKey, depth: number): HTMLElement
    {
        const message = this.createTextMessage(I18n.t(key), depth);

        message.dataset.i18n = key;

        return message;
    }

    private createTextMessage(text: string, depth: number): HTMLElement
    {
        const message = document.createElement("div");

        message.className = "tree-empty";
        message.style.paddingLeft = `${30 + depth * 14}px`;
        message.textContent = text;

        return message;
    }

    private renderEmpty(key: TranslationKey): void
    {
        const message = document.createElement("div");

        message.className = "tree-empty";
        message.dataset.i18n = key;
        message.textContent = I18n.t(key);
        this.treeElement.replaceChildren(message);
    }

    private updateRootFavorite(): void
    {
        const button = this.element.querySelector<HTMLButtonElement>("[data-sidebar='favoriteFolder']");

        if (button === null)
        {
            return;
        }

        button.disabled = this.rootDirectory === null;
        button.classList.toggle("favorite", this.rootDirectory !== null && this.isFavorite(this.rootDirectory));
    }

    private isFavorite(path: string): boolean
    {
        return this.favorites.some((favorite) => PathUtils.isSameFile(favorite, path));
    }

    private highlightActive(): void
    {
        for (const row of Array.from(this.treeElement.querySelectorAll<HTMLElement>(".tree-row.file")))
        {
            row.classList.toggle("active", PathUtils.isSameFile(row.dataset.path ?? null, this.activeFile));
        }
    }
}
