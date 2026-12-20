import { formatMoney } from '#lib/formatting/money.ts';
import { maskedMoney, maskWritten } from '#lib/privacy/mask.ts';
import type { LineChart, RunoffChart } from '#lib/wealth/records.ts';

/** The record sheets' line charts as SVG paths (MA-217, MA-214): points of 0 to 1 across and up, drawn on a box of
 * 100 by 100 that the chart stretches to its width, so the stroke stays even (non-scaling) at every width. */
type Point = readonly [number, number];

const xy = ([x, y]: Point) => `${(x * 100).toFixed(2)} ${((1 - y) * 100).toFixed(2)}`;

/** The line through the points; as steps, each value holds until the next one. */
export function linePath(points: readonly Point[], steps = false): string {
	if (points.length === 0) return '';
	const [first, ...rest] = points;
	if (!first) return '';
	let d = `M${xy(first)}`;
	let prev = first;
	for (const p of rest) {
		if (steps) d += ` L${xy([p[0], prev[1]])}`;
		d += ` L${xy(p)}`;
		prev = p;
	}
	return d;
}

/** The area under the line, down to the axis. */
export function areaPath(points: readonly Point[], steps = false): string {
	const first = points[0];
	const last = points.at(-1);
	if (!first || !last) return '';
	return `${linePath(points, steps)} L${xy([last[0], 0])} L${xy([first[0], 0])} Z`;
}

/** Where a dot's label sits: left of a dot near the right edge, right of one near the left, else centred. */
export function labelSide(x: number): 'al' | 'ar' | '' {
	if (x > 0.85) return 'al';
	if (x < 0.15) return 'ar';
	return '';
}

/* ---------- MA-445: where each label lands, so none prints over another ---------- */

/** A label's box in px: across from the chart box's left edge, down from its top (the axis's dates sit below it). */
export interface Box {
	x0: number;
	x1: number;
	y0: number;
	y1: number;
}

/** The space kept between two labels side by side, in px. */
export const GAP = 4;

/** A character's width in em in the house font at 500 to 700, rounded up so a label is never measured narrower than it
 * draws: a label then drops a neighbour a little early rather than print over it. */
