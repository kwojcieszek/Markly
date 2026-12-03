import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { openPath, openUrl } from "@tauri-apps/plugin-opener";

import { BackendApi } from "../core/BackendApi";
import { FontCatalog } from "../core/FontCatalog";
import { MarkdownRenderer } from "../core/MarkdownRenderer";
import { PathUtils } from "../core/PathUtils";
import { ThemeManager } from "../core/ThemeManager";
import type { AppSettings } from "../models/AppSettings";
import type { ThemeMode } from "../models/ThemeMode";
import type { ViewMode } from "../models/ViewMode";
import { PluginCatalog } from "../plugins/PluginCatalog";
import type { PluginRegistry } from "../plugins/PluginRegistry";
import { EditorView } from "../ui/EditorView";
import { Icons } from "../ui/Icons";
import { PreviewView } from "../ui/PreviewView";
import { Sidebar } from "../ui/Sidebar";
import { StatusBar } from "../ui/StatusBar";
import { Toolbar } from "../ui/Toolbar";
import { DocumentState } from "./DocumentState";
import { KeyboardShortcuts } from "./KeyboardShortcuts";

type Action = () => unknown;

/**
 * Main window controller: wires the toolbar, sidebar, editor and preview together
 * and implements file and formatting commands.
 */
export class MarklyApp
{
    private static readonly renderDelayMs = 180;
    private static readonly minFontSize = 8;
    private static readonly maxFontSize = 48;
    private static readonly defaultFontSize = 15;
    private static readonly viewModes: readonly ViewMode[] = ["edit", "split", "preview"];
    private static readonly themeModes: readonly ThemeMode[] = ["auto", "light", "dark"];
    private static readonly fileFilters = [
        { name: "Markdown", extensions: ["md", "markdown", "mdown", "mkd", "mdx"] },
        { name: "All files", extensions: ["*"] }
    ];

