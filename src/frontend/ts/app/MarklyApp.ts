import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, message, open, save, type DialogFilter } from "@tauri-apps/plugin-dialog";
import { openPath, openUrl } from "@tauri-apps/plugin-opener";

import { BackendApi } from "../core/BackendApi";
import { FontCatalog } from "../core/FontCatalog";
import { MarkdownRenderer } from "../core/MarkdownRenderer";
import { PathUtils } from "../core/PathUtils";
import { ThemeManager } from "../core/ThemeManager";
import { I18n } from "../i18n/I18n";
import type { AppSettings } from "../models/AppSettings";
import type { Library } from "../models/Library";
import type { LibraryItem } from "../models/LibraryItem";
import type { ThemeMode } from "../models/ThemeMode";
import type { ViewMode } from "../models/ViewMode";
import { PluginCatalog } from "../plugins/PluginCatalog";
import type { PluginRegistry } from "../plugins/PluginRegistry";
import { EditorView } from "../ui/editor/EditorView";
import { Icons } from "../ui/Icons";
import { LinkDialog } from "../ui/preview/LinkDialog";
import { PreviewFormatter } from "../ui/preview/PreviewFormatter";
import { PreviewView } from "../ui/preview/PreviewView";
import { Sidebar } from "../ui/layout/Sidebar";
import { StartView } from "../ui/start/StartView";
import { StatusBar } from "../ui/layout/StatusBar";
import { Toolbar } from "../ui/layout/Toolbar";
import { DocumentState } from "./DocumentState";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { UndoHistory } from "./UndoHistory";
import type { UndoState } from "./UndoState";

type Action = () => unknown;
type EditSurface = "editor" | "preview";

/**
 * Main window controller: wires the toolbar, sidebar, editor and preview together
 * and implements file and formatting commands.
 */
export class MarklyApp
{
    private static readonly renderDelayMs = 180;
    private static readonly previewSyncDelayMs = 250;
    private static readonly defaultUndoLimit = 50;
    private static readonly pdfImageTimeoutMs = 8000;
    private static readonly imageExtensions = ["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp"];
    private static readonly markdownExtensions = ["md", "markdown", "mdown", "mkd", "mdx"];
    private static readonly minFontSize = 8;
    private static readonly maxFontSize = 48;
    private static readonly defaultFontSize = 15;
    private static readonly viewModes: readonly ViewMode[] = ["edit", "split", "preview"];
    private static readonly themeModes: readonly ThemeMode[] = ["auto", "light", "dark"];

    private readonly document = new DocumentState();
    private readonly themeManager = new ThemeManager();
    private readonly registry: PluginRegistry;
    private readonly editor: EditorView;
    private readonly preview: PreviewView;
    private readonly formatter: PreviewFormatter;
    private readonly linkDialog: LinkDialog;
    private readonly sidebar: Sidebar;
    private readonly startView: StartView;
    private readonly toolbar: Toolbar;
    private readonly statusBar: StatusBar;
    private readonly shortcuts: KeyboardShortcuts;
    private readonly history: UndoHistory;
    private readonly content: HTMLElement;
    private readonly actions: Map<string, Action>;
    private settings: AppSettings | null = null;
    private library: Library = { favorites: [], recent: [] };
    private renderTimer: number | undefined;
    private previewSyncTimer: number | undefined;
    private previewChanged = false;
    private lastSurface: EditSurface = "editor";
    private lastTitle = "";

    private get current(): AppSettings
    {
        if (this.settings === null)
        {
            throw new Error("Settings are not loaded yet.");
        }

        return this.settings;
    }

