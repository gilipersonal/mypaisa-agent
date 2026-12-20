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

/** An amount as `Money` prints it: whole units, or its mask with amounts hidden; its words before and after stay. */
export function figText(fig: Fig, hidden: boolean): string {
	const body = hidden
		? maskedMoney(fig.amount, fig.currency, true)
		: formatMoney(fig.amount, fig.currency, { whole: true });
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
