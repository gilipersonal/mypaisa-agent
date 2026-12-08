/** The Budget page's lists at a glance (MA-381, option a, boards 4 and 5 of Web v5 · Lists 1a): the spending plan as
 * tiles, largest plan first, eight at most, the smallest folded into one "Other N" tile; and every list on the page (a
 * category's statement lines, the EMIs and the SIP, each member's income, the months so far) shows eight rows at most
 * (five on a phone), then the rest as one line and "Show all". Nothing scrolls in a box of its own. The web door's own;
 * no framework, and money stays a decimal string: sums are worked out in whole pence, never in floats. */
import type { BudgetCategory } from '#lib/wealth/budget.ts';
import type { Fig } from '#lib/wealth/overview.ts';

/** The rows a list shows before "Show all": eight, five under 600 px. */
export const LIST_LIMIT = 8;
export const PHONE_LIMIT = 5;
/** The tiles the spending plan shows: eight at most, the last of them "Other N" when there are more. */
export const MAX_TILES = 8;
/** The "Other N" tile's id; no category's name starts with a colon. */
export const OTHER = ':other';

/** The rows a list shows on its width. */
export const limitFor = (compact: boolean): number => (compact ? PHONE_LIMIT : LIST_LIMIT);

/** A list cut at its limit: what shows, and the rest that one line stands for. Open, it shows every row. */
export function foldList<T>(rows: readonly T[], limit: number, open = false): { shown: T[]; rest: T[] } {
	if (open || rows.length <= limit) return { shown: [...rows], rest: [] };
	return { shown: rows.slice(0, limit), rest: rows.slice(limit) };
}

/** The spending plan as tiles: every category while there are eight or fewer; past that, the seven largest and the
 * rest folded into "Other N". The rows come largest plan first, as the page reads them. */
export function spendTiles<T>(rows: readonly T[], max = MAX_TILES): { tiles: T[]; other: T[] } {
	if (rows.length <= max) return { tiles: [...rows], other: [] };
	return { tiles: rows.slice(0, max - 1), other: rows.slice(max - 1) };
}

/** How a category stands against its plan, from the words beside its figure: over (amber, with ▲), under (with ▼),
 * or plain (on plan, so far, no lines yet, or the plan itself in a month still open). Colour is never the only signal:
 * the words say it too. */
export function tileTone(row: Pick<BudgetCategory, 'right'>): 'over' | 'under' | 'plain' {
	const first = row.right[0]?.text ?? '';
	if (first.startsWith('▲')) return 'over';
	if (first.startsWith('▼')) return 'under';
	return 'plain';
}

/** How much of a tile's bar is filled: what was spent against the plan, full at the plan and past it. The page's
 * meter puts both on one scale (`fill` is what was spent, `tick` the plan), so the share is their ratio. A month with
 * no figures yet has no bar. Amounts hidden or not, the share is the same (AC6). */
export function tileShare(meter: BudgetCategory['meter']): number | undefined {
	if (!meter) return undefined;
	if (meter.tick <= 0) return meter.fill > 0 ? 100 : 0;
	return Math.min(100, Math.round((meter.fill / meter.tick) * 1000) / 10);
}

const PLACES = 2;
const SCALE = 10n ** BigInt(PLACES);

/** A decimal string as whole hundredths. */
function toUnits(amount: string): bigint {
	const negative = amount.trim().startsWith('-');
	const [whole = '0', part = ''] = amount.trim().replace(/^[-+]/, '').split('.');
	const units = BigInt(whole || '0') * SCALE + BigInt((part + '00').slice(0, PLACES));
	return negative ? -units : units;
}

/** Whole hundredths as a decimal string, with no trailing zeros after the point. */
function fromUnits(units: bigint): string {
	const negative = units < 0n;
	const abs = negative ? -units : units;
	const part = (abs % SCALE).toString().padStart(PLACES, '0').replace(/0+$/, '');
	const text = `${(abs / SCALE).toString()}${part ? `.${part}` : ''}`;
	return negative ? `-${text}` : text;
}

/** Amounts added up, one sum for each currency, in the order each currency first comes: a list in one currency adds
 * up to one figure; a list that mixes pounds and rupees says both, never a sum that converts. */
export function sumFigs(figs: readonly Fig[]): Fig[] {
	const sums = new Map<Fig['currency'], bigint>();
	for (const f of figs) sums.set(f.currency, (sums.get(f.currency) ?? 0n) + toUnits(f.amount));
	return [...sums].map(([currency, units]) => ({ amount: fromUnits(units), currency }));
}

/** "Other N": what the folded categories add up to, their plan, the share of it spent (when both are in one
 * currency), how they stand, and their names. */
export function otherTile(rows: readonly BudgetCategory[]): {
	title: string;
	fig: Fig[];
	plan: Fig[];
	share: number | undefined;
	names: string;
} {
	const fig = sumFigs(rows.map((r) => r.fig));
	const plan = sumFigs(rows.map((r) => r.plan.fig));
	const [spent] = fig;
	const [planned] = plan;
	const measured = rows.length > 0 && rows.every((r) => r.meter);
	const one = fig.length === 1 && plan.length === 1 && spent?.currency === planned?.currency;
	let share: number | undefined;
	if (measured && one && spent && planned) {
		const p = toUnits(planned.amount);
		const s = toUnits(spent.amount);
		share = p <= 0n ? (s > 0n ? 100 : 0) : Math.min(100, Number((s * 1000n) / p) / 10);
	}
	return {
		title: `Other ${String(rows.length)}`,
		fig,
		plan,
		share,
		names: rows.map((r) => r.id).join(', ')
	};
}

/** Which tile is open, and which of Other's lines inside it. A category asked for by name opens its own tile, or
 * Other with its line open when it is one of the folded (a correction can move a category across the fold: it
 * stays open where it lands). */
export function placeOpen(
	opened: string | undefined,
	inner: string | undefined,
	tiles: readonly { id: string }[],
	other: readonly { id: string }[]
): { tile: string | undefined; inner: string | undefined } {
	const onTile = (id: string | undefined) => id !== undefined && tiles.some((r) => r.id === id);
	const inOther = (id: string | undefined) => id !== undefined && other.some((r) => r.id === id);
	if (opened === OTHER) {
		if (inOther(inner)) return { tile: OTHER, inner };
		if (onTile(inner)) return { tile: inner, inner: undefined };
		return { tile: other.length > 0 ? OTHER : undefined, inner: undefined };
	}
	if (onTile(opened)) return { tile: opened, inner: undefined };
	if (inOther(opened)) return { tile: OTHER, inner: opened };
	return { tile: undefined, inner: undefined };
}