    constructor()
    {
        this.registry = PluginCatalog.createRegistry();
        this.content = MarklyApp.element("content");
        this.editor = new EditorView(MarklyApp.element<HTMLTextAreaElement>("editor"));
        this.preview = new PreviewView(
            MarklyApp.element("preview-pane"),
            MarklyApp.element("preview"),
            new MarkdownRenderer(this.registry),
            this.registry);
        this.formatter = new PreviewFormatter(this.preview.element);
        this.linkDialog = new LinkDialog(MarklyApp.element<HTMLDialogElement>("link-dialog"));
        this.sidebar = new Sidebar(
            MarklyApp.element("sidebar"),
            (path) => void this.openFile(path),
            (action) => this.runAction(action),
            (entry) => void this.toggleFavorite(entry.path, entry.isDirectory));
        this.startView = new StartView(MarklyApp.element("start-view"), {
            openItem: (item) => void this.openLibraryItem(item),
            toggleFavorite: (item) => void this.toggleFavorite(item.path, item.isDirectory),
            removeRecent: (item) => void this.updateLibrary(BackendApi.removeRecent(item.path)),
            clearRecent: () => void this.updateLibrary(BackendApi.clearRecent()),
            runAction: (action) => this.runAction(action)
        });
        this.toolbar = new Toolbar(
            MarklyApp.element("toolbar"),
            (action) => this.runAction(action),
            (font) => void this.updateSettings({ fontFamily: font }));
        this.statusBar = new StatusBar(MarklyApp.element("statusbar"));
        this.shortcuts = new KeyboardShortcuts((action) => this.runAction(action));
        this.history = new UndoHistory(MarklyApp.defaultUndoLimit);
        this.actions = this.createActions();
    }

    public async start(): Promise<void>
    {
        Icons.hydrate(document.body);

        this.bindShortcuts();
        this.bindEditor();
        this.bindPreview();
        this.themeManager.onChange(() => this.scheduleRender(0));

        const settings = await BackendApi.getSettings();

        this.applySettings(settings);

        await BackendApi.onSettingsChanged((changed) => this.applySettings(changed));
        await this.bindWindowEvents();
        await this.updateLibrary(BackendApi.getLibrary());

        const startupFile = await BackendApi.getStartupFile();

        this.showDocument();

        if (startupFile !== null)
        {
            await this.openFile(startupFile);
        }
        else
        {
            this.startView.show();
        }
    }

    private static tableTemplate(): string
    {
        const column = (number: number): string => I18n.t("editor.tableColumn", { number });
        const cell = I18n.t("editor.tableCell");

        return `| ${column(1)} | ${column(2)} | ${column(3)} |\n| --- | --- | --- |\n| ${cell} | ${cell} | ${cell} |\n`;
    }

    private static fileFilters(): DialogFilter[]
    {
        return [
            { name: I18n.t("filter.markdown"), extensions: MarklyApp.markdownExtensions },
            { name: I18n.t("filter.allFiles"), extensions: ["*"] }
        ];
    }

    private static imageFilters(): DialogFilter[]
    {
        return [{ name: I18n.t("filter.images"), extensions: MarklyApp.imageExtensions }];
    }

    private static pdfFilters(): DialogFilter[]
    {
        return [{ name: I18n.t("filter.pdf"), extensions: ["pdf"] }];
    }

    private static element<T extends HTMLElement = HTMLElement>(id: string): T
    {
        const element = document.getElementById(id);

        if (element === null)
        {
            throw new Error(`Missing element #${id}`);
        }

        return element as T;
    }

