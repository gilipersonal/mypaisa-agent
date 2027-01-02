/** The outline of a drawing as points (MA-503), so that what it covers can be counted without a page: a path, a box or an
 * oval becomes rings of short straight lines. */
import type { Shape } from './pen.ts';

export type Point = readonly [x: number, y: number];
/** Moves a drawing's own point to where its groups put it: [a c e; b d f], as SVG writes a matrix. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/** How many straight lines stand for a curve, and for a whole turn. */
const CURVE = 12;
const TURN = 40;
const RAD = Math.PI / 180;

const num = (value: string | number | undefined): number => Number(value ?? 0);

export function times(m: Matrix, n: Matrix): Matrix {
	return [
		m[0] * n[0] + m[2] * n[1],
		m[1] * n[0] + m[3] * n[1],
		m[0] * n[2] + m[2] * n[3],
		m[1] * n[2] + m[3] * n[3],
		m[0] * n[4] + m[2] * n[5] + m[4],
		m[1] * n[4] + m[3] * n[5] + m[5]
	];
}
export const moved = (m: Matrix, [x, y]: Point): Point => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

const numbers = (text: string): number[] => (text.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) ?? []).map(Number);

const MOVES: Record<string, (v: readonly number[]) => Matrix> = {
	translate: ([x = 0, y = 0]) => [1, 0, 0, 1, x, y],
	scale: ([x = 1, y = x]) => [x, 0, 0, y, 0, 0],
	rotate: ([turn = 0]) => {
		const [c, s] = [Math.cos(turn * RAD), Math.sin(turn * RAD)];
		return [c, s, -s, c, 0, 0];
	},
	matrix: ([a = 1, b = 0, c = 0, d = 1, e = 0, f = 0]) => [a, b, c, d, e, f]
};
/** A group's transform. One in words it does not know is an error, never a drawing measured wrong. */
export function matrixOf(transform: string): Matrix {
	let all: Matrix = [1, 0, 0, 1, 0, 0];
	for (const [, name = '', inside = ''] of transform.matchAll(/(\w+)\(([^)]*)\)/g)) {
		const move = MOVES[name];
		if (!move) throw new Error(`a transform nobody can measure: ${name}`);
		all = times(all, move(numbers(inside)));
	}
	return all;
}

/** An arc as SVG gives it, from one end to the other, worked out as its specification says (F.6.5). */
function arc(from: Point, v: readonly number[], to: Point): Point[] {
	const [wide = 0, high = 0, lean = 0, large = 0, sweep = 0] = v;
	const [c, s] = [Math.cos(lean * RAD), Math.sin(lean * RAD)];
	const [dx, dy] = [(from[0] - to[0]) / 2, (from[1] - to[1]) / 2];
	const [x, y] = [c * dx + s * dy, c * dy - s * dx];
	let [rx, ry] = [Math.abs(wide), Math.abs(high)];
	if (!rx || !ry || (!dx && !dy)) return [to];
	const over = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2);
	if (over > 1) [rx, ry] = [rx * over, ry * over];
	const [p, q] = [(x * ry) ** 2, (y * rx) ** 2];
	const far = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - p - q) / (p + q)));
	const [mx, my] = [(far * rx * y) / ry, (-far * ry * x) / rx];
	const start = Math.atan2((y - my) / ry, (x - mx) / rx);
	let round = Math.atan2((-y - my) / ry, (-x - mx) / rx) - start;
	if (sweep && round < 0) round += 2 * Math.PI;
	if (!sweep && round > 0) round -= 2 * Math.PI;
	const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
	return Array.from({ length: CURVE }, (_, i): Point => {
		const at = start + (round * (i + 1)) / CURVE;
		const [ox, oy] = [mx + rx * Math.cos(at), my + ry * Math.sin(at)];
		return [c * ox - s * oy + middle[0], s * ox + c * oy + middle[1]];
	});
}
/** A curve through its own points, by going halfway between them again and again. */
function curve(points: readonly Point[]): Point[] {
	return Array.from({ length: CURVE }, (_, i): Point => {
		const t = (i + 1) / CURVE;
		let on = points;
		while (on.length > 1)
			on = on.slice(1).map((b, k): Point => {
				const a = on[k] ?? b;
				return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
			});
		return on[0] ?? [0, 0];
	});
}

/** How many numbers each of a path's letters takes. */
const TAKES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, S: 4, A: 7 };

interface Ring {
	points: Point[];
	/** Whether its end was joined to its beginning. */
	shut: boolean;
}

/** A path's rings. A letter it does not know is an error, never a drawing measured wrong. */
function pathRings(d: string): Ring[] {
	const rings: Ring[] = [];
	let at: Point = [0, 0];
	/** Where the last curve leant on, for one that goes on from it. */
	let lean: Point | null = null;
	for (const [, letter = '', inside = ''] of d.matchAll(/([a-df-z])([^a-df-z]*)/gi)) {
		const ring = rings.at(-1);
		if (letter.toUpperCase() === 'Z') {
			if (ring) {
				ring.shut = true;
				at = ring.points[0] ?? at;
			}
			continue;
		}
		const takes = TAKES[letter.toUpperCase()];
		if (!takes) throw new Error(`a path nobody can measure: ${letter}`);
		const own = letter !== letter.toUpperCase();
		const all = numbers(inside);
		for (let i = 0; i < all.length; i += takes) {
			const v = all.slice(i, i + takes);
			const from = at;
			const put = (k: number): Point => [(v[k] ?? 0) + (own ? from[0] : 0), (v[k + 1] ?? 0) + (own ? from[1] : 0)];
			const name = letter.toUpperCase();
			const last = put(takes - 2);
			if (name === 'M' && i === 0) {
				rings.push({ points: [last], shut: false });
				at = last;
				lean = null;
				continue;
			}
			// what goes on after an end begins again where it was shut
			if (rings.at(-1)?.shut !== false) rings.push({ points: [at], shut: false });
			const points = rings.at(-1)?.points ?? [];
			let more: Point[] = [last];
			let leans: Point | null = null;
			if (name === 'H') more = [[put(0)[0], from[1]]];
			else if (name === 'V') more = [[from[0], (v[0] ?? 0) + (own ? from[1] : 0)]];
			else if (name === 'Q') more = curve([from, put(0), last]);
			else if (name === 'C') {
				leans = put(2);
				more = curve([from, put(0), leans, last]);
			} else if (name === 'S') {
				const first: Point = lean ? [2 * from[0] - lean[0], 2 * from[1] - lean[1]] : from;
				leans = put(0);
				more = curve([from, first, leans, last]);
			} else if (name === 'A') more = arc(from, v, last);
			points.push(...more);
			at = more.at(-1) ?? at;
			lean = leans;
		}
	}
	return rings;
}

/** A shape's own rings, before its groups move it; none for what is no outline. */
export function ringsOf({ tag, at }: Shape): Ring[] {
	if (tag === 'path') return pathRings(String(at.d));
	if (tag === 'rect') {
		const [x, y, w, h] = [num(at.x), num(at.y), num(at.width), num(at.height)];
		return [{ points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], shut: true }]; // prettier-ignore
	}
	if (tag !== 'ellipse') return [];
	const [x, y, rx, ry] = [num(at.cx), num(at.cy), num(at.rx), num(at.ry)];
	const points = Array.from({ length: TURN }, (_, i): Point => {
		const turn = (2 * Math.PI * i) / TURN;
		return [x + rx * Math.cos(turn), y + ry * Math.sin(turn)];
	});
	return [{ points, shut: true }];
}
