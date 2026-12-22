import type {
	Bit,
	CurvePoint,
	CurveRange,
	CurveRangeId,
	CurveSection,
	CurveStep,
	PaymentWay
} from '#lib/wealth/curve.ts';
import type { ChartTick } from '#lib/wealth/records.ts';
import { chartLabels, linePath, scaleText, textWidth, type Anchor } from './chart.ts';
import { figSaid, figText } from './parts.ts';

/** An investment account's balance against the money put in (MA-459; board Web v4 · Investment account, 1a): one
 * range of it laid out as places 0 to 1 across and up. Every figure is the api's: this slices by day, places by the
 * api's own heights and finds the point under a finger. No sum of money is done here. */

const DAY = 86_400_000;
/** A day as a count of days, on no clock but UTC, so a day is the same place everywhere. */
const dayNo = (day: string) => Date.parse(day) / DAY;

type XY = readonly [number, number];

/** A recorded balance at its place in the window. */
export interface Placed {
	point: CurvePoint;
	x: number;
	y: number;
}

export interface CurveShape {
	/** The recorded balances inside the window: a dot at each, and the only places a reading lands. */
	points: Placed[];
	/** The balance line, the money-in steps, and the gap between them where it is a gain or a loss: SVG paths. */
	line: string;
	steps: string;
	gain: string;
	loss: string;
	marks: { x: number; way: PaymentWay }[];
}

/** Where the join between two points is at a place across. */
function between(a: XY, b: XY, x: number): number {
	return b[0] === a[0] ? b[1] : a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}

/** The steps in the window: the one in force at its left edge, then each inside it, and the last carried to the right
 * edge. Before the first step nothing is drawn: no money in is on record there. */
function stepsIn(steps: readonly CurveStep[], from: string, to: string): CurveStep[] {
	const out: CurveStep[] = [];
	for (const s of steps) {
		if (s.day > to) continue;
		if (s.day <= from) out.length = 0;
		out.push(s.day <= from ? { day: from, y: s.y } : s);
	}
	const last = out.at(-1);
	if (last && last.day < to) out.push({ day: to, y: last.y });
	return out;
}

/** One range of the curve, laid out.
 *
 * The gap is shaded a gain wherever the join is above the step. Below it, it is a loss only between two balances of
 * which one was itself recorded below its money in: a payment made between two healthy balances lifts the step over the
 * join for a few days, and that is not a loss anyone had. There it stays unshaded. */
export function shapeOf(section: CurveSection, range: CurveRange): CurveShape {
	const t0 = dayNo(range.from);
	const span = dayNo(range.to) - t0;
	const X = (day: string) => (span > 0 ? (dayNo(day) - t0) / span : 0);
	const tall = range.high - range.low;
	const Y = (y: number) => (tall > 0 ? (y - range.low) / tall : 0);

	const all = section.points
		.filter((p) => p.day <= range.to)
		.map((point) => ({ point, x: X(point.day), y: Y(point.y) }));
	const points = all.filter((p) => p.point.day >= range.from);
	const steps = stepsIn(section.steps, range.from, range.to).map((s): XY => [X(s.day), Y(s.y)]);

	const line: XY[] = [];
	let gain = '';
	let loss = '';
	all.forEach((b, i) => {
		const a = all[i - 1];
		if (b.x < 0) return;
		const to: XY = [b.x, b.y];
		if (a && b.x > 0) {
			// The join from a balance before the window comes in at the window's edge.
			const start: XY = [a.x, a.y];
			const from: XY = a.x < 0 ? [0, between(start, to, 0)] : start;
			if (line.length === 0) line.push(from);
			const lossHere = a.point.gain?.word === 'Loss' || b.point.gain?.word === 'Loss';
			for (const g of gaps(from, to, steps)) {
				if (g.above) gain += g.d;
				else if (lossHere) loss += g.d;
			}
		}
		line.push(to);
	});

	return {
		points,
		line: linePath(line),
		steps: linePath(steps, true),
		gain,
		loss,
		marks: section.marks
			.filter((m) => m.day >= range.from && m.day <= range.to)
			.map((m) => ({ x: X(m.day), way: m.way }))
	};
}

/** The pieces of the gap between one join and the steps under or over it, cut at each step and where they cross. */
function gaps(from: XY, to: XY, steps: readonly XY[]): { above: boolean; d: string }[] {
	const cuts = [from[0], ...steps.map((s) => s[0]).filter((x) => x > from[0] && x < to[0]), to[0]];
	const out: { above: boolean; d: string }[] = [];
	const piece = (p: XY, q: XY, m: number) => {
		const mid = (p[1] + q[1]) / 2 - m;
		if (q[0] <= p[0] || mid === 0) return;
		out.push({ above: mid > 0, d: `${linePath([p, q, [q[0], m], [p[0], m]])} Z` });
	};
	for (let i = 1; i < cuts.length; i++) {
		const x0 = cuts[i - 1] ?? 0;
		const x1 = cuts[i] ?? 0;
		const m = steps.findLast((s) => s[0] <= x0)?.[1];
		if (m === undefined) continue;
		const p: XY = [x0, between(from, to, x0)];
		const q: XY = [x1, between(from, to, x1)];
		if ((p[1] - m) * (q[1] - m) < 0) {
			const x = x0 + ((m - p[1]) / (q[1] - p[1])) * (x1 - x0);
			piece(p, [x, m], m);
			piece([x, m], q, m);
		} else piece(p, q, m);
	}
	return out;
}