function em(ch: string): number {
	if (/[0-9]/.test(ch)) return 0.64;
	if (/[£₹$€]/.test(ch)) return 0.66;
	if (/[A-Z]/.test(ch)) return 0.76;
	if (/[a-z]/.test(ch)) return 0.6;
	if (ch === ' ') return 0.3;
	if (/[,.:'’]/.test(ch)) return 0.32;
	if (ch === '•') return 0.6;
	return 0.8;
}

/** A label's width in px at the charts' 12 px. */
export function textWidth(text: string, bold = false): number {
	let w = 0;
	for (const ch of text) w += em(ch);
	return w * 12 * (bold ? 1.06 : 1);
}

export type Anchor = 'start' | 'end' | 'mid';

/** A date under the chart (`.mp-chartaxis > span`): 6 px below the box, 16 px tall; the first starts at its place, the
 * last ends at it, any other is centred on it. */
export function axisBox(at: number, anchor: Anchor, text: string, width: number, height: number): Box {
	const w = textWidth(text);
	const x = at * width;
	const x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
	return { x0, x1: x0 + w, y0: height + 6, y1: height + 22 };
}

/** A gridline's label (`.gy4`): 14 px tall, its foot 3 px above its line, at the box's left (or right, `gr`). */
export function scaleBox(at: number, right: boolean, text: string, width: number, height: number): Box {
	const w = textWidth(text);
	const y1 = (1 - at) * height - 3;
	const x0 = right ? width - w : 0;
	return { x0, x1: x0 + w, y0: y1 - 14, y1 };
}

/** A dot's label (`.cl4`), bold, 16 px tall: 10 px above its dot, or 10 px below it (`lo`); its side as `labelSide`. */
export function dotBox(
	x: number,
	y: number,
	side: 'al' | 'ar' | '',
	below: boolean,
	text: string,
	width: number,
	height: number
): Box {
	const w = textWidth(text, true);
	const px = x * width;
	const py = (1 - y) * height;
	let x0: number;
	if (below) x0 = side === 'al' ? px - 6 - w : side === 'ar' ? px - 4 : px;
	else x0 = side === 'al' ? px + 4 - w : side === 'ar' ? px - 4 : px - w / 2;
	const y0 = below ? py + 10 : py - 26;
	return { x0, x1: x0 + w, y0, y1: y0 + 16 };
}

/** Whether two labels print over each other, or sit closer side by side than `gap`. */
export function overlaps(a: Box, b: Box, gap = GAP): boolean {
	return a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 && b.y0 < a.y1;
}

type Chart = LineChart | RunoffChart;
type Dot = Chart['dots'][number];

/** A dot's label as `Money` prints it: its words, then the whole amount, or its mask with amounts hidden. */
export function dotText(d: Dot, hidden: boolean): string {
	const f = d.amount;
	if (!f) return '';
	const body = hidden ? maskedMoney(f.amount, f.currency, true) : formatMoney(f.amount, f.currency, { whole: true });
	return `${d.pre ?? ''}${f.pre ?? ''}${body}${f.post ?? ''}`;
}

/** A gridline's label as printed: its mask with amounts hidden. */
export function scaleText(y: Chart['ys'][number], hidden: boolean): string {
	return hidden && y.amount ? maskWritten(y.label) : y.label;
}

/** The labels a chart prints at one size, each by its index in the chart. */
export interface ChartLabels {
	xs: { i: number; anchor: Anchor }[];
	ys: number[];
	dots: number[];
}

/** Which labels print at this width and height so that no two touch (MA-445). The api places each label by its date
 * or amount alone, knowing nothing of widths; only here is the width known. In order, each kept only if it touches
 * nothing kept before it: the axis's first and last dates; the dots' labels, newest first (so dots on one day print
 * one label, not a pile); the dates between; then the gridlines' labels, whose lines draw whatever happens. A date or
 * a gridline label printed twice with the same words prints once. */
export function chartLabels(chart: Chart, width: number, height: number, hidden = false): ChartLabels {
	const kept: Box[] = [];
	const fits = (b: Box) => !kept.some((k) => overlaps(k, b));
	const out: ChartLabels = { xs: [], ys: [], dots: [] };

	const seen = new Set<string>();
	const xs = chart.xs.flatMap((x, i) => (seen.has(x.label) ? [] : (seen.add(x.label), [i])));
	const anchorOf = (k: number): Anchor => (k === 0 ? 'start' : k === xs.length - 1 ? 'end' : 'mid');
	const placeX = (k: number) => {
		const i = xs[k] ?? 0;
		const x = chart.xs[i];
		if (!x) return;
		const b = axisBox(x.at, anchorOf(k), x.label, width, height);
		// Past the box's edges only the first date may go; any other would print outside the chart.
		if (fits(b) && (k === 0 || (b.x0 >= -0.5 && b.x1 <= width + 0.5))) {
			kept.push(b);
			out.xs.push({ i, anchor: anchorOf(k) });
		}
	};
	placeX(0);
	if (xs.length > 1) placeX(xs.length - 1);

	for (let i = chart.dots.length - 1; i >= 0; i--) {
		const d = chart.dots[i];
		if (!d?.amount) continue;
		const b = dotBox(d.x, d.y, labelSide(d.x), d.below === true, dotText(d, hidden), width, height);
		if (fits(b)) {
			kept.push(b);
			out.dots.push(i);
		}
	}

	for (let k = 1; k < xs.length - 1; k++) placeX(k);
	out.xs.sort((a, b) => a.i - b.i);

	const labels = new Set<string>();
	chart.ys.forEach((y, i) => {
		if (labels.has(y.label)) return;
		labels.add(y.label);
		const b = scaleBox(y.at, chart.scaleRight === true, scaleText(y, hidden), width, height);
		if (fits(b)) {
			kept.push(b);
			out.ys.push(i);
		}
	});
	out.dots.sort((a, b) => a - b);
	return out;
}