    private createActions(): Map<string, Action>
    {
        return new Map<string, Action>([
            ["new", () => this.newDocument()],
            ["undo", () => this.undo()],
            ["redo", () => this.redo()],
            ["open", () => this.openWithDialog()],
            ["save", () => this.saveDocument()],
            ["saveAs", () => this.saveDocumentAs()],
            ["newFile", () => this.createFileInFolder()],
            ["openFolder", () => this.openFolder()],
            ["home", () => this.toggleStartView()],
            ["exportPdf", () => this.exportPdf()],
            ["toggleFavorite", () => this.toggleCurrentFavorite()],
            ["favoriteFolder", () => this.toggleRootFavorite()],
            ["toggleSidebar", () => this.updateSettings({ sidebarVisible: !this.current.sidebarVisible })],
            ["openSettings", () => BackendApi.openSettingsWindow()],
            ["cycleTheme", () => this.cycleTheme()],
            ["fontIncrease", () => this.changeFontSize(1)],
            ["fontDecrease", () => this.changeFontSize(-1)],
            ["fontReset", () => this.updateSettings({ fontSize: MarklyApp.defaultFontSize })],
            ["mode-edit", () => this.setViewMode("edit")],
            ["mode-split", () => this.setViewMode("split")],
            ["mode-preview", () => this.setViewMode("preview")],
            ["cycleMode", () => this.cycleViewMode()],
            ["togglePreviewEditing", () => this.updateSettings({ previewEditing: !this.current.previewEditing })],
            ["bold", () => this.format(
                () => this.editor.wrapSelection("**", "**", I18n.t("editor.boldText")),
                () => this.formatter.bold())],
            ["italic", () => this.format(
                () => this.editor.wrapSelection("*", "*", I18n.t("editor.italicText")),
                () => this.formatter.italic())],
            ["strike", () => this.format(
                () => this.editor.wrapSelection("~~", "~~", I18n.t("editor.struckText")),
                () => this.formatter.strike())],
            ["h1", () => this.format(() => this.editor.setHeading(1), () => this.formatter.heading(1))],
            ["h2", () => this.format(() => this.editor.setHeading(2), () => this.formatter.heading(2))],
            ["h3", () => this.format(() => this.editor.setHeading(3), () => this.formatter.heading(3))],
            ["list", () => this.format(
                () => this.editor.toggleLinePrefix("- "),
                () => this.formatter.bulletList())],
            ["orderedList", () => this.format(
                () => this.editor.toggleLinePrefix("1. "),
                () => this.formatter.orderedList())],
            ["task", () => this.format(
                () => this.editor.toggleLinePrefix("- [ ] "),
                () => this.formatter.taskList())],
            ["quote", () => this.format(
                () => this.editor.toggleLinePrefix("> "),
                () => this.formatter.quote())],
            ["code", () => this.format(
                () => this.editor.wrapSelection("`", "`", I18n.t("editor.code")),
                () => this.formatter.inlineCode())],
            ["codeBlock", () => this.format(
                () => this.editor.wrapSelection("```\n", "\n```", I18n.t("editor.code")),
                () => this.insertIntoPreview(`\`\`\`\n${this.formatter.selectedText() || I18n.t("editor.code")}\n\`\`\`\n`))],
            ["link", () => this.format(
                () => this.editor.wrapSelection("[", "](https://)", I18n.t("editor.linkText")),
                () => this.insertLinkIntoPreview())],
            ["image", () => this.format(
                () => this.editor.wrapSelection("![", "](image.png)", I18n.t("editor.altText")),
                () => this.insertImageIntoPreview())],
            ["table", () => this.format(
                () => this.editor.insertBlock(MarklyApp.tableTemplate()),
                () => this.insertIntoPreview(MarklyApp.tableTemplate()))],
            ["rule", () => this.format(
                () => this.editor.insertBlock("---\n"),
                () => this.insertIntoPreview("---\n"))]
        ]);
    }

    private bindShortcuts(): void
    {
        const bindings: Array<[string, string]> = [
            ["ctrl+n", "new"],
            ["ctrl+z", "undo"],
            ["ctrl+y", "redo"],
            ["ctrl+shift+z", "redo"],
            ["ctrl+o", "open"],
            ["ctrl+shift+o", "openFolder"],
            ["ctrl+s", "save"],
            ["ctrl+shift+s", "saveAs"],
            ["ctrl+p", "exportPdf"],
            ["ctrl+b", "bold"],
            ["ctrl+i", "italic"],
            ["ctrl+k", "link"],
            ["ctrl+\\", "toggleSidebar"],
            ["ctrl+e", "cycleMode"],
            ["ctrl+,", "openSettings"],
            ["ctrl+=", "fontIncrease"],
            ["ctrl++", "fontIncrease"],
            ["ctrl+shift++", "fontIncrease"],
            ["ctrl+-", "fontDecrease"],
            ["ctrl+0", "fontReset"]
        ];

        for (const [combination, action] of bindings)
        {
            this.shortcuts.bind(combination, action);
        }

        this.shortcuts.attach(window);
    }

    private bindEditor(): void
    {
        this.editor.onInput(() =>
        {
            this.document.update(this.editor.value);
            this.history.record(this.editorState());
            this.refreshChrome();
            this.scheduleRender(MarklyApp.renderDelayMs);
        });

        this.editor.onScroll(() =>
        {
            if (this.settings?.syncScroll === true && this.settings.viewMode === "split")
            {
                this.preview.setScrollRatio(this.editor.scrollRatio);
            }
        });

        this.editor.onFocus(() =>
        {
            this.syncFromPreview();
            this.lastSurface = "editor";
        });
    }

