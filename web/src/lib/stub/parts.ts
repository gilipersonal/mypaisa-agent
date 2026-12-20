/** The parts a chart's bar splits into (MA-446, option A, `docs/design/reviews/MA-446/decision.md`), as the backend's
 * `wealth/parts.py` composes them: what the stub's Assets and Debts share to build the card at the top of each page, a
 * bar of the whole split by a switch. Word for word and figure for figure the backend's, so stub mode shows the same
 * charts and the goldens hold the two equal.
 *
 * - A part's figure is in the page's currency and its `alt` in rupees, or in pounds when the page is in rupees. Each is
 *   worked out in its own currency from the records, and the parts are rounded by largest remainder so a switch's parts
 *   add up to the whole in both.
 * - A share is the part's pounds over the whole's, so it is the same in every currency.
 * - A switch's line says the whole and the split; its `hidden` line is the same with amounts hidden, and names no
 *   figure.
 *
 * Assets work exactly (`./exact.ts`, as `assets.ts` does); Debts in floats, as `debts.ts` does. */
import { formatMoney } from '#lib/formatting/money.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';
import type { ChartPart, PartLine, PartSwitch, PartTone, ViewTo } from '#lib/wealth/records.ts';
import { largestRemainderOf, ratioOf, total, type Exact } from './exact.ts';
import type { StubHousehold } from './household.ts';
import { largestRemainder } from './sums.ts';

/** The `i`th of `xs`, which is there: the parts and their rounded figures always pair one to one. */
export function at<T>(xs: readonly T[], i: number): T {
	const x = xs[i];
	if (x === undefined) throw new RangeError(`no item ${String(i)} of ${String(xs.length)}`);
	return x;
}

/** The house chart tokens in their fixed order, for parts with no colour of their own (an owner, a member). */
export const TONES: readonly PartTone[] = ['c1', 'c2', 'c3', 'c4', 'c5'];

/** The currency beside the page's: rupees, or pounds when the page is in rupees. */
export const altOf = (head: DisplayCurrency): 'GBP' | 'INR' => (head === 'INR' ? 'GBP' : 'INR');

/** The chart token for the `i`th part that has no colour of its own, round again past five. */
export const toneAt = (i: number): PartTone => at(TONES, i % TONES.length);

/** What a share is of, from the page's words for the whole: "What we own" is "of what we own". */
export const ofWords = (whole: string): string => `of ${whole.slice(0, 1).toLowerCase()}${whole.slice(1)}`;

/** Whether the asker has a tab for a member's view (`access.tabs`): an admin, every member who is not a viewer; a
 * member, themself. household-v5 shares no one's detail. */
export function hasTab(h: StubHousehold, member: string): boolean {
	const m = h.member(member);
	if (!m || m.role === 'viewer') return false;
	return member === h.me || h.member(h.me)?.admin === true;
}

/** Where a member's part goes, and its button's words, "See Akash’s view", only when the asker has a tab for that
 * view; else nowhere. */
export function viewLink(h: StubHousehold, member: string, name: string): { to?: ViewTo; open?: string } {
	return hasTab(h, member) ? { to: { view: member }, open: `See ${name}’s view` } : {};
}

/** A switch with its parts: its line, "£1,178,527, by kind.", and the same with amounts hidden, "What we own, by kind.",
 * which names no figure. */
export function partSwitch(
	id: PartSwitch['id'],
	label: string,
	whole: { total: bigint | number; head: DisplayCurrency; words: string },
	by: string,
	parts: ChartPart[]
): PartSwitch {
	return {
		id,
		label,
		line: `${formatMoney(String(whole.total), whole.head, { whole: true })}, by ${by}.`,
		hidden: `${whole.words}, by ${by}.`,
		parts
	};
}

const figOf = (n: bigint | number, currency: DisplayCurrency): Fig => ({ amount: String(n), currency });

/* ---------- exactly, for Assets ---------- */

export interface ExactAmounts {
	head: Exact;
	alt: Exact;
	gbp: Exact;
}

export interface ExactSplit {
	head: bigint;
	alt: bigint;
	share: Exact;
}

/** Each part rounded by largest remainder in both currencies, so the parts add up to the whole in each, and its share:
 * its pounds over `allGbp` (the parts' pounds, when not given). */
export function splitExact(
	parts: readonly ExactAmounts[],
	whole: { head: bigint; alt: bigint },
	allGbp?: Exact
): ExactSplit[] {
	const heads = largestRemainderOf(
		parts.map((p) => p.head),
		whole.head
	);
	const alts = largestRemainderOf(
		parts.map((p) => p.alt),
		whole.alt
	);
	const of = allGbp ?? total(parts.map((p) => p.gbp));
	return parts.map((p, i) => ({ head: at(heads, i), alt: at(alts, i), share: ratioOf(p.gbp, of) }));
}

/** A panel's lines, each rounded by largest remainder so they add up to their part's figure; a line at nothing is left
 * out. */
export function figureLinesExact(
	amounts: readonly Exact[],
	part: bigint,
	labels: readonly string[],
	head: DisplayCurrency
): PartLine[] {
	const rounded = largestRemainderOf(amounts, part);
	return labels.flatMap((label, i) => {
		const n = at(rounded, i);
		return n > 0n ? [{ label, fig: figOf(n, head) }] : [];
	});
}

/* ---------- in floats, for Debts ---------- */

export interface Amounts {
	head: number;
	alt: number;
	gbp: number;
}

export interface Split {
	head: number;
	alt: number;
	share: number;
}

/** `splitExact` in floats, as `debts.ts` works its sums. */
export function split(parts: readonly Amounts[], whole: { head: number; alt: number }): Split[] {
	const heads = largestRemainder(
		parts.map((p) => p.head),
		whole.head
	);
	const alts = largestRemainder(
		parts.map((p) => p.alt),
		whole.alt
	);
	const of = parts.reduce((a, p) => a + p.gbp, 0);
	return parts.map((p, i) => ({ head: at(heads, i), alt: at(alts, i), share: of === 0 ? 0 : p.gbp / of }));
}

/** `figureLinesExact` in floats. */
export function figureLines(
	amounts: readonly number[],
	part: number,
	labels: readonly string[],
	head: DisplayCurrency
): PartLine[] {
	const rounded = largestRemainder(amounts, part);
	return labels.flatMap((label, i) => {
		const n = at(rounded, i);
		return n > 0 ? [{ label, fig: figOf(n, head) }] : [];
	});
}

/** A share as a row writes it, from a float share: one decimal, and never "0.0%" for something that is there. */
export function shareTextOf(share: number): string {
	const tenths = Math.round(share * 1000);
	return share > 0 && tenths === 0 ? 'under 0.1%' : `${(tenths / 10).toFixed(1)}%`;
}
