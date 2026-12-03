import type { LibraryItem } from "./LibraryItem";

export interface Library
{
    favorites: LibraryItem[];
    recent: LibraryItem[];
}
