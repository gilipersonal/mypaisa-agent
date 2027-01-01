/** What the 3D homes are built with besides the bench (MA-503): walls' windows, roofs, fences, what stands on a roof and
 * grows beside a door. A unit is a storey and a bit; everything faces +z. */
import type * as THREE from 'three';
import { solidOf, TAU } from '#lib/world/shapes.ts';
import type { Corner, Triangle } from '#lib/world/shapes.ts';
import type { Stuff, Vec3 } from '#lib/world/types.ts';
import type { Bench, BenchOptions, Corner2 } from '../bench.ts';
import type { Paints } from '../paints.ts';

export const SIDES = [-1, 1] as const;

/** The colours of a home, and the quiet ones of the flats that are somebody else's. */
function huesOf(s: Stuff, c: Paints) {
	const { night } = s;
	const unlit = night ? s.paint('ink').lerp(s.paint('c2'), 0.3) : c.glass;
	return {
		...c,
		roof: c.tone,
		tile: c.tone.clone().lerp(c.line, 0.3),
		brick: c.lit.clone().lerp(c.tone, 0.25),
		/** A window with nobody in. */
		unlit,
		/** The family's own windows, lit by day too. */
		warm: night ? c.glass : c.gold.clone().lerp(c.white, 0.3),
		still: c.wall.clone().lerp(c.pale, 0.1),
		still2: c.pale.clone().lerp(c.wall, 0.15),
		slate: c.pale.clone().lerp(c.lit, 0.55),
		pane: night ? unlit : c.pale.clone().lerp(c.lit, 0.3),
		/** The light a door throws on the ground at night. */
		spill: c.pale.clone().lerp(c.gold, 0.42).lerp(unlit, 0.22)
	};
}
export type Hues = ReturnType<typeof huesOf>;

export interface PaneLook {
	/** Panes side by side, and a bar across at a part of its height. */
	cols?: number;
	bar?: number;
	/** Somebody is in. */
	on?: boolean;
	/** Somebody else's: flat on its wall, and never lit. */
	still?: boolean;
	sill?: boolean;
	/** Red shutters either side. */
	shut?: boolean;
	/** The thin slab that keeps the sun and the rain off a window in India. */
	shade?: THREE.Color;
	frame?: THREE.Color;
	glass?: THREE.Color;
	bars?: THREE.Color;
	silled?: THREE.Color;
}
/** A window: the middle of its foot, its width and its height. */
export type Pane = readonly [x: number, y: number, w: number, h: number, look?: PaneLook];

interface GableLook {
	/** How far the slopes hang over the walls, and over the gables. */
	over?: number;
	end?: number;
	thick?: number;
	/** Courses of tiles; none also leaves out the ridge. */
	rows?: number;
	col?: THREE.Color;
	wall?: THREE.Color;
	edge?: THREE.Color;
}
interface HipLook {
	rows?: number;
	col?: THREE.Color;
	edge?: THREE.Color;
	line?: THREE.Color;
}

