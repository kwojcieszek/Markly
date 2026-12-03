import type { LanguageSetting } from "./LanguageSetting";
import type { Locale } from "./Locale";
import type { TranslationKey } from "./TranslationKey";
import type { Translations } from "./Translations";
import { de } from "./locales/de";
import { en } from "./locales/en";
import { es } from "./locales/es";
import { fr } from "./locales/fr";
import { it } from "./locales/it";
import { pl } from "./locales/pl";

/**
 * User interface translations.
 *
 * Static HTML is translated through attributes: data-i18n (text), data-i18n-title (tooltip)
 * and data-i18n-placeholder; apply() refreshes them after the language changes.
 * Code uses t() for texts it builds itself.
 */
export class I18n
{
    private static readonly fallback: Locale = "en";
    private static readonly dictionaries: Readonly<Record<Locale, Translations>> = { en, pl, de, es, fr, it };
    private static readonly nativeNames: Readonly<Record<Locale, string>> =
    {
        en: "English",
        pl: "Polski",
        de: "Deutsch",
        es: "Español",
        fr: "Français",
        it: "Italiano"
    };

    private static current: Locale = I18n.systemLocale();

    public static get locale(): Locale
    {
        return I18n.current;
    }

    public static get locales(): readonly Locale[]
    {
        return Object.keys(I18n.dictionaries) as Locale[];
    }

    /** Selects the language; "system" uses the language of the operating system. Returns true when it changed. */
    public static setLanguage(setting: LanguageSetting): boolean
    {
        const locale = setting === "system" || !(setting in I18n.dictionaries) ? I18n.systemLocale() : setting;
        const changed = locale !== I18n.current;

        I18n.current = locale;
        document.documentElement.lang = locale;

        return changed;
    }

    /** Translated text; {name} placeholders are replaced by the given values. */
    public static t(key: TranslationKey, values?: Readonly<Record<string, string | number>>): string
    {
        const text = I18n.dictionaries[I18n.current][key] ?? I18n.dictionaries[I18n.fallback][key] ?? key;

        if (values === undefined)
        {
            return text;
        }

        return text.replace(/\{(\w+)\}/g, (match, name: string) => name in values ? String(values[name]) : match);
    }

    /** Translation of a key built at run time (e.g. from a plugin id), or the fallback text when there is none. */
    public static tryT(key: string, fallbackText: string): string
    {
        return key in I18n.dictionaries[I18n.fallback] ? I18n.t(key as TranslationKey) : fallbackText;
    }

    public static nativeName(locale: Locale): string
    {
        return I18n.nativeNames[locale];
    }

    /** Translates all elements marked with data-i18n attributes inside the root. */
    public static apply(root: ParentNode): void
    {
        for (const element of Array.from(root.querySelectorAll<HTMLElement>("[data-i18n]")))
        {
            element.textContent = I18n.t(element.dataset.i18n as TranslationKey);
        }

        for (const element of Array.from(root.querySelectorAll<HTMLElement>("[data-i18n-title]")))
        {
            element.title = I18n.t(element.dataset.i18nTitle as TranslationKey);
        }

        for (const element of Array.from(root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-i18n-placeholder]")))
        {
            element.placeholder = I18n.t(element.dataset.i18nPlaceholder as TranslationKey);
        }
    }

    /** The first preferred language of the system that has a translation, otherwise English. */
    private static systemLocale(): Locale
    {
        const preferred = navigator.languages.length > 0 ? navigator.languages : [navigator.language];

        for (const language of preferred)
        {
            const code = language.toLowerCase().split("-")[0];

            if (code in I18n.dictionaries)
            {
                return code as Locale;
            }
        }

        return I18n.fallback;
    }
}
