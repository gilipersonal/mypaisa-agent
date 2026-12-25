/** What Home's cards work out for themselves (MA-477): which of the api's figures to show at a month or for a part, and
 * where an arc of the ring starts. No amount is worked out here. */
import type { HomeLoan, HomePick, Payout, Payouts } from '#lib/wealth/home.ts';
import type { Fig } from '#lib/wealth/overview.ts';

/** What is left of a loan at a month: its figure and its bar, or nothing once it is paid off. */
export function leftAt(loan: HomeLoan, at: number): HomeLoan['left'][number] | undefined {
	if (loan.atMonth !== undefined && at >= loan.atMonth) return undefined;
	return loan.left[at] ?? loan.left.at(-1);
}

export function isPaid(payout: Payout, at: number): boolean {
	return at > 0 && payout.atMonth !== undefined && payout.atMonth <= at;
}

/** What has paid out by a month: how many, the last of them (it carries the running sum) and the one that comes next. */
export function paidBy(
	payouts: Payouts,
	at: number
): { count: number; last: Payout | undefined; next: Payout | undefined } {
	const paid = payouts.items.filter((p) => isPaid(p, at));
	return { count: paid.length, last: paid.at(-1), next: payouts.items.find((p) => !isPaid(p, at)) };
}

/** The figure at the head of what pays out: the listed ones together today, and at a month ahead what has paid by then,
 * which is the last paid one's running sum, or nought in the page's own currency. */
export function totalAt(payouts: Payouts, at: number): Fig {
	if (at === 0) return payouts.total;
	return paidBy(payouts, at).last?.soFar ?? { amount: '0', currency: payouts.total.currency };
}

/** How far a bar's fill is slid along its track; an empty one is well clear of the edge, so no sliver of it shows. */
export function slid(share: number): string {
	return `translateX(${String(share > 0 ? (share - 1) * 100 : -102)}%)`;
}

/** Every entry of the whole, in the whole's order, with the picked part's own beside it: a row never moves or goes when a
 * part is picked, and one the part has nothing of is `undefined`. */
export function beside<T extends { id: string; share: number }>(
	whole: readonly T[],
	part: readonly T[]
): { of: T; now: T | undefined }[] {
	return whole.map((of) => ({ of, now: part.find((p) => p.id === of.id && p.share > 0) }));
}

/** The ring is this long all the way round (its `pathLength`). */
export const ROUND = 1000;
const GAP = 5;

/** One arc of the ring: how long, and how far round it starts. A part too small for the gap beside it still shows. */
export interface Arc {
	id: string;
	long: number;
	from: number;
}

export function arcsOf(shares: readonly { id: string; share: number }[]): Arc[] {
	const gap = shares.filter((s) => s.share > 0).length > 1 ? GAP : 0;
	let from = 0;
	return shares.map(({ id, share }) => {
		const arc = { id, long: share > 0 ? Math.max(3, share * ROUND - gap) : 0, from: from + gap / 2 };
		from += share * ROUND;
		return arc;
	});
}

/** The words for a part that is picked, for a screen reader; nothing when it is the whole. */
export function partName(whole: HomePick, id: string): string | undefined {
	return [...whole.own.kinds, ...whole.whose.members, ...whole.whose.countries].find((x) => x.id === id)?.label;
}

/** A loan's piece of the bar of what is owed (MA-484): its part of the whole today, and how much of that is still left. */
export interface LoanPiece {
	id: string;
	part: number;
	left: number;
}

/** What is owed at a month in one piece per loan; nothing with amounts hidden, for a viewer, or with one loan or none: a
 * length gives an amount away, and one piece splits nothing. */
export function piecesOf(loans: readonly HomeLoan[], at: number, hidden: boolean): LoanPiece[] | undefined {
	if (hidden || loans.length < 2) return undefined;
	const pieces = loans.flatMap((loan) =>
		loan.part === undefined ? [] : [{ id: loan.id, part: loan.part, left: leftAt(loan, at)?.share ?? 0 }]
	);
	return pieces.length === loans.length ? pieces : undefined;
}

/** Where each piece stands along its bar. The bar on the loans' card is as long as what is owed today, each piece emptying
 * in its place; `close` is the headline's owed end, which is only what is left, so its pieces close up. */
export function slicesOf(pieces: readonly LoanPiece[], close: boolean): { at: number; part: number }[] {
	const whole = close ? pieces.reduce((sum, p) => sum + p.part * p.left, 0) || 1 : 1;
	let at = 0;
	return pieces.map((p) => {
		const part = (p.part * p.left) / whole;
		const slice = { at, part };
		at += close ? part : p.part;
		return slice;
	});
}

/** The way out of the ring from the middle of an arc, one unit long, in the drawing's own turn. */
export function outward({ from, long }: Arc): { x: number; y: number } {
	const turn = (2 * Math.PI * (from + long / 2)) / ROUND;
	return { x: Math.cos(turn), y: Math.sin(turn) };
}

/** A small square on the middle of an arc, on the screen: where a kind's colour sets out from. The ring's drawing is 120
 * across with its line at 49, a quarter turn back. */
export function dotOn(arc: Arc, ring: { left: number; top: number; width: number; height: number }) {
	const size = 18;
	const { x, y } = outward(arc);
	const out = (ring.width * 49) / 120;
	return {
		left: ring.left + ring.width / 2 + out * y - size / 2,
		top: ring.top + ring.height / 2 - out * x - size / 2,
		width: size,
		height: size
	};
}
