/** What stands round the paper range and for nothing on it (MA-496, 1d), as path strings: rings of paper round the sun,
 * two pale ranges in haze, a bank of cloud, the sea with the sun's road over it, and the ground with its ticks. */
import type { MonthNo } from '../parts.ts';
import { pick, type Lay } from './lay.ts';
import { pt, scatter, seedOf } from './paper.ts';
import { mix } from '#lib/world/ring.ts';

const r1 = (a: number): number => Math.round(a * 10) / 10;
const dot = (x: number, y: number, r: number): string =>
	`M${pt(x - r, y)}a${String(r)} ${String(r)} 0 1 0 ${String(2 * r)} 0a${String(r)} ${String(r)} 0 1 0 ${String(-2 * r)} 0`;

/** The rings, the largest first: how far each is from the sky's colour to the sun's, `two` past the middle of it. */
export function ringsOf({ sun, sunX }: Lay): { r: number; two: boolean; p: number }[] {
	const sizes = [2.1, 3.5, 5.4, 8, 11.6, 16.6].filter((q) => q * sun < sunX + 90).reverse();
	return sizes.map((q, i) => {
		const p = (i + 1) / sizes.length;
		const two = p > 0.55;
		return { r: r1(q * sun), two, p: r1(two ? ((p - 0.55) / 0.45) * 100 : (p / 0.55) * 100) };
	});
}

export function starsOf({ width, ground, big }: Lay): string {
	const R = scatter(seedOf('air') + Math.round(width / 50));
	let d = '';
	for (let i = 0; i < (big ? 26 : 14); i++) d += dot(width * R(), 8 + ground * 0.5 * R(), r1(0.7 + R() * 0.9));
	return d;
}

/** How far a pale range runs on at either side, so that it can slide. */
export const OVER = 70;
export interface Hills {
	id: 'a' | 'b';
	/** How far it slides over the whole walk. */
	slide: number;
	line: string;
	faces: string;
	/** How high the haze stands in it. */
	haze: number;
}
/** Pale enough that nobody reads a height in them. */
export function hillsOf(lay: Lay): Hills[] {
	const { ground, tall, left, shore, sunX, sun, big } = lay;
	const cut = (id: Hills['id'], high: number, wide: number, slide: number, peak: number, stop: number): Hills => {
		const R = scatter(seedOf(`far${id}`) + 3);
		const end = OVER + mix(left, sunX - sun * 1.5, stop / 0.94);
		const at = OVER + left + (shore - left) * (peak + 0.12);
		const env = (x: number): number =>
			x < at ? mix(0.62, 1, Math.max(0, x) / at) : Math.max(0, 1 - Math.pow((x - at) / (end - at), 1.5));
		const pts: [number, number][] = [[-20, ground]];
		for (let x = -20, up = true; x < end; up = !up) {
			const h = tall * high * env(x) * (up ? 0.72 + 0.28 * R() : 0.4 + 0.16 * R());
			pts.push([x, ground - Math.max(1, h)]);
			x += (big ? 84 : 58) * wide * (0.6 + 0.8 * R());
		}
		pts.push([end + 30, ground]);
		let faces = '';
		for (let i = 1; i < pts.length - 1; i += 2) {
			const [px, py] = pts[i] ?? [0, 0];
			const [vx, vy] = pts[i + 1] ?? [0, 0];
			const h = ground - py;
			const dx = vx - px;
			faces +=
				`M${pt(px, py)} L${pt(vx, vy)} L${pt(vx + dx * 0.25, ground)} L${pt(px + dx * 0.05, ground)}` +
				` L${pt(px + dx * 0.24, py + h * 0.62)} L${pt(px - dx * 0.08, py + h * 0.36)} L${pt(px + dx * 0.14, py + h * 0.16)} Z`;
		}
		return { id, slide, line: `M${pts.map(([x, y]) => pt(x, y)).join(' L')} Z`, faces, haze: r1(tall * high * 0.8) };
	};
	return [cut('a', 0.86, 1.15, 5, 0.5, 0.94), cut('b', 0.6, 0.86, 9, 0.42, 0.86)];
}

