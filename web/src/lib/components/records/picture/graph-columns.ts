/** The columns at a graph's end (MA-489), on the graph's own scale: what was there or what went in, what came out, what it
 * rose or fell by, and what is there. On a phone the same figures are a sum under it. Each figure and each end is the
 * api's; this places them on the range in view, and says how they are drawn. */
import type { Fig } from '#lib/wealth/overview.ts';
import type { GraphCol, GraphDraw } from '#lib/wealth/picture.ts';
import { textWidth } from '../chart.ts';
import { figText } from '../parts.ts';

export interface Col extends GraphCol {
	/** Supposed, by the What if: drawn dashed. */
	sup?: boolean;
	/** Lights this in place of its own key, and is coloured as `tone` in place of it. */
	lights?: string;
	tone?: GraphCol['key'];
}

/** Up the plot, 0 to 1, from the foot. */
export interface Ends {
	from: number;
	to: number;
	/** The scale starts over nothing, so a whole amount has no foot to stand on: only its top is drawn. */
	top: boolean;
}

/** The least a column is drawn. */
const THIN = 0.016;
const kept = (n: number): number => Math.max(0, Math.min(1, n));

/** Where a column stands. `cut` is a scale that starts over nothing. */
export function endsOf(col: Pick<Col, 'key' | 'low' | 'high'>, cut: boolean): Ends {
	const [low, to] = [kept(col.low), kept(col.high)];
	const top = cut && (col.key === 'then' || col.key === 'now');
	return { from: top || to - low < THIN ? Math.max(0, to - THIN) : low, to: Math.max(to, THIN), top };
}

/** The sign a figure's column gives it: money taken out is taken away, and what was paid in is added to what was there. */
function withSign(col: GraphCol, after: boolean): GraphCol {
	const pre = col.key === 'out' ? '−' : col.key === 'in' && after ? '+' : undefined;
	return pre === undefined || col.fig.pre !== undefined || Number(col.fig.amount) === 0
		? col
		: { ...col, fig: { ...col.fig, pre } };
}

/** The columns of a range, or of a point in it; at a point with none of its own, the range's. */
export function readOf(draw: GraphDraw, range: string, day?: string): readonly GraphCol[] {
	const its = draw.reads.filter((r) => r.range === range);
	const cols = (its.find((r) => r.day === day) ?? its.find((r) => r.day === undefined))?.cols ?? [];
	return cols.map((c, i) => withSign(c, i > 0));
}

/** Every column a range ever has, in order: one that a point has none of keeps its place, so the graph beside them holds
 * its width while it is read. */
export function keysOf(draw: GraphDraw, range: string): GraphCol['key'][] {
	const has = new Set(draw.reads.filter((r) => r.range === range).flatMap((r) => r.cols.map((c) => c.key)));
	return (['then', 'in', 'out', 'gain', 'now'] as const).filter((k) => has.has(k));
}

/** A loss: `good` is sent only when it is true, so its arrow says the rest. */
const isLoss = (col: GraphCol): boolean => col.good !== true && col.fig.pre?.includes('▼') === true;

/** How a column is coloured. A pension whose payments are not on record has gone up by both together: an outline. */
export function toneOf(col: Col): string {
	if (col.key === 'gain') return isLoss(col) ? 'down' : col.good ? 'up' : 'more';
	return col.tone ?? col.key;
}

/** The sign before a figure of the sum: an amount out or a loss is taken away. */
export function signOf(col: Col, last: boolean): '=' | '−' | '+' {
	if (last) return '=';
	return col.key === 'out' || isLoss(col) || col.fig.pre?.includes('−') === true ? '−' : '+';
}

/** A figure beside its sign says neither again; the arrow of a gain stays. */
export function bareFig(fig: Fig): Fig {
	const pre = fig.pre?.replace(/^[+−]\s*/, '');
	const { pre: _, ...rest } = fig;
	return pre ? { ...rest, pre } : rest;
}

/** What the sum under a graph adds up: nothing taken out is not one of its figures. Hidden, all of them stand. */
export const summed = (cols: readonly Col[], hidden: boolean): readonly Col[] =>
	hidden ? cols : cols.filter((c) => c.key !== 'out' || Number(c.fig.amount) !== 0);

/** Whether the columns need their wider places: two beside each other would have their figures or their names touch, as
 * a figure with its pence does. `place` is how wide one stands (`.gk-cols`). */
export function longFigs(cols: readonly Col[], hidden: boolean, place = 62): boolean {
	const at = (text: string, bold: boolean) => (textWidth(text, bold) * 13) / 12;
	const touch = (widths: readonly number[]) =>
		widths.some((w, i) => i > 0 && (w + (widths[i - 1] ?? 0)) / 2 + 4 > place);
	return touch(cols.map((c) => at(figText(c.fig, hidden), true))) || touch(cols.map((c) => at(c.label, false)));
}

/** Whether the sum stands in one row at this width; else two by two, with no signs. */
export function inOneRow(cols: readonly Col[], width: number, hidden: boolean): boolean {
	const at = (text: string, px: number, bold: boolean) => (textWidth(text, bold) * px * 0.92) / 12;
	const wide = cols.reduce(
		(sum, c) => sum + 10 + Math.max(at(figText(bareFig(c.fig), hidden), 15, true), at(c.label, 13, false)),
		0
	);
	return wide + 8 * (cols.length - 1) <= width;
}
