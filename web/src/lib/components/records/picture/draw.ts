/** What a drawing is given by the page round it (MA-489). A drawing draws `draw` and nothing else: it works out no figure,
 * and what it says of itself is the api's. No Intl. */
import type { Drawing } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { PicState } from './pic.svelte.ts';

export interface DrawProps<D extends Drawing> {
	draw: D;
	/** The whole record, for a drawing that shows one of its sections (an account's curve, a pension's graph). */
	sheet: RecordSheet;
	/** What is lit, and what a What if tries. */
	pic: PicState;
	/** Amounts are hidden: nothing drawn may give one away, by a length, a share, a count or a height. Days may stay. */
	masked: boolean;
}
