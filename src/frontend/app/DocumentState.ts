import { PathUtils } from "../core/PathUtils";

/**
 * The document being edited: its path, the last saved content and the current content.
 */
export class DocumentState
{
    private static readonly untitledName = "Untitled.md";

    private filePath: string | null = null;
    private savedContent = "";
    private currentContent = "";

    public get path(): string | null
    {
        return this.filePath;
    }

    public get content(): string
    {
        return this.currentContent;
    }

    public get isDirty(): boolean
    {
        return this.currentContent !== this.savedContent;
    }

    public get fileName(): string
    {
        return this.filePath === null ? DocumentState.untitledName : PathUtils.basename(this.filePath);
    }

    public get directory(): string | null
    {
        return this.filePath === null ? null : PathUtils.dirname(this.filePath);
    }

    public load(path: string, content: string): void
    {
        this.filePath = path;
        this.savedContent = content;
        this.currentContent = content;
    }

    public createNew(): void
    {
        this.filePath = null;
        this.savedContent = "";
        this.currentContent = "";
    }

    public update(content: string): void
    {
        this.currentContent = content;
    }

    public markSaved(path: string): void
    {
        this.filePath = path;
        this.savedContent = this.currentContent;
    }
}