    private bindPreview(): void
    {
        this.preview.onLinkClick((href) => void this.followLink(href));
        this.preview.onSourceRequest((source) => void this.revealSource(source));

        this.preview.onFocus(() =>
        {
            this.lastSurface = "preview";
        });

        this.preview.onEdit(() =>
        {
            this.previewChanged = true;

            window.clearTimeout(this.previewSyncTimer);

            this.previewSyncTimer = window.setTimeout(() => this.syncFromPreview(), MarklyApp.previewSyncDelayMs);
        });
    }

    /** Converts pending preview edits into Markdown and updates the document and the source editor. */
    private syncFromPreview(): void
    {
        window.clearTimeout(this.previewSyncTimer);

        if (!this.previewChanged)
        {
            return;
        }

        this.previewChanged = false;

        const markdown = this.preview.toMarkdown();

        this.document.update(markdown);
        this.editor.replaceValue(markdown);
        this.history.record(this.editorState());
        this.refreshChrome();
    }

    private async bindWindowEvents(): Promise<void>
    {
        await getCurrentWindow().onCloseRequested(async (event) =>
        {
            if (!(await this.confirmDiscard()))
            {
                event.preventDefault();
            }
        });

        await getCurrentWebview().onDragDropEvent((event) =>
        {
            if (event.payload.type !== "drop")
            {
                return;
            }

            const paths = event.payload.paths;
            const path = paths.find((candidate) => PathUtils.isMarkdown(candidate)) ?? paths[0];

            if (path !== undefined)
            {
                void this.openFile(path);
            }
        });
    }

    private runAction(name: string): void
    {
        const action = name.startsWith("snippet:")
            ? () => this.insertSnippet(name.slice("snippet:".length))
            : this.actions.get(name);

        if (action === undefined)
        {
            console.warn(`Unknown action '${name}'`);

            return;
        }

        Promise.resolve(action()).catch((error: unknown) => void this.showError(error));
    }

    private applySettings(settings: AppSettings): void
    {
        const root = document.documentElement.style;

        const languageChanged = I18n.setLanguage(settings.language);
        const firstApply = this.settings === null;

        this.settings = settings;
        this.themeManager.setMode(settings.theme);
        this.registry.setDisabled(settings.disabledPlugins);

        root.setProperty("--preview-font", FontCatalog.toCss(settings.fontFamily, false));
        root.setProperty("--editor-font", FontCatalog.toCss(settings.editorFontFamily, true));
        root.setProperty("--font-size", `${settings.fontSize}px`);

        this.content.dataset.mode = settings.viewMode;
        this.preview.setSettings(settings);
        this.history.setLimit(settings.undoLimit);
        this.preview.setEditable(settings.previewEditing && settings.viewMode !== "edit");
        this.editor.setWordWrap(settings.wordWrap);
        this.sidebar.setVisible(settings.sidebarVisible);
        this.startView.setShowRecent(settings.showRecent);
        this.toolbar.update(settings);
        this.toolbar.renderSnippets(this.registry.snippets());

        if (languageChanged || firstApply)
        {
            I18n.apply(document.body);
            this.refreshChrome();
        }

        void this.sidebar.setShowAllFiles(settings.showAllFiles);

        this.scheduleRender(0);
    }

    private async updateSettings(change: Partial<AppSettings>): Promise<void>
    {
        const updated = { ...this.current, ...change };

        this.applySettings(updated);

        await BackendApi.saveSettings(updated);
    }

    private async cycleTheme(): Promise<void>
    {
        const index = MarklyApp.themeModes.indexOf(this.current.theme);
        const theme = MarklyApp.themeModes[(index + 1) % MarklyApp.themeModes.length];

        await this.updateSettings({ theme });
    }

    private async changeFontSize(delta: number): Promise<void>
    {
        const size = Math.min(MarklyApp.maxFontSize, Math.max(MarklyApp.minFontSize, this.current.fontSize + delta));

        await this.updateSettings({ fontSize: size });
    }

