import { formatMoney } from '#lib/formatting/money.ts';
import { maskedMoney } from '#lib/privacy/mask.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type {
	ChartPart,
	LineChart,
	PartLine,
	PartList,
	PartsChart,
	RunoffChart,
	RunoffMonth
} from '#lib/wealth/records.ts';
import { spoken } from './mask.ts';

/* ---------- MA-446 (option A): what the card at the top of Assets and Debts reads ----------
 * The view models are `#lib/wealth/records.ts`'s, the backend's wire: the api composes every figure, share and word,
 * and the card only reads them. Plain string work, so it runs anywhere. */

export type { ChartPart, PartLine, PartList, PartSwitch, PartsChart, RunoffMonth } from '#lib/wealth/records.ts';

/** Where a press leads: a record's sheet or a kind's page (an address), or a member's view of the page (no address:
 * the head's view changes, and the page stays). */
export type PartTo = NonNullable<ChartPart['to']>;

/** The card a summary carries, when it has a part to show. */
export function partsOf(summary: { chart?: PartsChart }): PartsChart | undefined {
	const chart = summary.chart;
	return chart?.switches.some((s) => s.parts.length > 0) ? chart : undefined;
}

/** The months a run-off reads; a value line reads none. */
export function monthsOf(chart: LineChart | RunoffChart): RunoffMonth[] {
	return chart.kind === 'runoff' ? chart.months : [];
}

/** A list read together as one fact ("Whose Akash £325,719, Mashu £325,719"), or rows of their own. */
export const isFact = (list: PartList): boolean => list.kind === 'fact';

/** An amount as `Money` prints it: its pence only where the api sent some, or its mask with amounts hidden; its words
 * before and after stay. */
export function figText(fig: Fig, hidden: boolean): string {
	const body = hidden
		? maskedMoney(fig.amount, fig.currency, true)
		: formatMoney(fig.amount, fig.currency, { whole: !/\.\d*[1-9]/.test(fig.amount) });
	return `${fig.pre ?? ''}${body}${fig.post ?? ''}`;
}

/** What a screen reader hears for an amount: never the figure while amounts are hidden. */
export function figSaid(fig: Fig, hidden: boolean): string {
	return hidden ? 'amount hidden' : figText(fig, false);
}

/** What a tap does: the first chooses the part, a second on the chosen part goes where it lives. */
export function tap(chosen: string | undefined, part: ChartPart): { chosen: string; go?: PartTo } {
	if (chosen === part.id && part.to) return { chosen, go: part.to };
	return { chosen: part.id };
}

/** Whether a key clears the choice: Esc, while a part is chosen; otherwise it is left to the page. */
export function clears(key: string, chosen: string | undefined): boolean {
	return key === 'Escape' && chosen !== undefined;
}

/** The part the keys move to from the one focused: ↑ ← the one before, ↓ → the one after, Home the first, End the last.
 * Undefined for any other key, so the key does what it always does. */
export function stepPart(ids: readonly string[], current: string, key: string): string | undefined {
	if (ids.length === 0) return undefined;
	const at = Math.max(0, ids.indexOf(current));
	if (key === 'ArrowDown' || key === 'ArrowRight') return ids[Math.min(ids.length - 1, at + 1)];
	if (key === 'ArrowUp' || key === 'ArrowLeft') return ids[Math.max(0, at - 1)];
	if (key === 'Home') return ids[0];
	if (key === 'End') return ids.at(-1);
	return undefined;
}

/** A part as a screen reader hears it, on its row and when it is chosen: its name, its figures (or that they are
 * hidden) and its share. */
export function partSaid(part: ChartPart, of: string, hidden: boolean): string {
	const figs = hidden
		? 'amount hidden'
		: [part.fig, ...(part.alt ? [part.alt] : [])].map((f) => figText(f, false)).join(', ');
	return `${part.label}, ${figs}, ${part.shareText} ${of}`;
}

/** A line's words as a screen reader hears them, its amounts hidden with the rest. */
function lineSaid(line: PartLine, hidden: boolean): string {
	const value = line.fig ? figSaid(line.fig, hidden) : line.text ? spoken(line.text, hidden) : '';
	return [spoken(line.label, hidden), value].filter((s) => s !== '').join(' ');
}

