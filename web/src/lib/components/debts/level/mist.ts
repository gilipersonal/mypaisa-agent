/** Paper mist, cut in strips with round ends (MA-496, 1d): it lies wherever nothing is on record. Two papers, one on the
 * other, and always the same cut for the same place. */

export interface Mist {
	x: number;
	y: number;
	w: number;
	h: number;
	/** The strips behind, and the ones in front. */
	back: string;
	front: string;
}

const LONG = [0.3, 0.86, 0.5, 1, 0.66, 0.92, 0.4, 0.8] as const;
const one = (n: number) => Math.round(n * 10) / 10;
const long = (i: number) => LONG[i % LONG.length] ?? 0.5;

/** A bank that comes in from the left edge: strips of `s` px, each as long as it likes. */
export function bank(x: number, y: number, w: number, h: number, s: number, seed: number): Mist {
	const strip = (r: number, t: number) =>
		`M-40 ${String(one(t))} H${String(one(r - s / 2))} a${String(s / 2)} ${String(s / 2)} 0 0 1 0 ${String(s)} H-40 Z`;
	const back: string[] = [];
	const front: string[] = [];
	for (let k = 0; k < Math.ceil(h / s); k++) {
		back.push(strip(w * (0.62 + 0.38 * long(k + seed)), k * s));
		front.push(strip(w * (0.5 + 0.38 * long(k * 3 + seed + 2)), k * s + s * 0.42));
	}
	return { x, y, w: Math.max(0, w), h: Math.max(0, h) + s, back: back.join(' '), front: front.join(' ') };
}

/** Where each strip along the path begins and ends, and how far down it lies. */
const VEIL = [
	[0.08, 0.62, 0],
	[0.3, 0.98, 0.72],
	[0, 0.44, 1.5],
	[0.5, 0.9, 1.9]
] as const;

/** Four strips that lie along the path: how it comes down is not on record. */
export function veil(xa: number, xb: number, y: number, s: number): Mist {
	const w = Math.max(0, xb - xa);
	const r = one(s / 2);
	const cut = VEIL.map(([a, b, down]) => {
		const len = one(Math.max(1, w * (b - a) - s));
		const end = (to: number) => `a${String(r)} ${String(r)} 0 0 1 0 ${String(to)}`;
		return `M${String(one(w * a + s / 2))} ${String(one(down * s))} h${String(len)} ${end(2 * r)} h${String(-len)} ${end(-2 * r)} Z`;
	});
	const every = (odd: number) => cut.filter((_, i) => i % 2 === odd).join(' ');
	return { x: xa, y, w, h: s * 3, back: every(0), front: every(1) };
}