    private async setViewMode(mode: ViewMode): Promise<void>
    {
        await this.updateSettings({ viewMode: mode });

        if (mode !== "preview")
        {
            this.editor.focus();
        }
    }

    private async cycleViewMode(): Promise<void>
    {
        const index = MarklyApp.viewModes.indexOf(this.current.viewMode);

        await this.setViewMode(MarklyApp.viewModes[(index + 1) % MarklyApp.viewModes.length]);
    }

    /**
     * Applies a formatting command to the surface the user is working in: the editable preview
     * or the source editor (switching from preview-only mode to split view when needed).
     */
    private async format(editorEdit: () => void, previewEdit: () => unknown): Promise<void>
    {
        this.startView.hide();

        if (this.isPreviewEditTarget())
        {
            await previewEdit();

            return;
        }

        if (this.current.viewMode === "preview")
        {
            await this.setViewMode("split");
        }

        editorEdit();
    }

    private isPreviewEditTarget(): boolean
    {
        const settings = this.current;

        if (!settings.previewEditing || settings.viewMode === "edit")
        {
            return false;
        }

        return settings.viewMode === "preview" || this.lastSurface === "preview";
    }

    private async insertSnippet(id: string): Promise<void>
    {
        const snippet = this.registry.findSnippet(id);

        if (snippet !== undefined)
        {
            await this.format(
                () => this.editor.insertBlock(snippet.text),
                () => this.insertIntoPreview(snippet.text));
        }
    }

    private async insertIntoPreview(markdown: string): Promise<void>
    {
        await this.preview.insertMarkdown(markdown, (html) => this.formatter.insertHtml(html));
    }

    private async insertLinkIntoPreview(): Promise<void>
    {
        const selection = this.formatter.saveSelection();
        const url = await this.linkDialog.ask("https://");

        this.formatter.restoreSelection(selection);

        if (url !== null)
        {
            this.formatter.link(url);
        }
    }

    private async insertImageIntoPreview(): Promise<void>
    {
        const selection = this.formatter.saveSelection();
        const selected = await open({
            multiple: false,
            directory: false,
            filters: MarklyApp.imageFilters(),
            defaultPath: this.document.directory ?? undefined
        });

        this.formatter.restoreSelection(selection);

        if (typeof selected !== "string")
        {
            return;
        }

        const reference = PathUtils.toReference(this.document.directory, selected);
        const alt = PathUtils.basename(selected).replace(/\.[^.]+$/, "");

        await this.insertIntoPreview(`![${alt}](${reference})`);
    }

    /** Shows the source of a plugin block (e.g. a Mermaid diagram) in the source editor. */
    private async revealSource(source: string): Promise<void>
    {
        if (this.current.viewMode === "preview")
        {
            await this.setViewMode("split");
        }

        this.syncFromPreview();
        this.editor.reveal(source.replace(/\n+$/, ""));
    }

    private async newDocument(): Promise<void>
    {
        if (!(await this.confirmDiscard()))
        {
            return;
        }

        this.document.createNew();
        this.showDocument();
        this.startView.hide();

        if (this.current.viewMode === "preview")
        {
            await this.setViewMode("split");
        }

        this.editor.focus();
    }

    private async openWithDialog(): Promise<void>
    {
        const selected = await open({
            multiple: false,
            directory: false,
            filters: MarklyApp.fileFilters(),
            defaultPath: this.document.directory ?? this.sidebar.root ?? undefined
        });

        if (typeof selected === "string")
        {
            await this.openFile(selected);
        }
    }

    private async openFile(path: string): Promise<void>
    {
        if (PathUtils.isSameFile(path, this.document.path))
        {
            this.startView.hide();

            return;
        }

        if (!(await this.confirmDiscard()))
        {
            return;
        }

        try
        {
            const content = await BackendApi.readTextFile(path);

            this.document.load(path, content);
        }
        catch (error)
        {
            await this.showError(error);

            return;
        }

        this.showDocument();
        this.startView.hide();

        await this.sidebar.setActiveFile(path);
        await this.updateLibrary(BackendApi.addRecent(path, false));
    }

    private async openFolder(): Promise<void>
    {
        const selected = await open({
            directory: true,
            multiple: false,
            defaultPath: this.sidebar.root ?? undefined
        });

        if (typeof selected === "string")
        {
            await this.openFolderPath(selected);
        }
    }

