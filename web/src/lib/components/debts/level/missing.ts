/** What an open loan's record does not say, and what each would bring to the picture (MA-496). The words are ours, not
 * the api's. */
import type { RecordSheet } from '#lib/wealth/records.ts';
import type { DrawnSheet } from '../loan/picture.ts';

export interface Unknown {
	id: 'ends' | 'payment';
	label: string;
	say: string;
}

/** Only an admin has Update, so nobody else is sent to it. */
export function missingOf(sheet: Pick<RecordSheet, 'sections' | 'admin'>): Unknown[] {
	const stats = sheet.sections.flatMap((s) => (s.kind === 'stats' ? s.stats : []));
	const has = (id: string) => stats.some((s) => s.id === id);
	const out: Unknown[] = [];
	if (!has('ends'))
		out.push({ id: 'ends', label: 'Ends', say: 'The line gets its end from a payment or a planned payoff' });
	const say = sheet.admin ? 'Add it with Update' : 'An admin can add it';
	if (!has('payment')) out.push({ id: 'payment', label: 'Next payment', say });
	return out;
}

/** The field an admin adds the end date by, where the page has a pencil for it and no date is on record. The api's own
 * "Not on record" among the figures is no date. */
export function endField({ sections, drawn }: Pick<DrawnSheet, 'sections' | 'drawn'>): string | undefined {
	if (drawn.end.recorded !== undefined) return undefined;
	const edits = sections.flatMap((s) => {
		if (s.kind === 'stats') return s.stats.map((r) => r.edit);
		return s.kind === 'details' ? s.rows.map((r) => r.edit) : [];
	});
	return edits.find((e) => e?.field === 'ends')?.field;
}
