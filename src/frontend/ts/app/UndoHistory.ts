import type { UndoState } from "./UndoState";

/**
 * Undo / redo history of the document, shared by the Markdown editor and the preview.
 *
 * It keeps whole document states. Changes recorded shortly one after another (typing)
 * are merged into one step, so a single undo does not remove just one character.
 * The number of steps is limited by the "undo history" setting.
 */
export class UndoHistory
{
    private static readonly mergeWindowMs = 1000;
    private static readonly minLimit = 1;
    private static readonly maxLimit = 1000;

    private states: UndoState[] = [];
    private index = -1;
    private limit: number;
    private lastRecordTime = 0;
    private mergeAllowed = false;

    public get canUndo(): boolean
    {
        return this.index > 0;
    }

    public get canRedo(): boolean
    {
        return this.index < this.states.length - 1;
    }

    constructor(limit: number)
    {
        this.limit = UndoHistory.clampLimit(limit);
    }

    public setLimit(limit: number): void
    {
        this.limit = UndoHistory.clampLimit(limit);

        this.trim();
    }

    /** Starts a new history with the given state (a document was opened or created). */
    public reset(state: UndoState): void
    {
        this.states = [state];
        this.index = 0;
        this.mergeAllowed = false;
    }

    /** Records the state after a change. */
    public record(state: UndoState): void
    {
        const current = this.states[this.index];

        if (current !== undefined && current.content === state.content)
        {
            return;
        }

        const now = Date.now();
        const merge = this.mergeAllowed && this.index > 0 && now - this.lastRecordTime < UndoHistory.mergeWindowMs;

        this.states.length = this.index + 1;

        if (merge)
        {
            this.states[this.index] = state;
        }
        else
        {
            this.states.push(state);
            this.index++;
        }

        this.lastRecordTime = now;
        this.mergeAllowed = true;

        this.trim();
    }

    public undo(): UndoState | null
    {
        if (!this.canUndo)
        {
            return null;
        }

        this.index--;
        this.mergeAllowed = false;

        return this.states[this.index];
    }

    public redo(): UndoState | null
    {
        if (!this.canRedo)
        {
            return null;
        }

        this.index++;
        this.mergeAllowed = false;

        return this.states[this.index];
    }

    private static clampLimit(limit: number): number
    {
        if (!Number.isFinite(limit))
        {
            return UndoHistory.minLimit;
        }

        return Math.min(UndoHistory.maxLimit, Math.max(UndoHistory.minLimit, Math.round(limit)));
    }

    /** Keeps at most "limit" undo steps (limit + 1 states). */
    private trim(): void
    {
        const excess = this.states.length - (this.limit + 1);

        if (excess <= 0)
        {
            return;
        }

        const removable = Math.min(excess, this.index);

        this.states.splice(0, removable);
        this.index -= removable;
    }
}