/** Two banks cut as strips, low over the water. */
export function cloudsOf({ width, ground, tall, big }: Lay): string {
	const c = big ? 1 : 0.6;
	const u = 7 * c;
	const strip = (x: number, y: number, w: number): string => {
		const end = (way: 1 | -1): string => `a${String(u)} ${String(u)} 0 0 1 0 ${String(r1(way * 2 * u))}`;
		return `M${pt(x, y)}h${String(r1(w))}${end(1)}h${String(r1(-w))}${end(-1)}Z`;
	};
	const bank = (at: number, high: number, w: number): string => {
		const x = at * width;
		const y = ground - tall * high;
		return (
			strip(x, y, w * 0.5 * c) +
			strip(x - 34 * c, y + 2 * u - 1, w * c) +
			strip(x + 22 * c, y + 4 * u - 2, w * 0.62 * c)
		);
	};
	return bank(0.69, 0.92, 118) + bank(0.9, 0.7, 92);
}

export interface Sea {
	/** It begins under the shore's edge. */
	from: number;
	deep: number;
	waves: string[];
	/** Strokes of light under the sun, about its middle. */
	road: string;
}
export function seaOf({ width, height, ground, land, shore, sun }: Lay): Sea {
	const deep = height - ground;
	const wave = (part: number, w: number, off: number): string => {
		let d = `M${pt(-off, land * part)}`;
		for (let x = -off; x < width + w; x += w) d += ` q${String(w / 2)} ${String(r1(-w / 4.4))} ${String(w)} 0`;
		return `${d} V${String(deep + 4)} H${String(-off)} Z`;
	};
	const R = scatter(seedOf('road') + Math.round(width / 50));
	let road = '';
	for (let y = 4.3, i = 0; y < deep - 2; y += 6.4 + i * 0.9, i++) {
		const w = sun * (1.5 - 0.95 * Math.min(1, y / land) + 0.34 * (R() - 0.5));
		const x = (R() - 0.5) * sun * 0.4 * Math.min(1, y / 18);
		road += `M${pt(x - w / 2 + 1.3, y)}h${String(r1(w - 2.6))}`;
	}
	return {
		from: Math.max(0, Math.floor(shore - 40)),
		deep,
		waves: [wave(0.24, 24, 5), wave(0.5, 30, 16), wave(0.78, 36, 2)],
		road
	};
}

/** The ground is a page of plain paper, so that a year can be read on it; it stops at the shore in a torn edge. */
export function groundOf({ height, ground, land, shore }: Lay): { body: string; dune: string; edge: string } {
	const x = shore + 7;
	const y = ground + land * 0.78;
	const deep = height - ground;
	const g = String(ground);
	return {
		body: `M-2 ${g} L${pt(x - 1, ground)} q-7 7 -2 14 t-6 15 t-3 ${String(r1(deep - 29))} L-2 ${String(height)} Z`,
		dune:
			`M-4 ${String(r1(y + 3))} C${pt(shore * 0.2, y - 9)} ${pt(shore * 0.36, y + 9)} ${pt(shore * 0.56, y + 1)}` +
			` S${pt(shore * 0.86, y - 6)} ${pt(x + 20, y + 8)} V${String(height)} H-4 Z`,
		edge: `M-2 ${g} L${pt(x - 1, ground)}`
	};
}

/** A tick where each year begins, every fifth one longer. */
export function ticksOf(x: (m: MonthNo) => number, from: MonthNo, to: MonthNo, ground: number): string {
	let d = '';
	for (let y = Math.ceil(from / 12); y * 12 < to; y++) d += `M${pt(x(y * 12), ground)}v${y % 5 ? '5' : '9'}`;
	return d;
}

/** The dashed ridge behind: past the shore it runs on over the water, at the pace of the last years. */
export function ghostOf(lay: Lay): { line: string; body: string } | null {
	const { ghost, ground, shore, final } = lay;
	if (!ghost?.t.length) return null;
	const from = lay.near?.t ?? lay.first;
	const pace = (shore - lay.x(from)) / (final - from || 1);
	const x = (m: MonthNo): number => (m > final ? shore + (m - final) * pace : lay.x(m));
	const start = -3;
	const line = `M${pt(start, lay.y(pick(ghost.v, 0)))}${ghost.t.map((m, i) => ` L${pt(x(m), lay.y(pick(ghost.v, i)))}`).join('')}`;
	const end = x(pick(ghost.t, ghost.t.length - 1, final));
	return { line, body: `${line} L${pt(end, ground)} L${pt(start, ground)} Z` };
}
