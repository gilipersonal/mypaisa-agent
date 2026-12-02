/** What a page that shows records' figures among others (Home, MA-201) hands its cards to correct one in place: the
 * page holds which figure is open (by its place on the page, since one record can show twice), the write and its
 * answer, and the card draws the one editor in the figure's row. */
import type { RecordEdit } from '#lib/wealth/records.ts';

export interface RecordCorrecting {
	/** Whether the figure at this place on the page is open. */
	editing(place: string): boolean;
	open(place: string): void;
	save(place: string, edit: RecordEdit, value: string): void;
	cancel(): void;
	/** The place whose figure was saved last on this page, whose row keeps the saved line. */
	readonly saved: string | undefined;
	/** Why the write service refused the last Save, if it did. */
	readonly error: string | undefined;
	readonly busy: boolean;
}

/** The key the queue knows a record's figure by, the same on every page. */
export const recordKey = (edit: Pick<RecordEdit, 'recordId' | 'field'>): string =>
	`record:${edit.recordId}:${edit.field}`;