    /** Shows the folder's files in the sidebar and remembers it in the recent list. */
    private async openFolderPath(path: string): Promise<void>
    {
        await this.sidebar.setRoot(path);

        if (!this.current.sidebarVisible)
        {
            await this.updateSettings({ sidebarVisible: true });
        }

        await this.updateLibrary(BackendApi.addRecent(path, true));
    }

    private async openLibraryItem(item: LibraryItem): Promise<void>
    {
        if (!item.exists)
        {
            await message(I18n.t("dialog.notFound", { path: item.path }), { title: "Markly", kind: "warning" });

            return;
        }

        if (item.isDirectory)
        {
            await this.openFolderPath(item.path);

            return;
        }

        await this.openFile(item.path);
    }

    private toggleStartView(): void
    {
        if (this.startView.isVisible)
        {
            this.startView.hide();

            return;
        }

        this.syncFromPreview();
        this.startView.show();

        void this.updateLibrary(BackendApi.getLibrary());
    }

    private async toggleFavorite(path: string, isDirectory: boolean): Promise<void>
    {
        await this.updateLibrary(BackendApi.toggleFavorite(path, isDirectory));
    }

    private async toggleCurrentFavorite(): Promise<void>
    {
        const path = this.document.path;

        if (path !== null)
        {
            await this.toggleFavorite(path, false);
        }
    }

    private async toggleRootFavorite(): Promise<void>
    {
        const root = this.sidebar.root;

        if (root !== null)
        {
            await this.toggleFavorite(root, true);
        }
    }

    private async updateLibrary(request: Promise<Library>): Promise<void>
    {
        this.library = await request;

        this.startView.setLibrary(this.library);
        this.sidebar.setFavorites(this.library.favorites.map((item) => item.path));
        this.updateFavoriteButton();
    }

    private updateFavoriteButton(): void
    {
        const path = this.document.path;
        const favorite = path !== null && this.library.favorites.some((item) => PathUtils.isSameFile(item.path, path));

        this.toolbar.setFavorite(favorite, path !== null);
    }

    private async saveDocument(): Promise<boolean>
    {
        this.syncFromPreview();

        const path = this.document.path;

        if (path === null)
        {
            return this.saveDocumentAs();
        }

        await BackendApi.writeTextFile(path, this.document.content);

        this.document.markSaved(path);
        this.refreshChrome();

        return true;
    }

    private async saveDocumentAs(): Promise<boolean>
    {
        this.syncFromPreview();

        const directory = this.document.directory ?? this.sidebar.root;
        const defaultPath = directory === null ? this.document.fileName : PathUtils.join(directory, this.document.fileName);
        const selected = await save({ defaultPath, filters: MarklyApp.fileFilters() });

        if (selected === null)
        {
            return false;
        }

        const path = PathUtils.extension(selected) === "" ? `${selected}.md` : selected;

        await BackendApi.writeTextFile(path, this.document.content);

        this.document.markSaved(path);
        this.refreshChrome();

        await this.sidebar.setActiveFile(path);
        await this.sidebar.refresh();
        await this.updateLibrary(BackendApi.addRecent(path, false));

        return true;
    }

    /**
     * Exports the rendered document to PDF: the preview is rendered in the light theme,
     * the print layout hides everything else, and WebView2 writes the PDF file.
     */
    private async exportPdf(): Promise<void>
    {
        this.syncFromPreview();

        const directory = this.document.directory ?? this.sidebar.root;
        const name = `${this.document.fileName.replace(/\.[^.]+$/, "")}.pdf`;
        const selected = await save({
            defaultPath: directory === null ? name : PathUtils.join(directory, name),
            filters: MarklyApp.pdfFilters()
        });

        if (selected === null)
        {
            return;
        }

        const path = PathUtils.extension(selected) === "pdf" ? selected : `${selected}.pdf`;

        this.statusBar.showMessage(I18n.t("status.exporting"));
        this.themeManager.setMode("light");
        window.clearTimeout(this.renderTimer);

        try
        {
            await this.preview.render(this.document.content, this.document.directory, "light");
            await this.preview.waitForImages(MarklyApp.pdfImageTimeoutMs);
            await BackendApi.exportPdf(path);

            this.statusBar.showMessage(I18n.t("status.exported", { path }));
        }
        finally
        {
            this.themeManager.setMode(this.current.theme);
            this.scheduleRender(0);
        }
    }