export function kitOf(s: Stuff, paints: Paints, die: () => number) {
	const { T } = s;
	const c = huesOf(s, paints);

	/** One flat face on a wall, from its foot: two triangles. */
	const face = (p: Bench, w: number, h: number, o: BenchOptions): Bench =>
		p.add(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), o);

	/** A square bar from one point to another. */
	function rod(p: Bench, from: Vec3, to: Vec3, thick: number, col: THREE.Color): void {
		const way = new T.Vector3(...to).sub(new T.Vector3(...from));
		const long = way.length();
		const turn = new T.Euler().setFromQuaternion(
			new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize())
		);
		p.box(thick, long, thick, { at: from, turn: [turn.x, turn.y, turn.z], col });
	}

	/** Windows on the wall behind them: a frame, a pane, bars, a sill. */
	function panes(p: Bench, list: readonly Pane[], all: PaneLook = {}): void {
		for (const [x, y, w, h, own] of list) pane(p, x, y, w, h, { ...all, ...own });
	}
	function pane(p: Bench, x: number, y: number, w: number, h: number, o: PaneLook): void {
		const { cols = 1, bar, on = true, still = false, sill = true, shut = false, shade } = o;
		const { frame = c.line, glass = on ? c.glass : c.unlit, bars = c.wall, silled = c.wash } = o;
		const edge = 0.055;
		if (still) face(p, w + edge * 2, h + edge * 2, { at: [x, y - edge, 0.02], col: frame });
		else p.box(w + edge * 2, h + edge * 2, 0.05, { at: [x, y - edge, 0.015], col: frame });
		face(p, w, h, { at: [x, y, 0.05], col: glass, glow: on && !still });
		for (let i = 1; i < cols; i++) face(p, 0.045, h, { at: [x - w / 2 + (w * i) / cols, y, 0.062], col: bars });
		if (bar) face(p, w, 0.045, { at: [x, y + h * bar, 0.062], col: bars });
		if (sill) p.box(w + 0.24, 0.07, 0.17, { at: [x, y - 0.12, 0.05], col: silled });
		if (shade) p.box(w + 0.36, 0.07, 0.34, { at: [x, y + h + 0.08, 0.17], turn: [0.12, 0, 0], col: shade });
		if (shut)
			for (const side of SIDES)
				p.box(w * 0.36, h + 0.06, 0.05, { at: [x + side * (w * 0.68 + 0.05), y - 0.03, 0.03], col: c.roof });
	}

	/** A roof of two slopes over a `w` by `d` block, its ridge along z: gables of wall, slopes, courses of tiles, a ridge. */
	function gable(p: Bench, w: number, h: number, d: number, o: GableLook = {}): void {
		const { over = 0.2, end = 0.16, thick = 0.13, rows = 4, col = c.roof, wall = c.wall, edge = c.line } = o;
		const steep = h / (w / 2);
		const out = w / 2 + over;
		const eave = -over * steep;
		const long = d + end * 2;
		const up = thick * Math.sqrt(1 + steep * steep);
		const slope: readonly Corner2[] = [
			[-out, eave],
			[0, h],
			[out, eave],
			[out, eave + up],
			[0, h + up],
			[-out, eave + up]
		];
		const trim: readonly Corner2[] = [
			[-out - 0.02, eave - 0.05],
			[0, h - 0.05],
			[out + 0.02, eave - 0.05],
			[out + 0.02, eave + up + 0.02],
			[0, h + up + 0.03],
			[-out - 0.02, eave + up + 0.02]
		];
		p.cut(
			[
				[-w / 2, 0],
				[w / 2, 0],
				[0, h]
			],
			d,
			{ col: wall }
		).cut(slope, long, { col });
		for (const side of SIDES) {
			p.cut(trim, 0.06, { at: [0, 0, (side * long) / 2], col: edge });
			for (let i = 1; i < rows; i++) {
				const f = i / rows;
				p.box(0.05, 0.035, long - 0.04, {
					at: [side * out * (1 - f), eave + (h - eave) * f + up - 0.012, 0],
					turn: [0, 0, -side * Math.atan(steep)],
					col: c.tile
				});
			}
		}
		if (rows) p.box(0.16, 0.09, long + 0.04, { at: [0, h + up - 0.05, 0], col: c.line });
	}

	/** A roof of four slopes, its ridge along x. */
	function hip(p: Bench, w: number, h: number, d: number, ridge: number, o: HipLook = {}): void {
		const { rows = 0, col = c.roof, edge = c.line, line = c.tile } = o;
		const [x, z, r] = [w / 2, d / 2, ridge / 2];
		const [a, b]: [Corner, Corner] = [
			[-x, 0, z],
			[x, 0, z]
		];
		const [e, f]: [Corner, Corner] = [
			[x, 0, -z],
			[-x, 0, -z]
		];
		const [left, right]: [Corner, Corner] = [
			[-r, h, 0],
			[r, h, 0]
		];
		const slopes: Triangle[] = [
			[a, b, right],
			[a, right, left],
			[e, f, left],
			[e, left, right],
			[f, a, left],
			[b, e, right]
		];
		p.add(solidOf(T, slopes), { at: [0, 0.07, 0], col });
		p.box(w, 0.09, d, { col: edge });
		for (let i = 1; i < rows; i++) {
			const up = i / rows;
			const [out, deep, y] = [x + (r - x) * up, z * (1 - up), 0.07 + h * up];
			p.box(out * 2, 0.04, 0.05, { at: [0, y, deep], col: line });
			for (const side of SIDES) p.box(0.05, 0.04, deep * 2, { at: [side * out, y, 0], col: line });
		}
		p.box(ridge + 0.14, 0.09, 0.14, { at: [0, h + 0.04, 0], col: edge });
	}
	/** A chimney's pot. */
	const pot = (p: Bench, at: Vec3, col = c.line): Bench => p.drum(0.085, 0.07, 0.24, { at, col, sides: 7 });

	/** A picket fence from one [x, z] to another. */
	function pickets(p: Bench, [ax, az]: Corner2, [bx, bz]: Corner2): void {
		const long = Math.hypot(bx - ax, bz - az);
		const count = Math.max(2, Math.round(long / 0.3));
		const line = p.sub([ax, 0, az], -Math.atan2(bz - az, bx - ax));
		for (let i = 0; i <= count; i++)
			line.cut(
				[
					[-0.065, 0],
					[0.065, 0],
					[0.065, 0.46],
					[0, 0.57],
					[-0.065, 0.46]
				],
				0.04,
				{ at: [(i / count) * long, 0.02, 0.02], col: c.wall }
			);
		for (const y of [0.16, 0.34]) line.box(long, 0.05, 0.03, { at: [long / 2, y, -0.02], col: c.shade });
	}

	/** The water tank on every roof in India: dark, ribbed, with a domed lid. */
	function tank(p: Bench, r: number, h: number, own?: { col: THREE.Color; sides: number }): void {
		const { col, sides } = own ?? { col: c.line, sides: 12 };
		const foot = 0.16;
		p.box(r * 1.7, foot, r * 1.7, { col: c.wall })
			.drum(r, r, h, { at: [0, foot, 0], sides, col })
			.drum(r, r * 0.3, r * 0.42, { at: [0, foot + h, 0], sides, col })
			.drum(r * 0.26, r * 0.26, 0.09, { at: [0, foot + h + r * 0.4, 0], sides: 8, col: c.tile });
		for (const part of [0.3, 0.68])
			p.drum(r * 1.06, r * 1.06, 0.07, { at: [0, foot + h * part, 0], sides, col: own ? c.still : c.tile });
	}

	/** One leaf of a palm, `long` out from its crown and drooping. */
	function frond(long: number): Triangle[] {
		const crown: Corner = [0, 0, 0];
		const [bend, tip, spine]: [Corner, Corner, Corner] = [
			[long * 0.5, 0.26, 0],
			[long, -0.22, 0],
			[long * 0.5, 0.18, 0]
		];
		const [near, far]: [Corner, Corner] = [
			[long * 0.45, 0.12, 0.2],
			[long * 0.45, 0.12, -0.2]
		];
		return [
			[crown, near, bend],
			[crown, bend, far],
			[bend, near, tip],
			[bend, tip, far],
			[crown, spine, near],
			[crown, far, spine],
			[spine, tip, near],
			[spine, far, tip]
		];
	}
	function palm(p: Bench, h: number, lean: number): void {
		const bend = (i: number): Corner => [lean * (i / 5) ** 2, (h * i) / 5, 0];
		for (let i = 0; i < 5; i++) {
			const [x, y] = bend(i + 1);
			rod(p, bend(i), [x, y + 0.02, 0], 0.17 - i * 0.018, i % 2 ? c.line : c.tile);
		}
		const [x] = bend(5);
		for (let i = 0; i < 9; i++)
			p.sub([x, h, 0], (i / 9) * TAU + 0.2).add(solidOf(T, frond(1.12 + (i % 3) * 0.1)), {
				col: i % 2 ? c.roof : c.lit
			});
		for (const a of [0, 2.1, 4.2])
			p.ball(0.1, { at: [x + Math.cos(a) * 0.13, h - 0.1, Math.sin(a) * 0.13], fine: 0, col: c.line });
	}

	function bush(p: Bench, x: number, z: number, w: number): void {
		p.ball(w, {
			at: [x, w * 0.45, z],
			turn: [0, die() * 6, 0],
			scale: [1.15, 0.8, 1],
			fine: w > 0.24 ? 1 : 0,
			col: c.roof,
			top: c.lit,
			rough: 0.05
		});
	}

	return { s, c, face, rod, panes, gable, hip, pot, pickets, tank, palm, bush };
}
export type Kit = ReturnType<typeof kitOf>;
