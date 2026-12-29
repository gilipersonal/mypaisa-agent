/** Where a loan is cleared at once its sheet ends in a cliff (MA-496, 1d): torn down through every sheet that ends in that
 * month, not cut with a knife. The tear is one line for all of them, inside the one month in which the paper comes down, so
 * that the height at each month is still the figure; behind it a few leaves of the same paper show their torn edges. */
import { clamp, mix } from '#lib/world/ring.ts';
import { pt, scatter, type Pt } from './paper.ts';

export interface Cliff {
	/** From the last month that stands, at its height, to the month it is gone, at what is left then. */
	from: Pt;
	to: Pt;
	seed: number;
}
/** A line of steps from the top to the foot, each a little further out than the one over it. */
export type Tear = readonly Pt[];

/** Paper this high or higher has a torn face, if it comes down this steeply. */
const HIGH = 10;
const STEEP = 1.2;
export const isCliff = ({ from, to }: Pick<Cliff, 'from' | 'to'>): boolean =>
	to[1] - from[1] > HIGH && (to[1] - from[1]) / Math.max(1, to[0] - from[0]) > STEEP;

export function tearOf({ from, to, seed }: Cliff): Tear {
	const R = scatter(seed);
	const [x1, y1] = from;
	const [x2, y2] = to;
	const wide = x2 - x1;
	const rough = clamp(wide * 0.3, 0.6, 3);
	const line: Pt[] = [from];
	let out = 0;
	for (let y = y1 + 2 + 4 * R(), i = 0; y < y2 - 2.5; y += 3 + 6.5 * R(), i++) {
		const straight = mix(x1, x2, (y - y1) / (y2 - y1));
		// now and then a ledge: it steps out, and the next ones stand under it
		out = i % 3 === 2 ? rough * (0.5 + 0.6 * R()) : out * 0.5 - rough * 0.5 * R();
		line.push([clamp(straight + out, x1 + 0.4, x2 - 0.2), y]);
	}
	line.push(to);
	return line;
}

/** The x of the tear at a height. */
export function tornAt(line: Tear, y: number): number {
	const last = line.at(-1) ?? [0, 0];
	for (let i = 1; i < line.length; i++) {
		const a = line[i - 1] ?? last;
		const b = line[i] ?? last;
		if (y <= b[1]) return mix(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1));
	}
	return last[0];
}

/** The part of it that is one sheet's own, from its top to its foot. */
export function faceOf(line: Tear, top: number, foot: number): Pt[] {
	return [
		[tornAt(line, top), top],
		...line.filter(([, y]) => y > top + 0.4 && y < foot - 0.4),
		[tornAt(line, foot), foot]
	];
}

/** The leaves behind the torn edge of a sheet, the furthest in first: each is the paper from its own tear to the edge. */
export function leavesOf(face: readonly Pt[], seed: number, big: boolean): string[] {
	const [first, last] = [face[0], face.at(-1)];
	if (!first || !last || last[1] - first[1] < (big ? 26 : 20)) return [];
	const steps = big ? [25, 15, 7] : [15, 9, 4.5];
	return steps.map((deep, n) => {
		const R = scatter(seed + n * 101);
		const inner: Pt[] = [];
		for (let y = last[1]; y > first[1]; y -= 4 + 9 * R()) inner.push([tornAt(face, y) - deep * (0.62 + 0.62 * R()), y]);
		inner.push([first[0] - deep * (0.7 + 0.5 * R()), first[1]]);
		return `M${[...face, ...inner].map(([x, y]) => pt(x, y)).join(' L')}`;
	});
}
