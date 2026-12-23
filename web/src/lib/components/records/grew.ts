import type { GrewPart, GrewPoint, GrewRange, GrewRangeId, GrewSection } from '#lib/wealth/pension.ts';
import type { ChartTick } from '#lib/wealth/records.ts';
import { GAP, scaleText, textWidth, type Anchor } from './chart.ts';
import { stepPoint } from './curve.ts';
import { figText } from './parts.ts';

/** How a pension grew (MA-471; board Web v5 · A pension 1a), laid out in px for the width it has. Every place up and
 * across is the api's: this joins the values on record with a smooth line that never overshoots one, fills what lies
 * under it, and finds which names fit. It works out no amount. */

/** The space over the plot, and under it for the dates. */
export const TOP = 16;
export const FOOT = 28;
/** Under this width the graph is the phone's: shorter, its range switch across. */
export const NARROW = 460;
/** How many steps each line is drawn in, the same at every range so one can move to the next. */
const STEPS = 160;
/** How long the graph takes to move from one range to the next, `--mo-slow`. */
export const MOVE_MS = 520;

/** A height across the graph, 0 to 1 up. */
export type Line = (x: number) => number;

/** A smooth line through the values, wherever they fall in time, that never passes above or below two neighbours
 * (Fritsch and Butland's slopes, as the board draws it for equal months). */
export function smooth(points: readonly { x: number; y: number }[]): Line {
	const ps = points.filter((p, i) => i === 0 || p.x > (points[i - 1]?.x ?? 0));
	const at = (i: number) => ps[i] ?? { x: 0, y: 0 };
	const n = ps.length;
	if (n < 2) return () => at(0).y;
	const run = (i: number) => at(i + 1).x - at(i).x;
	const rise = (i: number) => (at(i + 1).y - at(i).y) / run(i);
	const slope = ps.map((_, i) => {
		if (i === 0) return rise(0);
		if (i === n - 1) return rise(n - 2);
		const [before, after] = [rise(i - 1), rise(i)];
		if (before * after <= 0) return 0;
		const [w0, w1] = [2 * run(i) + run(i - 1), run(i) + 2 * run(i - 1)];
		return (w0 + w1) / (w0 / before + w1 / after);
	});
	return (x) => {
		const j = placeOf(ps, x);
		const h = run(j);
		const t = Math.min(1, Math.max(0, (x - at(j).x) / h));
		const [t2, t3] = [t * t, t * t * t];
		return (
			at(j).y * (2 * t3 - 3 * t2 + 1) +
			h * (slope[j] ?? 0) * (t3 - 2 * t2 + t) +
			at(j + 1).y * (3 * t2 - 2 * t3) +
			h * (slope[j + 1] ?? 0) * (t3 - t2)
		);
	};
}

/** The stretch a place is in, by the index of the point it starts at. */
function placeOf(ps: readonly { x: number }[], x: number): number {
	const next = ps.findIndex((p, i) => i > 0 && x <= p.x);
	return Math.max(0, (next < 0 ? ps.length - 1 : next) - 1);
}

/** A stretch of the graph whose three parts are known: its ends, 0 to 1 across, and the heights along it. */
export interface Told {
	from: number;
	to: number;
	value: number[];
	/** What was there at the start and what was paid in since. */
	paid: number[];
	base: number;
}

export interface Layers {
	value: number[];
	told: Told[];
}

const along = (from: number, to: number, line: Line): number[] =>
	Array.from({ length: STEPS + 1 }, (_, i) => line(from + ((to - from) * i) / STEPS));

/** The line, and the parts under it wherever two values side by side both say what was paid in: never across one that
 * does not (what was paid in is then known only as a total). */
export function layersOf(range: GrewRange): Layers {
	const line = smooth(range.points);
	const told: Told[] = [];
	const base = range.baseY;
	if (base !== undefined) {
		let run: { x: number; y: number }[] = [];
		const close = () => {
			const [first, last] = [run[0], run.at(-1)];
			if (first && last && last.x > first.x) {
				const paid = straight(run);
				told.push({
					from: first.x,
					to: last.x,
					value: along(first.x, last.x, line),
					paid: along(first.x, last.x, paid),
					base
				});
			}
			run = [];
		};
		for (const p of range.points) {
			if (p.paidY === undefined) close();
			else run.push({ x: p.x, y: p.paidY });
		}
		close();
	}
	return { value: along(0, 1, line), told };
}

