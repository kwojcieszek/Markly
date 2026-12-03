import type { LibraryItem } from "../../models/LibraryItem";

/**
 * Callbacks of the start screen.
 */
export interface StartViewHandler
{
    openItem(item: LibraryItem): void;
    toggleFavorite(item: LibraryItem): void;
    removeRecent(item: LibraryItem): void;
    clearRecent(): void;
    runAction(action: string): void;
}
