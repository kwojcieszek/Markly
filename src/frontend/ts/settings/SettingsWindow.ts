import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";

import { BackendApi } from "../core/BackendApi";
import { FontCatalog } from "../core/FontCatalog";
import { HtmlUtils } from "../core/HtmlUtils";
import { ThemeManager } from "../core/ThemeManager";
import { I18n } from "../i18n/I18n";
import type { LanguageSetting } from "../i18n/LanguageSetting";
import type { AppSettings } from "../models/AppSettings";
import type { ThemeMode } from "../models/ThemeMode";
import type { ViewMode } from "../models/ViewMode";
import type { WindowStartupMode } from "../models/WindowStartupMode";
import { PluginCatalog } from "../plugins/PluginCatalog";

/**
 * Settings window controller. Every change is saved immediately; the backend broadcasts
 * the new settings to all windows.
 */
export class SettingsWindow
{
    private readonly themeManager = new ThemeManager();
    private readonly form: HTMLFormElement;
    private readonly languageSelect: HTMLSelectElement;
    private readonly fontSelect: HTMLSelectElement;
    private readonly editorFontSelect: HTMLSelectElement;
    private readonly fontSizeInput: HTMLInputElement;
    private readonly undoLimitInput: HTMLInputElement;
    private readonly viewModeSelect: HTMLSelectElement;
    private readonly windowStartupModeSelect: HTMLSelectElement;
    private readonly wordWrapInput: HTMLInputElement;
    private readonly syncScrollInput: HTMLInputElement;
    private readonly previewEditingInput: HTMLInputElement;
    private readonly showAllFilesInput: HTMLInputElement;
    private readonly showRecentInput: HTMLInputElement;
    private readonly plantUmlServerInput: HTMLInputElement;
    private readonly pluginList: HTMLElement;
    private settings: AppSettings | null = null;

    constructor()
    {
        this.form = document.querySelector<HTMLFormElement>("#settings-form")!;
        this.languageSelect = this.field<HTMLSelectElement>("language");
        this.fontSelect = this.field<HTMLSelectElement>("fontFamily");
        this.editorFontSelect = this.field<HTMLSelectElement>("editorFontFamily");
        this.fontSizeInput = this.field<HTMLInputElement>("fontSize");
        this.undoLimitInput = this.field<HTMLInputElement>("undoLimit");
        this.viewModeSelect = this.field<HTMLSelectElement>("viewMode");
        this.windowStartupModeSelect = this.field<HTMLSelectElement>("windowStartupMode");
        this.wordWrapInput = this.field<HTMLInputElement>("wordWrap");
        this.syncScrollInput = this.field<HTMLInputElement>("syncScroll");
        this.previewEditingInput = this.field<HTMLInputElement>("previewEditing");
        this.showAllFilesInput = this.field<HTMLInputElement>("showAllFiles");
        this.showRecentInput = this.field<HTMLInputElement>("showRecent");
        this.plantUmlServerInput = this.field<HTMLInputElement>("plantUmlServer");
        this.pluginList = document.querySelector<HTMLElement>("#plugin-list")!;
    }

    public async start(): Promise<void>
    {
        const settings = await BackendApi.getSettings();

        this.populate(settings);

        await BackendApi.onSettingsChanged((changed) => this.populate(changed));

        this.form.addEventListener("change", () => void this.save());
        this.form.addEventListener("submit", (event) => event.preventDefault());

        document.querySelector("#reset")!.addEventListener("click", () => void BackendApi.resetSettings());
        document.querySelector("#close")!.addEventListener("click", () => void getCurrentWindow().close());

        window.addEventListener("keydown", (event) =>
        {
            if (event.key === "Escape")
            {
                void getCurrentWindow().close();
            }
        });

        document.querySelector("#version")!.textContent = `Markly ${await getVersion()}`;
    }

    private field<T extends HTMLElement>(name: string): T
    {
        return document.querySelector<T>(`[name="${name}"]`)!;
    }

    /** Translates the window; the plugin list and the language list contain translated texts too. */
    private translate(): void
    {
        I18n.apply(document.body);

        this.renderLanguages();
        this.renderPlugins();

        void getCurrentWindow().setTitle(I18n.t("settings.title"));
    }

