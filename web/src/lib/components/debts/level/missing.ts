/** What an open loan's record does not say, and what each would bring to the picture (MA-496). The words are ours, not
 * the api's. */
import type { RecordSheet } from '#lib/wealth/records.ts';

export interface Unknown {
	id: 'ends' | 'payment';
	label: string;
	say: string;
	/** The field an admin adds it by, where the page has a pencil for it. */
	field?: string;
}

export function missingOf(sheet: Pick<RecordSheet, 'sections'>): Unknown[] {
	const stats = sheet.sections.flatMap((s) => (s.kind === 'stats' ? s.stats : []));
	const details = sheet.sections.flatMap((s) => (s.kind === 'details' ? s.rows : []));
	const has = (id: string) => stats.some((s) => s.id === id);
	const field = [...stats, ...details].find((r) => r.edit?.field === 'ends')?.edit?.field;
	const out: Unknown[] = [];
	if (!has('ends'))
		out.push({ id: 'ends', label: 'Ends', say: 'The line gets its end once there is one', ...(field && { field }) });
	if (!has('payment')) out.push({ id: 'payment', label: 'Next payment', say: 'Add it with Update' });
	return out;
}
