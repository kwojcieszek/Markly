import type { TranslationKey } from "./TranslationKey";

/** A complete dictionary of one language. */
export type Translations = Readonly<Record<TranslationKey, string>>;