    private readonly document = new DocumentState();
    private readonly themeManager = new ThemeManager();
    private readonly registry: PluginRegistry;
    private readonly editor: EditorView;
    private readonly preview: PreviewView;
    private readonly sidebar: Sidebar;
    private readonly toolbar: Toolbar;
    private readonly statusBar: StatusBar;
    private readonly shortcuts: KeyboardShortcuts;
    private readonly content: HTMLElement;
    private readonly actions: Map<string, Action>;
    private settings: AppSettings | null = null;
    private renderTimer: number | undefined;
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
        this.sidebar = new Sidebar(
            MarklyApp.element("sidebar"),
            (path) => void this.openFile(path),
            (action) => this.runAction(action));
        this.toolbar = new Toolbar(
            MarklyApp.element("toolbar"),
            (action) => this.runAction(action),
            (font) => void this.updateSettings({ fontFamily: font }));
        this.statusBar = new StatusBar(MarklyApp.element("statusbar"));
        this.shortcuts = new KeyboardShortcuts((action) => this.runAction(action));
        this.actions = this.createActions();
    }

    public async start(): Promise<void>
    {
        Icons.hydrate(document.body);

        this.bindShortcuts();
        this.bindEditor();
        this.preview.onLinkClick((href) => void this.followLink(href));
        this.themeManager.onChange(() => this.scheduleRender(0));

        const settings = await BackendApi.getSettings();

        this.applySettings(settings);

        await BackendApi.onSettingsChanged((changed) => this.applySettings(changed));
        await this.bindWindowEvents();

        const startupFile = await BackendApi.getStartupFile();

        if (startupFile !== null)
        {
            await this.openFile(startupFile);
        }
        else
        {
            this.showDocument();
        }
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
            ["open", () => this.openWithDialog()],
            ["save", () => this.saveDocument()],
            ["saveAs", () => this.saveDocumentAs()],
            ["newFile", () => this.createFileInFolder()],
            ["openFolder", () => this.openFolder()],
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
            ["bold", () => this.format(() => this.editor.wrapSelection("**", "**", "bold text"))],
            ["italic", () => this.format(() => this.editor.wrapSelection("*", "*", "italic text"))],
            ["strike", () => this.format(() => this.editor.wrapSelection("~~", "~~", "struck text"))],
            ["h1", () => this.format(() => this.editor.setHeading(1))],
            ["h2", () => this.format(() => this.editor.setHeading(2))],
            ["h3", () => this.format(() => this.editor.setHeading(3))],
            ["list", () => this.format(() => this.editor.toggleLinePrefix("- "))],
            ["orderedList", () => this.format(() => this.editor.toggleLinePrefix("1. "))],
            ["task", () => this.format(() => this.editor.toggleLinePrefix("- [ ] "))],
            ["quote", () => this.format(() => this.editor.toggleLinePrefix("> "))],
            ["code", () => this.format(() => this.editor.wrapSelection("`", "`", "code"))],
            ["codeBlock", () => this.format(() => this.editor.wrapSelection("```\n", "\n```", "code"))],
            ["link", () => this.format(() => this.editor.wrapSelection("[", "](https://)", "link text"))],
            ["image", () => this.format(() => this.editor.wrapSelection("![", "](image.png)", "alt text"))],
            ["table", () => this.format(() => this.editor.insertBlock("| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Cell | Cell | Cell |\n"))],
            ["rule", () => this.format(() => this.editor.insertBlock("---\n"))]
        ]);
    }

    private bindShortcuts(): void
    {
        const bindings: Array<[string, string]> = [
            ["ctrl+n", "new"],
            ["ctrl+o", "open"],
            ["ctrl+s", "save"],
            ["ctrl+shift+s", "saveAs"],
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

        this.settings = settings;
        this.themeManager.setMode(settings.theme);
        this.registry.setDisabled(settings.disabledPlugins);

        root.setProperty("--preview-font", FontCatalog.toCss(settings.fontFamily, false));
        root.setProperty("--editor-font", FontCatalog.toCss(settings.editorFontFamily, true));
        root.setProperty("--font-size", `${settings.fontSize}px`);

        this.content.dataset.mode = settings.viewMode;
        this.editor.setWordWrap(settings.wordWrap);
        this.sidebar.setVisible(settings.sidebarVisible);
        this.toolbar.update(settings);
        this.toolbar.renderSnippets(this.registry.snippets());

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

    private async format(edit: () => void): Promise<void>
    {
        if (this.current.viewMode === "preview")
        {
            await this.setViewMode("split");
        }

        edit();
    }

    private async insertSnippet(id: string): Promise<void>
    {
        const snippet = this.registry.findSnippet(id);

        if (snippet !== undefined)
        {
            await this.format(() => this.editor.insertBlock(snippet.text));
        }
    }

    private async newDocument(): Promise<void>
    {
        if (!(await this.confirmDiscard()))
        {
            return;
        }

        this.document.createNew();
        this.showDocument();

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
            filters: MarklyApp.fileFilters,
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

        await this.sidebar.setActiveFile(path);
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
            await this.sidebar.setRoot(selected);

            if (!this.current.sidebarVisible)
            {
                await this.updateSettings({ sidebarVisible: true });
            }
        }
    }

    private async saveDocument(): Promise<boolean>
    {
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
        const directory = this.document.directory ?? this.sidebar.root;
        const defaultPath = directory === null ? this.document.fileName : PathUtils.join(directory, this.document.fileName);
        const selected = await save({ defaultPath, filters: MarklyApp.fileFilters });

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

        return true;
    }

    private async createFileInFolder(): Promise<void>
    {
        const directory = this.sidebar.root ?? this.document.directory;
        const defaultPath = directory === null ? "untitled.md" : PathUtils.join(directory, "untitled.md");
        const selected = await save({ defaultPath, filters: MarklyApp.fileFilters });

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
        if (!this.document.isDirty)
        {
            return true;
        }

        return ask(`"${this.document.fileName}" has unsaved changes. Discard them?`, {
            title: "Markly",
            kind: "warning",
            okLabel: "Discard",
            cancelLabel: "Cancel"
        });
    }

    private async showError(error: unknown): Promise<void>
    {
        const text = error instanceof Error ? error.message : String(error);

        console.error(error);

        await message(text, { title: "Markly", kind: "error" });
    }

    private showDocument(): void
    {
        this.editor.setValue(this.document.content);
        this.refreshChrome();
        this.scheduleRender(0);

        MarklyApp.element("preview-pane").scrollTop = 0;
    }

    private refreshChrome(): void
    {
        const title = `${this.document.isDirty ? "● " : ""}${this.document.fileName} - Markly`;

        this.statusBar.update(this.document.path, this.document.content, this.document.isDirty);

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
            if (this.settings?.viewMode === "edit")
            {
                return;
            }

            void this.preview.render(this.document.content, this.document.directory, this.themeManager.resolved);
        }, delay);
    }
}