/** A month of the run-off as a screen reader hears it: the month, what is left, by kind, in the other currency and the
 * month's note. With amounts hidden, the month and the note alone, its amounts hidden too. */
export function runoffSaid(m: RunoffMonth, hidden: boolean): string {
	const note = m.note ? spoken(m.note, hidden) : '';
	if (hidden) return [m.label, 'amounts hidden', note].filter((s) => s !== '').join(', ');
	return [
		m.label,
		figText(m.left, false),
		m.kinds.map((k) => lineSaid(k, false)).join(', '),
		m.alt ? figText(m.alt, false) : '',
		note
	]
		.filter((s) => s !== '')
		.join('. ');
}

/* ---------- MA-484 (2a, Follow the money): the pieces a part of the bar is made of, in either split ---------- */

/** Where a piece sits in one split: the part it is in, and where it starts and how long it is in that part, 0 to 1. */
export interface PieceSpot {
	part: string;
	at: number;
	long: number;
}

/** What one part of the first split and one of the second share: it wears the first one's colour in both. */
export interface PartPiece {
	id: string;
	tone: ChartPart['tone'];
	spots: readonly [first: PieceSpot, second: PieceSpot];
}

/** Every piece of the bar, in the first split's order. The pieces of a part stand in the other split's order and fill it
 * exactly. A piece of a part the bar does
 * not draw has nowhere to be. None at all when the api sends no `cross`, or a part has no piece: the switch then just
 * changes. */
export function piecesOf({ switches, cross = [] }: Pick<PartsChart, 'switches' | 'cross'>): PartPiece[] {
	const [first, second] = switches;
	if (!first || !second || switches.length !== 2) return [];
	const shares = new Map<string, Map<string, number>>(first.parts.map((p) => [p.id, new Map<string, number>()]));
	const known = new Set(second.parts.map((p) => p.id));
	for (const { a, b, share } of cross) {
		const row = shares.get(a);
		if (row && known.has(b) && share > 0) row.set(b, (row.get(b) ?? 0) + share);
	}
	const shared = (a: string, b: string) => shares.get(a)?.get(b) ?? 0;
	const [as, bs] = [first.parts.map((p) => p.id), second.parts.map((p) => p.id)];
	/** The spots of one part, by the part of the other split each is in. */
	const spots = (part: string, others: readonly string[], of: (other: string) => number) => {
		const whole = others.reduce((sum, other) => sum + of(other), 0);
		let from = 0;
		return new Map(
			others.map((other) => {
				const spot: PieceSpot = { part, at: whole > 0 ? from / whole : 0, long: whole > 0 ? of(other) / whole : 0 };
				from += of(other);
				return [other, spot];
			})
		);
	};
	const inFirst = new Map(as.map((a) => [a, spots(a, bs, (b) => shared(a, b))]));
	const inSecond = new Map(bs.map((b) => [b, spots(b, as, (a) => shared(a, b))]));
	const pieces = first.parts.flatMap(({ id: a, tone }) =>
		bs.flatMap((b): PartPiece[] => {
			const [one, two] = [inFirst.get(a)?.get(b), inSecond.get(b)?.get(a)];
			return one && two && shared(a, b) > 0 ? [{ id: `${a}|${b}`, tone, spots: [one, two] }] : [];
		})
	);
	const covered = (side: 0 | 1, ids: string[]) => ids.every((id) => pieces.some((p) => p.spots[side].part === id));
	return covered(0, as) && covered(1, bs) ? pieces : [];
}

/** Where the lifted part's name starts under the bar: centred on its part, and never past either end of the bar. */
export const sayAt = (part: { x0: number; x1: number }, width: number, room: number): number =>
	Math.max(0, Math.min(room - width, (part.x0 + part.x1 - width) / 2));

/** The part of the bar nearest a press: a sliver is hard to hit, and there is a gap between two parts. */
export function nearest(parts: readonly { id: string; left: number; right: number }[], x: number): string | undefined {
	const off = (p: { left: number; right: number }) => Math.max(p.left - x, x - p.right, 0);
	return parts.reduce<(typeof parts)[number] | undefined>(
		(best, p) => (best && off(best) <= off(p) ? best : p),
		undefined
	)?.id;
}
