/** How much of an island a flat picture covers (MA-503). Each picture has its own shape, so what its front covers, how wide
 * and high it is and where its highest point is are counted once off the drawing itself, by day, large and small apart, and
 * every size on the drawn islands is worked out from that. Pure: the same answer on a page and in a test. */
import { flatOf } from '#lib/pictures/flat/pictures.ts';
import { shownOf } from '#lib/pictures/tone.ts';
import type { Look, What } from '#lib/pictures/types.ts';
import { type Matrix, matrixOf, moved, type Point, ringsOf, times } from './outline.ts';
import type { Shape } from './pen.ts';

export interface Front {
	/** From its left edge to its right one, from the middle of its box, and how high it stands, in the drawing's units. */
	x0: number;
	x1: number;
	w: number;
	h: number;
	/** What it covers, in square units. */
	area: number;
	/** Where its highest point is, from the middle of its box. */
	peak: number;
}

/** It is counted in squares this many to a unit, on a sheet of this many units either way, its foot this far down. */
const FINE = 1.3;
const SHEET = 150;
const FOOT = 130;
const SIDE = Math.round(SHEET * FINE);

type Sheet = Uint8Array<ArrayBuffer>;

const rowsOf = (from: number, to: number): [first: number, last: number] => [
	Math.max(0, Math.ceil(from - 0.5)),
	Math.min(SIDE - 1, Math.floor(to - 0.5))
];

/** Fills rings drawn together: a square is in when its middle is, as a page fills by default. */
function fill(sheet: Sheet, rings: readonly (readonly Point[])[]): void {
	const crossings = new Map<number, { x: number; way: 1 | -1 }[]>();
	for (const ring of rings)
		ring.forEach((a, i) => {
			const b = ring[(i + 1) % ring.length] ?? a;
			const [top, low] = a[1] < b[1] ? [a, b] : [b, a];
			const [first, last] = rowsOf(top[1], low[1]);
			for (let y = first; y <= last; y++) {
				const x = top[0] + ((low[0] - top[0]) * (y + 0.5 - top[1])) / (low[1] - top[1] || 1);
				const row = crossings.get(y) ?? [];
				row.push({ x, way: top === a ? 1 : -1 });
				crossings.set(y, row);
			}
		});
	for (const [y, row] of crossings) {
		row.sort((a, b) => a.x - b.x);
		let round = 0;
		row.forEach(({ x, way }, i) => {
			round += way;
			const next = row[i + 1];
			if (!round || !next) return;
			const [first, last] = rowsOf(x, next.x);
			if (last >= first) sheet.fill(1, y * SIDE + first, y * SIDE + last + 1);
		});
	}
}

/** A line as wide as its stroke, round at its ends and corners: every square whose middle is that near. */
function stroke(sheet: Sheet, points: readonly Point[], wide: number): void {
	const near = wide / 2;
	points.slice(1).forEach((b, i) => {
		const a = points[i] ?? b;
		const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
		const long = dx * dx + dy * dy || 1;
		const [top, low] = rowsOf(Math.min(a[1], b[1]) - near, Math.max(a[1], b[1]) + near);
		const [left, right] = rowsOf(Math.min(a[0], b[0]) - near, Math.max(a[0], b[0]) + near);
		for (let y = top; y <= low; y++)
			for (let x = left; x <= right; x++) {
				const [px, py] = [x + 0.5 - a[0], y + 0.5 - a[1]];
				const along = Math.max(0, Math.min(1, (px * dx + py * dy) / long));
				if (Math.hypot(px - along * dx, py - along * dy) <= near) sheet[y * SIDE + x] = 1;
			}
	});
}

function put(sheet: Sheet, shapes: readonly Shape[], m: Matrix): void {
	for (const shape of shapes) {
		const { at, kids } = shape;
		if (shape.tag === 'g') {
			put(sheet, kids, times(m, matrixOf(String(at.transform ?? ''))));
			continue;
		}
		const rings = ringsOf(shape).map(({ points, shut }) => ({ points: points.map((p) => moved(m, p)), shut }));
		if (at.fill !== 'none')
			fill(
				sheet,
				rings.map((r) => r.points)
			);
		if (!at.stroke) continue;
		const wide = Number(at['stroke-width']) * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
		for (const { points, shut } of rings) stroke(sheet, shut ? [...points, ...points.slice(0, 1)] : points, wide);
	}
}

/** What these shapes cover, their foot at 0,0 and up less than 0. */
export function measured(shapes: readonly Shape[]): Front {
	const sheet = new Uint8Array(SIDE * SIDE);
	const middle = SHEET / 2;
	put(sheet, shapes, [FINE, 0, 0, FINE, middle * FINE, FOOT * FINE]);
	let [count, left, right, top] = [0, SIDE, 0, SIDE];
	sheet.forEach((on, i) => {
		if (!on) return;
		const x = i % SIDE;
		count++;
		left = Math.min(left, x);
		right = Math.max(right, x);
		top = Math.min(top, Math.floor(i / SIDE));
	});
	if (!count) return { x0: 0, x1: 1, w: 1, h: 1, area: 1, peak: 0 };
	// its highest point is the middle of its top twentieth, so that a chimney is not missed for one corner of it
	const crown = top + Math.max(2, Math.round((FOOT * FINE - top) * 0.05));
	let [sum, high] = [0, 0];
	sheet.subarray(0, crown * SIDE).forEach((on, i) => {
		if (!on) return;
		sum += i % SIDE;
		high++;
	});
	const [x0, x1] = [left / FINE - middle, (right + 1) / FINE - middle];
	return {
		x0,
		x1,
		w: Math.max(1, x1 - x0),
		h: FOOT - top / FINE,
		area: count / FINE ** 2,
		peak: sum / high / FINE - middle
	};
}

/** Where the highest point of these shapes is: no more than a walk round their corners, for what flies over a picture. */
export function topOf(shapes: readonly Shape[]): Pick<Front, 'h' | 'peak'> {
	const corners: Point[] = [];
	const walk = (list: readonly Shape[], m: Matrix): void => {
		for (const shape of list)
			if (shape.tag === 'g') walk(shape.kids, times(m, matrixOf(String(shape.at.transform ?? ''))));
			else for (const { points } of ringsOf(shape)) corners.push(...points.map((p) => moved(m, p)));
	};
	walk(shapes, [1, 0, 0, 1, 0, 0]);
	const top = corners.reduce((least, [, y]) => Math.min(least, y), 0);
	const crown = corners.filter(([, y]) => y <= top * 0.95);
	return { h: -top, peak: crown.reduce((sum, [x]) => sum + x, 0) / (crown.length || 1) };
}

const known = new Map<string, Front>();

/** A picture's front as it is drawn, large or small; counted the first time it is asked for. Of how its record stands it
 * takes what is part of the thing itself: how far its walls are up, a medal for its term, a padlock. The frame of what it
 * fell by and the flag of a day that is near are not counted: they go over a thing that keeps its size. */
export function frontOf(what: What, o: Look, small = false): Front {
	const look = { country: o.country, form: o.form, full: shownOf(what, o), lock: o.lock };
	const key = JSON.stringify([what, look, small]);
	const there = known.get(key);
	if (there) return there;
	const front = measured(flatOf(what, { ...look, night: false, small }));
	known.set(key, front);
	return front;
}
