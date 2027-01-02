/** What stands in the frame of a debt's own page (`Debt.svelte`): the island it turns (`Stage.svelte`), and the words of the
 * way the record is drawn, a loan that repays, one that is level, open or cleared, or a card (MA-505). The frame keeps the
 * figures, the pencils, the events, the details and the files. */
import type { DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type StageOf from './Stage.svelte';
import type { Story, StoryAsk } from './story.ts';

export type DrawnSheet = RecordSheet & { drawn: DebtDrawn };

/** The file of a way; null for a record that is drawn another. */
export interface StoryModule {
	storyOf: (ask: StoryAsk) => Story | null;
}
export interface PictureModule extends StoryModule {
	Stage: typeof StageOf;
}
