/** MA-35: what a folded line says to a screen reader (board Web v4 · Chat basics, "an answer saving"): its answers,
 * then "Saving your answer…" while the last one saves, or "Change" once it is saved and a tap reopens it (none on a
 * line that cannot reopen, R2-f10). Each answer is "label: value" (R2-f56). The label is
 * the button's whole name, so the saving state is in it, not in a part the label would hide. */
import type { QuestionCard } from '#lib/cards/flow.ts';
import { SAVING } from '#lib/chat/setup.ts';

export function foldLabel(
	fold: NonNullable<QuestionCard['body']['fold']>,
	mask: (text: string) => string = (t) => t
): string {
	const rows = fold.rows.map((r) => `${r.label}: ${mask(r.value)}`).join(', ');
	if (fold.saving) return `${rows}. ${SAVING}`;
	return fold.fixed ? `${rows}.` : `${rows}. Change`;
}