    private async createFileInFolder(): Promise<void>
    {
        const directory = this.sidebar.root ?? this.document.directory;
        const defaultPath = directory === null ? "untitled.md" : PathUtils.join(directory, "untitled.md");
        const selected = await save({ defaultPath, filters: MarklyApp.fileFilters() });

        if (selected === null)
        {
            return;
        }

        const path = PathUtils.extension(selected) === "" ? `${selected}.md` : selected;
        const title = PathUtils.basename(path).replace(/\.[^.]+$/, "");

        await BackendApi.writeTextFile(path, `# ${title}\n\n`);
        await this.openFile(path);
        await this.sidebar.refresh();

        if (this.current.viewMode === "preview")
        {
            await this.setViewMode("split");
        }
    }

    private async followLink(href: string): Promise<void>
    {
        if (PathUtils.isExternalUrl(href))
        {
            await openUrl(href);

            return;
        }

        const directory = this.document.directory;

        if (directory === null)
        {
            return;
        }

        const [reference, fragment] = PathUtils.splitFragment(href);
        const path = PathUtils.resolve(directory, reference);

        if (!PathUtils.isMarkdown(path))
        {
            await openPath(path);

            return;
        }

        await this.openFile(path);

        if (fragment !== "")
        {
            window.setTimeout(() => this.preview.scrollToFragment(fragment), MarklyApp.renderDelayMs);
        }
    }

    private async confirmDiscard(): Promise<boolean>
    {
        this.syncFromPreview();

        if (!this.document.isDirty)
        {
            return true;
        }

        return ask(I18n.t("dialog.unsavedChanges", { name: this.document.fileName }), {
            title: "Markly",
            kind: "warning",
            okLabel: I18n.t("dialog.discard"),
            cancelLabel: I18n.t("dialog.cancel")
        });
    }

    private async showError(error: unknown): Promise<void>
    {
        const text = error instanceof Error ? error.message : String(error);

        console.error(error);

        await message(text, { title: "Markly", kind: "error" });
    }

    private undo(): void
    {
        // Pending preview edits become the newest step first, so they can be undone too.
        this.syncFromPreview();
        this.restore(this.history.undo());
    }

    private redo(): void
    {
        this.syncFromPreview();
        this.restore(this.history.redo());
    }

    private restore(state: UndoState | null): void
    {
        if (state === null)
        {
            return;
        }

        this.document.update(state.content);
        this.editor.replaceValue(state.content);
        this.editor.select(state.selectionStart, state.selectionEnd);
        this.refreshChrome();
        this.scheduleRender(0);
    }

    private editorState(): UndoState
    {
        return {
            content: this.editor.value,
            selectionStart: this.editor.selectionStart,
            selectionEnd: this.editor.selectionEnd
        };
    }

    private showDocument(): void
    {
        this.editor.setValue(this.document.content);
        this.history.reset(this.editorState());
        this.refreshChrome();
        this.scheduleRender(0);

        MarklyApp.element("preview-pane").scrollTop = 0;
    }

    private refreshChrome(): void
    {
        const title = `${this.document.isDirty ? "● " : ""}${this.document.fileName} - Markly`;

        this.statusBar.update(this.document.path, this.document.content, this.document.isDirty);
        this.toolbar.setHistory(this.history.canUndo, this.history.canRedo);
        this.updateFavoriteButton();

        if (title !== this.lastTitle)
        {
            this.lastTitle = title;

            void getCurrentWindow().setTitle(title);
        }
    }

    private scheduleRender(delay: number): void
    {
        window.clearTimeout(this.renderTimer);

        this.renderTimer = window.setTimeout(() =>
        {
            // Never lose edits made in the preview: convert them before the preview is rebuilt.
            this.syncFromPreview();

            if (this.settings?.viewMode === "edit")
            {
                return;
            }

            void this.preview.render(this.document.content, this.document.directory, this.themeManager.resolved);
        }, delay);
    }
}