/** Straight between the days it is known on. */
function straight(ps: readonly { x: number; y: number }[]): Line {
	return (x) => {
		const j = placeOf(ps, x);
		const [a, b] = [ps[j], ps[j + 1]];
		if (!a || !b || b.x === a.x) return a?.y ?? 0;
		return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
	};
}

/** Part of the way from one range's shape to the next's. A stretch with no match in the other stands where it lands. */
export function between(a: Layers, b: Layers, k: number): Layers {
	const mid = (p: number, q: number) => p + (q - p) * k;
	const mids = (p: readonly number[], q: readonly number[]) => q.map((v, i) => mid(p[i] ?? v, v));
	return {
		value: mids(a.value, b.value),
		told:
			a.told.length === b.told.length
				? b.told.map((t, i) => {
						const s = a.told[i] ?? t;
						return {
							from: mid(s.from, t.from),
							to: mid(s.to, t.to),
							value: mids(s.value, t.value),
							paid: mids(s.paid, t.paid),
							base: mid(s.base, t.base)
						};
					})
				: b.told
	};
}

/* ---------- the drawing: px, down from the top ---------- */

export interface Plot {
	/** The plot's own width, and the whole box's height. */
	width: number;
	height: number;
}

/** A place up the plot, 0 to 1, as px down the box. */
export const downTo = (y: number, height: number): number => TOP + (height - TOP - FOOT) * (1 - y);

export interface Shapes {
	value: string;
	base: string;
	paid: string;
	up: string;
	down: string;
	/** The lines on top of what was there and what was paid in. */
	baseLine: string;
	paidLine: string;
}

export function shapesOf(layers: Layers, plot: Plot): Shapes {
	const px = (x: number, y: number) => `${(x * plot.width).toFixed(1)} ${downTo(y, plot.height).toFixed(1)}`;
	const line = (ys: readonly number[], from: number, to: number) =>
		ys.map((y, i) => `${i ? 'L' : 'M'}${px(from + ((to - from) * i) / STEPS, y)}`).join('');
	const out: Shapes = {
		value: line(layers.value, 0, 1),
		base: '',
		paid: '',
		up: '',
		down: '',
		baseLine: '',
		paidLine: ''
	};
	for (const t of layers.told) {
		const area = (top: readonly number[], foot: readonly number[]) =>
			`${line(top, t.from, t.to)}${[...foot]
				.map((y, i) => `L${px(t.from + ((t.to - t.from) * i) / STEPS, y)}`)
				.reverse()
				.join('')}Z`;
		const low = t.value.map((v, i) => Math.min(v, t.paid[i] ?? v));
		const high = t.value.map((v, i) => Math.max(v, t.paid[i] ?? v));
		const ground = low.map((v) => Math.min(v, t.base));
		out.base += area(
			ground,
			ground.map(() => 0)
		);
		out.paid += area(low, ground);
		out.up += area(high, t.paid);
		out.down += area(t.paid, low);
		out.baseLine += line(
			low.map(() => t.base),
			t.from,
			t.to
		);
		out.paidLine += line(t.paid, t.from, t.to);
	}
	return out;
}

/** A name written inside its part, at the graph's newest end. */
export interface Named {
	text: string;
	top: number;
}

const NAME_IN = 14;
/** A name's letters, about 9 px, with 3 px clear of the line over them and the line under. */
const NAME_TALL = 15;
/** `textWidth` rounds up; this much of it is what the house fonts draw. */
const DRAWN = 0.9;

/** The parts' names, each only where it fits clear of the lines over its whole width. */
export function namesOf(layers: Layers, plot: Plot): Named[] {
	const t = layers.told.at(-1);
	if (!t || t.to < 1 || plot.width <= 0) return [];
	const wide = (t.to - t.from) * plot.width;
	const name = (text: string, top: (i: number) => number, foot: (i: number) => number): Named[] => {
		const len = textWidth(text, true) * DRAWN;
		if (len + NAME_IN + 4 > wide) return [];
		const from = Math.floor((STEPS * (wide - NAME_IN - 4 - len)) / wide);
		const to = Math.ceil((STEPS * (wide - NAME_IN)) / wide);
		let [ceiling, floor] = [-Infinity, Infinity];
		for (let i = from; i <= to; i++) {
			ceiling = Math.max(ceiling, downTo(top(i), plot.height));
			floor = Math.min(floor, downTo(foot(i), plot.height));
		}
		return floor - ceiling >= NAME_TALL ? [{ text, top: (ceiling + floor) / 2 }] : [];
	};
	const v = (i: number) => t.value[i] ?? 0;
	const q = (i: number) => t.paid[i] ?? 0;
	return [
		...name(
			'At the start',
			(i) => Math.min(t.base, v(i), q(i)),
			() => 0
		),
		...name(
			'Paid in',
			(i) => Math.min(v(i), q(i)),
			() => t.base
		),
		...name('Growth', v, q)
	];
}