    private renderLanguages(): void
    {
        const options = [{ value: "system", label: I18n.t("settings.systemLanguage") }]
            .concat(I18n.locales.map((locale) => ({ value: locale, label: I18n.nativeName(locale) })));

        this.languageSelect.replaceChildren(...options.map((option) => new Option(option.label, option.value)));
    }

    private renderPlugins(): void
    {
        const registry = PluginCatalog.createRegistry();

        this.pluginList.innerHTML = registry.all().map((plugin) => `
            <label class="plugin">
                <input type="checkbox" data-plugin="${HtmlUtils.escape(plugin.id)}">
                <span>
                    <span class="plugin-name">${HtmlUtils.escape(plugin.name)}</span>
                    <span class="plugin-description">${HtmlUtils.escape(I18n.tryT(`plugin.${plugin.id}.description`, plugin.description))}</span>
                </span>
            </label>`).join("");
    }

    private populate(settings: AppSettings): void
    {
        const languageChanged = I18n.setLanguage(settings.language);

        if (languageChanged || this.settings === null)
        {
            this.translate();
        }

        this.settings = settings;
        this.themeManager.setMode(settings.theme);
        this.languageSelect.value = settings.language;

        const theme = this.form.querySelector<HTMLInputElement>(`[name="theme"][value="${settings.theme}"]`);

        if (theme !== null)
        {
            theme.checked = true;
        }

        FontCatalog.fillSelect(this.fontSelect, FontCatalog.textFonts, settings.fontFamily);
        FontCatalog.fillSelect(this.editorFontSelect, FontCatalog.monospaceFonts, settings.editorFontFamily);

        this.fontSizeInput.value = String(settings.fontSize);
        this.undoLimitInput.value = String(settings.undoLimit);
        this.viewModeSelect.value = settings.viewMode;
        this.windowStartupModeSelect.value = settings.windowStartupMode;
        this.wordWrapInput.checked = settings.wordWrap;
        this.syncScrollInput.checked = settings.syncScroll;
        this.previewEditingInput.checked = settings.previewEditing;
        this.showAllFilesInput.checked = settings.showAllFiles;
        this.showRecentInput.checked = settings.showRecent;
        this.plantUmlServerInput.value = settings.plantUmlServer;

        for (const checkbox of Array.from(this.pluginList.querySelectorAll<HTMLInputElement>("[data-plugin]")))
        {
            checkbox.checked = !settings.disabledPlugins.includes(checkbox.dataset.plugin ?? "");
        }
    }

    private collect(): AppSettings
    {
        const theme = this.form.querySelector<HTMLInputElement>(`[name="theme"]:checked`)?.value as ThemeMode | undefined;
        const fontSize = Number.parseInt(this.fontSizeInput.value, 10);
        const undoLimit = Number.parseInt(this.undoLimitInput.value, 10);
        const disabledPlugins = Array.from(this.pluginList.querySelectorAll<HTMLInputElement>("[data-plugin]"))
            .filter((checkbox) => !checkbox.checked)
            .map((checkbox) => checkbox.dataset.plugin ?? "");

        return {
            ...this.settings!,
            theme: theme ?? "auto",
            language: this.languageSelect.value as LanguageSetting,
            fontFamily: this.fontSelect.value,
            editorFontFamily: this.editorFontSelect.value,
            fontSize: Number.isNaN(fontSize) ? this.settings!.fontSize : fontSize,
            undoLimit: Number.isNaN(undoLimit) ? this.settings!.undoLimit : undoLimit,
            viewMode: this.viewModeSelect.value as ViewMode,
            windowStartupMode: this.windowStartupModeSelect.value as WindowStartupMode,
            wordWrap: this.wordWrapInput.checked,
            syncScroll: this.syncScrollInput.checked,
            previewEditing: this.previewEditingInput.checked,
            showAllFiles: this.showAllFilesInput.checked,
            showRecent: this.showRecentInput.checked,
            plantUmlServer: this.plantUmlServerInput.value.trim(),
            disabledPlugins
        };
    }

    private async save(): Promise<void>
    {
        if (this.settings === null)
        {
            return;
        }

        const saved = await BackendApi.saveSettings(this.collect());

        this.populate(saved);
    }
}
