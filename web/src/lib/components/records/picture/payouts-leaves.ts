/** An MIS's payouts as a wall calendar (MA-489, 1a): a year to a row, twelve payouts from the first. */
import type { PayoutsDraw, PicDay } from '#lib/wealth/picture.ts';

export const A_ROW = 12;

export interface PayoutRow {
	/** Its first leaf's place in all of them. */
	from: number;
	leaves: readonly PicDay[];
	/** How many of its leaves are torn off. */
	paid: number;
}

/** The leaves drawn: the day the money comes back is the last payout's own, never one more. */
export function leavesOf(draw: PayoutsDraw): readonly PicDay[] {
	const [before, last] = draw.leaves.slice(-2);
	return last?.what === 'end' && before?.day === last.day ? [...draw.leaves.slice(0, -2), last] : draw.leaves;
}

export function rowsOf(leaves: readonly PicDay[], paid: number): PayoutRow[] {
	return Array.from({ length: Math.ceil(leaves.length / A_ROW) }, (_, i) => {
		const from = i * A_ROW;
		const mine = leaves.slice(from, from + A_ROW);
		return { from, leaves: mine, paid: Math.min(mine.length, Math.max(0, paid - from)) };
	});
}
