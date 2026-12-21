/** What a page that shows records' figures among others (Home, MA-201) hands its cards to correct one in place: the
 * page holds which figure is open (by its place on the page, since one record can show twice), the write and its
 * answer, and the card draws the one editor in the figure's row. */
import type { KeptLine } from '#lib/wealth/edit.ts';
import type { RecordCorrection, RecordEdit } from '#lib/wealth/records.ts';

export interface RecordCorrecting {
	/** Whether the figure at this place on the page is open. */
	editing(place: string): boolean;
	open(place: string): void;
	save(place: string, edit: RecordEdit, value: string): void;
	cancel(): void;
	/** The place whose figure was saved last on this page, whose row keeps the saved line. */
	readonly saved: string | undefined;
	/** That row's line, written from the api's answer (MA-459); absent when the page's own document carries it. */
	readonly line: KeptLine | undefined;
	/** Why the write service refused the last Save, if it did. */
	readonly error: string | undefined;
	readonly busy: boolean;
}

/** The key the queue knows a record's figure by, the same on every page. */
export const recordKey = (edit: Pick<RecordEdit, 'recordId' | 'field'>): string =>
	`record:${edit.recordId}:${edit.field}`;

/** A record's name, from its value's label: "Value of Home, Reading" is "Home, Reading". */
export const recordName = (edit: Pick<RecordEdit, 'label'>): string => edit.label.replace(/^Value of /, '');

/** One id per Save (MA-459, investments-design §9.3). Pressing Save again on the same change, because no answer came,
 * sends the same id, so the api writes it once. A page holds one, and calls `done` when the editor opens or closes or
 * the change is taken: the same change made again later is a new Save, and must be written. */
export class SaveId {
	#last: { of: string; id: string } | undefined;

	constructor(private readonly newId: () => string = () => crypto.randomUUID()) {}

	for(c: Pick<RecordCorrection, 'recordId' | 'field' | 'value' | 'seen'>): string {
		const of = JSON.stringify([c.recordId, c.field, c.value, c.seen]);
		if (this.#last?.of !== of) this.#last = { of, id: this.newId() };
		return this.#last.id;
	}

	done(): void {
		this.#last = undefined;
	}
}
