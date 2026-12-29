/** The shape of a statement's wave (MA-496, 1d), cut from paper like the range. In its own units: 0 to 1000 across is the
 * day it came to the last of its days, 0 is its crest and 560 the water. It is stretched to its days and its height, so
 * the one shape serves every statement. */
type Point = readonly [x: number, y: number];

/** Where the drawing lies in those units: left, top, width, height. */
export const BOX = { x: -330, y: -60, width: 1400, height: 640 } as const;
export const WATER = 560;

/** Its back, from the water up over the crest to the lip; and its hollow, from the water up to the same lip. */
const BACK: readonly Point[] = [
	[-310, 572],
	[-214, 560],
	[-158, 330],
	[-100, 150],
	[-66, 48],
	[-22, 2],
	[60, 0],
	[260, -6],
	[480, -2],
	[640, 14],
	[800, 32],
	[935, 92],
	[992, 226]
];
const HOLLOW: readonly Point[] = [
	[1016, 572],
	[838, 566],
	[704, 506],
	[668, 402],
	[634, 302],
	[660, 214],
	[742, 180],
	[792, 160],
	[836, 156],
	[874, 160],
	[926, 168],
	[968, 190],
	[992, 226]
];

const f = (n: number): number => Math.round(n * 10) / 10;
const pair = (x: number, y: number): string => `${String(f(x))} ${String(f(y))}`;

function curve(points: readonly Point[]): string {
	let d = '';
	for (let i = 1; i < points.length; i += 3)
		d += `C${points
			.slice(i, i + 3)
			.map(([x, y]) => pair(x, y))
			.join(' ')}`;
	return d;
}

/** One sheet of it: `k` 0 is the whole wave, 1 only its hollow's edge. */
export function sheet(k: number): string {
	const outer = BACK.map(([x, y], i): Point => {
		const [hx, hy] = HOLLOW[i] ?? [x, y];
		return [x + (hx - x) * k, y + (hy - y) * k];
	});
	const [x, y] = outer[0] ?? [0, 0];
	return `M${pair(x, y)}${curve(outer)}${curve(HOLLOW.toReversed())}Z`;
}
export const SHEETS: readonly string[] = [0, 0.13, 0.26, 0.37, 0.5, 0.61, 0.74, 0.87].map(sheet);

/** A point of the back, the way down into the wave from it, and the way along. */
interface Lip {
	x: number;
	y: number;
	in: Point;
	along: Point;
}

const LIP: readonly Lip[] = (() => {
	const out: Lip[] = [];
	for (let piece = 0; piece < 4; piece++)
		for (let q = 0; q < 30; q++) {
			const t = q / 30;
			const u = 1 - t;
			const at = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
			const by = [-3 * u * u, 3 * u * u - 6 * u * t, 6 * u * t - 3 * t * t, 3 * t * t];
			let [x, y, dx, dy] = [0, 0, 0, 0];
			BACK.slice(piece * 3, piece * 3 + 4).forEach(([px, py], i) => {
				x += px * (at[i] ?? 0);
				y += py * (at[i] ?? 0);
				dx += px * (by[i] ?? 0);
				dy += py * (by[i] ?? 0);
			});
			const long = Math.hypot(dx, dy) || 1;
			out.push({ x, y, in: [-dy / long, dx / long], along: [dx / long, dy / long] });
		}
	out.push({ x: 992, y: 226, in: [-1, 0], along: [0, 1] });
	return out;
})();

/** Its height at a place along it, and how it slopes there: what the boat rides on. */
export function crest(x: number): { y: number; slope: number } {
	let i = 1;
	while (i < LIP.length - 1 && (LIP[i]?.x ?? 0) < x) i++;
	const a = LIP[i - 1];
	const b = LIP[i];
	if (!a || !b) return { y: WATER, slope: 0 };
	const k = Math.max(0, Math.min(1, (x - a.x) / Math.max(1e-6, b.x - a.x)));
	return { y: a.y + (b.y - a.y) * k, slope: (b.y - a.y) / Math.max(1e-6, b.x - a.x) };
}

/** Its foam: a strip cut along the crest, with fingers that grow towards the lip. */
export const FOAM: string = (() => {
	const lip = LIP.slice(34);
	const end = lip.length - 1;
	const FINGERS = 17;
	const at = (s: number): { x: number; y: number; p: Lip } => {
		const p = lip[Math.min(end, Math.round(s * end))] ?? { x: 0, y: 0, in: [0, 0], along: [0, 0] };
		const thin = s > 0.86 ? 1 - (s - 0.86) * 5.4 : 1;
		const deep = 16 + 46 * Math.sin(Math.min(1, s * 1.05) * Math.PI * 0.62) * thin;
		return { x: p.x + p.in[0] * deep, y: p.y + p.in[1] * deep, p };
	};
	let d = lip
		.filter((_, i) => i % 2 === 0)
		.map((p, i) => `${i ? 'L' : 'M'}${pair(p.x, p.y)}`)
		.join('');
	let was: Point = [lip[end]?.x ?? 0, lip[end]?.y ?? 0];
	for (let i = FINGERS - 1; i >= 0; i--) {
		const s = i / FINGERS;
		const foot = at(s);
		const mid = at(s + 0.5 / FINGERS);
		const [ix, iy] = mid.p.in;
		const [ax, ay] = mid.p.along;
		const long = 14 + 64 * s ** 2.2;
		const tip: Point = [mid.x + ix * long + ax * long * 0.34, mid.y + iy * long + ay * long * 0.34];
		d += `Q${pair((was[0] + tip[0]) / 2 + ax * 9, (was[1] + tip[1]) / 2 + ay * 9)} ${pair(...tip)}`;
		d += `Q${pair((foot.x + tip[0]) / 2 + ax * 12, (foot.y + tip[1]) / 2 + ay * 12)} ${pair(foot.x, foot.y)}`;
		was = [foot.x, foot.y];
	}
	return `${d}Z`;
})();

/** Drops off its lip: where, and how large. */
export const SPRAY: readonly (readonly [number, number, number])[] = [
	[1014, 206, 9],
	[1036, 246, 6],
	[1012, 262, 5],
	[968, 60, 7],
	[1000, 104, 6],
	[884, 14, 5],
	[1046, 196, 4]
];

/** The one that has not come: a hump at three heights, for how high it will be is not known. */
export const HUMPS: readonly string[] = [0.34, 0.56, 0.8].map((k) => {
	const y = String(f(566 - WATER * k));
	return `M-240 572C-40 566 60 ${y} 470 ${y}S960 566 1160 572Z`;
});
