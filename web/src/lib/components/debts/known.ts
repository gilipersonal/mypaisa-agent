/** What a debt's record says of itself, asked once (MA-505): whether it is over and how, whether its rate and its payment are
 * on record, and what became of a card's last statement. The words, the labels, the ruler, the island and what a screen
 * reader is told all go by this, so no two of them can say different things. A fact is read from the record as the api sent
 * it, never from its hidden form, where every length is 0. Pure. */
import type { CardDraw, DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { statOf } from './facts.ts';
import type { DrawnSheet } from './loan/picture.ts';

export interface Known {
	/** `nothing`: it is over and nothing is left of it. `left`: it was closed with a figure still on its record, and what
	 * became of that nobody has said. */
	over: 'no' | 'nothing' | 'left';
	/** The record's own figure, which a card that was closed shows on its face. */
	value?: Fig;
	rate: boolean;
	payment: boolean;
	/** A card's last statement. `nothing`: it asked for nothing, so nothing of it was ever paid. `left`: the card was closed
	 * and nothing says it was paid. */
	bill: 'none' | 'nothing' | 'paid' | 'owed' | 'left';
}

/** More than nothing is owed: a debt in credit owes nothing. */
const owed = ({ amount }: Fig): boolean => !amount.startsWith('-') && /[1-9]/.test(amount);

function overOf({ draw, end }: DebtDrawn, value: Fig | undefined): Known['over'] {
	if (draw.kind === 'card' ? end.how !== 'clear' : draw.way !== 'clear') return 'no';
	if (value) return owed(value) ? 'left' : 'nothing';
	// a drawing alone says it by what it last had left
	const last =
		draw.kind === 'card'
			? draw.statement && owed(draw.statement.fig) && (draw.statement.leftY ?? 1)
			: (draw.months?.at(-1)?.leftY ?? draw.reads?.at(-1)?.leftY);
	return last ? 'left' : 'nothing';
}

function billOf({ state, statement }: CardDraw, over: Known['over']): Known['bill'] {
	if (!statement) return 'none';
	if (!owed(statement.fig)) return 'nothing';
	if (statement.paidDay !== undefined || statement.leftY === 0) return 'paid';
	if (over === 'left') return 'left';
	return state === 'owed' || state === 'part' ? 'owed' : 'paid';
}

/** Of a whole sheet, or of a drawing with no figures beside it. */
export function knownOf({ value, sections, drawn }: Pick<DrawnSheet, 'drawn'> & Partial<DrawnSheet>): Known {
	const { draw } = drawn;
	const over = overOf(drawn, value);
	// a payment that is dated and does not clear the loan has a rate that is known too
	const dated = draw.kind === 'loan' && (draw.marks ?? []).some(({ id }) => id === 'next');
	const stat = (id: string) => sections && statOf({ sections }, id);
	const pays = stat('payment')?.fig;
	return {
		over,
		...(value && { value }),
		rate: sections ? stat('rate') !== undefined : dated,
		payment: dated || (pays !== undefined && owed(pays)),
		bill: draw.kind === 'card' ? billOf(draw, over) : 'none'
	};
}
