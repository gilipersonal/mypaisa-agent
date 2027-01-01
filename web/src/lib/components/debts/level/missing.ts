/** What fills an empty place in the ground of a loan nobody has measured (MA-505): the field an admin adds it by, where the
 * page has a pencil for it. Without one it is said in the chat. */
import type { DrawnSheet } from '../loan/picture.ts';
import type { Gap } from '../hold/places.ts';

export function fieldOf({ sections }: Pick<DrawnSheet, 'sections'>, gap: Gap): string | undefined {
	const edits = sections.flatMap((s) => {
		if (s.kind === 'stats') return s.stats.map((r) => r.edit);
		return s.kind === 'details' ? s.rows.map((r) => r.edit) : [];
	});
	return edits.find((e) => e?.field === gap)?.field;
}
