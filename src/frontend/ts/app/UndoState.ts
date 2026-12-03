/** One state of the document kept by the undo history. */
export interface UndoState
{
    readonly content: string;
    readonly selectionStart: number;
    readonly selectionEnd: number;
}