/* ---------- the reading: which recorded balance ---------- */

/** The recorded balance nearest a place across, 0 to 1: never a place between two. */
export function nearestPoint(points: readonly { x: number }[], fraction: number): number {
	let best = 0;
	let gap = Infinity;
	points.forEach((p, i) => {
		const away = Math.abs(p.x - fraction);
		if (away < gap) {
			gap = away;
			best = i;
		}
	});
	return best;
}

/** The balance the keys move to: an arrow the next one along, Home the first, End the last. Undefined for any other. */
export function stepPoint(index: number, key: string, points: number): number | undefined {
	const by = (n: number) => Math.min(points - 1, Math.max(0, index + n));
	if (key === 'ArrowRight' || key === 'ArrowUp') return by(1);
	if (key === 'ArrowLeft' || key === 'ArrowDown') return by(-1);
	if (key === 'Home') return 0;
	if (key === 'End') return Math.max(0, points - 1);
	return undefined;
}

/** The day read: "Today, Mon 21 Dec 2026" when it is the window's own end, which is today. */
export function dayText(point: CurvePoint, range: CurveRange): string {
	return point.day === range.to ? `Today, ${point.label}` : point.label;
}

/** A balance as it is spoken: "Mon 21 Dec 2026, balance £27,060, money in £22,500, up 19.0%"; with amounts hidden the
 * day and the percentage stay. */
export function pointSaid(point: CurvePoint, hidden: boolean): string {
	const out = [point.label];
	if (hidden) out.push('amounts hidden');
	else {
		out.push(`balance ${figText(point.balance, false)}`);
		if (point.moneyIn) out.push(`money in ${figText(point.moneyIn, false)}`);
	}
	const g = point.gain;
	if (g) {
		const size = g.pct?.replace(/^[−-]/, '') ?? (hidden ? '' : figText({ ...g.fig, pre: '' }, false));
		out.push(g.up === undefined ? 'no gain or loss' : `${g.word === 'Loss' ? 'down' : 'up'} ${size}`.trim());
	}
	return out.join(', ');
}

/** A sentence of words and amounts as it is spoken. */
export function bitsSaid(bits: readonly Bit[], hidden: boolean): string {
	return bits.map((b) => (b.fig ? figSaid(b.fig, hidden) : (b.text ?? ''))).join('');
}

/* ---------- the range switch ---------- */

/** The range drawn: the one asked for, unless it is off or not there; then the one the api starts on, then the last
 * that can be drawn. */
export function rangeOf(section: CurveSection, id: CurveRangeId | undefined): CurveRange | undefined {
	const on = section.ranges.filter((r) => r.off === undefined);
	return on.find((r) => r.id === id) ?? on.find((r) => r.id === section.start) ?? on.at(-1);
}

/** Why a range is struck, as it is said: "1M: one balance in the last month". */
export function offText(range: CurveRange): string {
	return range.off === undefined ? range.label : `${range.label}: ${range.off}`;
}

/* ---------- what fits ---------- */

/** The gutter the scale's labels sit in, left of the plot, in px: the widest of every range's, so the plot does not
 * move when the range does. */
export function gutterOf(section: CurveSection, hidden: boolean): number {
	const widest = Math.max(0, ...section.ranges.flatMap((r) => r.ys.map((y) => textWidth(scaleText(y, hidden)))));
	return Math.max(40, Math.ceil(widest) + 6);
}

/** The dates printed under the plot at this width, so that no two touch (MA-445's rule, by its own code). */
export function dateLabels(xs: ChartTick[], width: number): { tick: ChartTick; anchor: Anchor }[] {
	const chart = { kind: 'line' as const, value: [], ys: [], xs, dots: [], legend: [], aria: '' };
	return chartLabels(chart, width, 0).xs.flatMap(({ i, anchor }) => {
		const tick = xs[i];
		return tick ? [{ tick, anchor }] : [];
	});
}

/** `textWidth` rounds up so that no label it places touches another; this much of it is what the reading's figures
 * measure at their widest in the house fonts. */
const DRAWN = 0.92;

/** Whether the reading's three figures fit side by side at this width, at the narrow layout's sizes (15 px, the labels
 * and the percentage 13 px), whichever balance is read; if not they stack, one to a row, and nothing jumps as the
 * reading moves. */
export function readsAcross(section: CurveSection, width: number, hidden: boolean): boolean {
	const small = (text: string) => (textWidth(text) * 13) / 12;
	const large = (text: string) => (textWidth(text, true) * 15) / 12;
	const cell = (label: number, values: number[]) => (values.length > 0 ? Math.max(label, ...values) : 0);
	const cells = [
		cell(
			small('Balance') + 14,
			section.points.map((p) => large(figText(p.balance, hidden)))
		),
		cell(
			small(section.putLabel) + 14,
			section.points.flatMap((p) => (p.moneyIn ? [large(figText(p.moneyIn, hidden))] : []))
		),
		cell(
			small('Gain'),
			section.points.flatMap((p) =>
				p.gain ? [large(`${figText(p.gain.fig, hidden)} `) + small(p.gain.pct ?? '')] : []
			)
		)
	].filter((w) => w > 0);
	const words = cells.reduce((sum, w) => sum + w, 0) * DRAWN;
	return words + 10 * (cells.length - 1) + 24 <= width;
}

/** Whether the dots draw small: with less than 11 px to each, full ones would run together. */
export function smallDots(points: number, width: number): boolean {
	return points * 11 > width;
}