/** The dates under the plot: one at an edge keeps inside it, and none prints against the one before it. */
export function datesOf(xs: readonly ChartTick[], width: number): { label: string; x: number; anchor: Anchor }[] {
	const out: { label: string; x: number; anchor: Anchor }[] = [];
	let taken = -Infinity;
	for (const tick of xs) {
		const w = textWidth(tick.label);
		const x = tick.at * width;
		const anchor: Anchor = x < w / 2 ? 'start' : x > width - w / 2 ? 'end' : 'mid';
		const at = anchor === 'start' ? 0 : anchor === 'end' ? width : x;
		const left = anchor === 'start' ? 0 : anchor === 'end' ? width - w : x - w / 2;
		if (left < taken + GAP) continue;
		out.push({ label: tick.label, x: at, anchor });
		taken = left + w;
	}
	return out;
}

/** The room the scale's labels take at the right, the same at every range so the plot does not move with the range. */
export function gutterOf(section: GrewSection, hidden: boolean): number {
	const widest = Math.max(0, ...section.ranges.flatMap((r) => r.ys.map((y) => textWidth(scaleText(y, hidden)))));
	return Math.max(54, Math.ceil(widest) + 16);
}

/* ---------- the reading ---------- */

/** The range drawn: the one asked for, unless it is off; then the one the api starts on, then the last there is. */
export function rangeOf(section: GrewSection, id: GrewRangeId | undefined): GrewRange | undefined {
	const on = section.ranges.filter((r) => r.off === undefined && r.points.length > 0);
	return on.find((r) => r.id === id) ?? on.find((r) => r.id === section.start) ?? on.at(-1);
}

/** The value the keys move to: an arrow the next one along, Page Up and Page Down a year of months, Home and End the
 * ends. Undefined for any other key. */
export function keyPoint(index: number, key: string, points: number): number | undefined {
	if (key === 'PageUp') return Math.min(points - 1, index + 12);
	if (key === 'PageDown') return Math.max(0, index - 12);
	return stepPoint(index, key, points);
}

/** Why a range is struck, as it is said: "3Y: the first value on record is Mon 6 Jan 2025". */
export const offText = (range: GrewRange): string =>
	range.off === undefined ? range.label : `${range.label}: ${range.off}`;

/** The three figures under the graph: those of the value being read, or, where it says none, the newest value's, so
 * nothing under the graph jumps. */
export function partsAt(range: GrewRange, reading: GrewPoint | undefined): readonly GrewPart[] {
	if (reading?.parts && reading.parts.length > 0) return reading.parts;
	return range.points.at(-1)?.parts ?? [];
}

/** A value as it is spoken: its day, what it was worth and its three parts; with amounts hidden, the day and where it
 * was read. */
export function pointSaid(point: GrewPoint, hidden: boolean): string {
	if (hidden) return `${point.label}, amount hidden, ${point.note}`;
	const parts = (point.parts ?? []).map((p) => {
		const fig = { ...p.fig, pre: p.fig.pre?.startsWith('≈') ? 'about ' : '' };
		return `${p.label.charAt(0).toLowerCase()}${p.label.slice(1)} ${figText(fig, false)}`;
	});
	return [`${point.label}, ${figText(point.fig, false)} ${point.note}`, ...parts].join('; ');
}

/** Whether the reading over the graph needs a second line at this width, whichever value is read: it then has the room
 * from the start, so nothing under it moves. */
export function readsTall(range: GrewRange, width: number, hidden: boolean): boolean {
	const row = (large: string, small: string) =>
		(textWidth(large, true) * 26 + textWidth(small) * 14) * (DRAWN / 12) + 10 > width;
	const change = range.change ? `${figText(range.change, hidden)} ${range.word ?? ''}` : '';
	const said = range.said.map((b) => (b.fig ? figText(b.fig, hidden) : (b.text ?? ''))).join('');
	return row(change, said) || range.points.some((p) => row(figText(p.fig, hidden), p.note));
}
