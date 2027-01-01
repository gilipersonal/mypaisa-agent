/** The two deposits that are cover besides (MA-503): a family under one large umbrella, and an umbrella over a row of
 * climbing bars. Both open as they arrive. */
import type * as THREE from 'three';
import { PI, TAU } from '#lib/world/shapes.ts';
import { heap } from '#lib/world/things.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { rounded } from '../bench.ts';
import type { Bench } from '../bench.ts';
import { momentOf, settled } from '../term.ts';
import type { SolidLook } from '../types.ts';
import { deposit, medal, padlock } from './deposits-marks.ts';
import type { Gilt, Make } from './deposits-marks.ts';

/* ---------- the umbrella ---------- */

interface Canopy {
	/** How wide, and how high when it is open; its rim is at y = 0. */
	r: number;
	h: number;
	/** 0 shut to 1 open. */
	open: number;
	/** Its panels, by turns. */
	one: THREE.Color;
	two: THREE.Color;
}
/** Where a panel bends on its way out from the top: fewer places for a crowd. */
const BENDS = { fine: [0.34, 0.68, 1], plain: [0.56, 1], low: [1] } as const;

/** The cloth, hung in scallops between its ribs, and its lining. */
function canopy(p: Bench, c: Gilt, o: SolidLook, { r, h, open, one, two }: Canopy): void {
	const { T } = o.s;
	const ribs = o.low ? 6 : 8;
	const bends = BENDS[o.low ? 'low' : o.plain ? 'plain' : 'fine'];
	const wide = r * (0.16 + 0.84 * open);
	const tall = h * (1 + 1.1 * (1 - open));
	const corner = (out: number, angle: number, hang = false): Vec3 => {
		const far = wide * out * (hang ? 0.925 : 1);
		/* A slice of a cosine, flat on top and steep at the rim. */
		const y = (tall * (Math.cos(1.25 * out) - 0.3153)) / 0.6847 + (hang ? h * 0.16 : 0);
		return [Math.sin(angle) * far, y, Math.cos(angle) * far];
	};

	const [odd, even, lining] = [heap(T), heap(T), heap(T)];
	for (let rib = 0; rib < ribs; rib++) {
		const [from, to] = [(rib / ribs) * TAU, ((rib + 1) / ribs) * TAU];
		panel(rib % 2 ? even : odd, from, to, false);
		panel(lining, from, to, true);
	}
	p.add(odd.done(), { col: one, top: one.clone().lerp(c.lit, 0.35) })
		.add(even.done(), { col: two, top: two.clone().lerp(c.white, 0.6) })
		.add(lining.done(), { col: c.line, top: c.deep });
	if (o.low) return;
	p.drum(0.06, 0.02, 0.24, { at: [0, tall - 0.01, 0], col: c.line, sides: o.plain ? 3 : 7 });
	if (o.plain) return;
	for (let rib = 0; rib < ribs; rib++)
		p.add(new T.OctahedronGeometry(0.045), { at: corner(1, (rib / ribs) * TAU), col: c.gold });

	function panel(cloth: typeof odd, from: number, to: number, under: boolean): void {
		const at = (out: number, angle: number, hang?: boolean): Vec3 => {
			const [x, y, z] = corner(out, angle, hang);
			return under ? [x * 0.97, y - 0.02, z * 0.97] : [x, y, z];
		};
		const tri = (a: Vec3, b: Vec3, d: Vec3): void => {
			const up = under ? -1 : 1;
			cloth.tri(a, b, d, [(a[0] + b[0] + d[0]) * up, 2 * up, (a[2] + b[2] + d[2]) * up]);
		};
		let before: number | null = null;
		for (const out of bends) {
			const [x, y] = [at(out, from), at(out, to)];
			if (before === null) tri(at(0, 0), x, y);
			else {
				const [a, b] = [at(before, from), at(before, to)];
				if (out < 1) {
					tri(a, x, y);
					tri(a, y, b);
				} else {
					/* The rim hangs in between the ribs. */
					const middle = at(1, (from + to) / 2, true);
					tri(a, x, middle);
					tri(a, middle, b);
					tri(b, middle, y);
				}
			}
			before = out;
		}
	}
}

/** From under the cloth down to a hook that stands on the ground. */
function stick(p: Bench, c: Gilt, o: SolidLook, top: Vec3, [x, y, z]: Vec3): void {
	const r = 0.17;
	const { plain } = o;
	p.bar([x, y + r, z], top, plain ? 0.1 : 0.085, { col: c.line, sides: plain ? 3 : 7 });
	const hook = new o.s.T.TorusGeometry(r, 0.05, plain ? 3 : 6, plain ? 5 : 10, PI);
	p.add(hook, { at: [x + r, y + r + 0.03, z], turn: [0, 0, PI], col: c.gold });
}
/** What holds the umbrella up in a crowd. */
function pole(p: Bench, c: Gilt, o: SolidLook): void {
	const post = new o.s.T.CylinderGeometry(0.05, 0.05, 1.7, 3, 1, true).translate(0, 0.85, 0);
	p.add(post, { at: [0, 0, -0.5], col: c.line });
}

/* ---------- the family ---------- */

interface Figure {
	x: number;
	z: number;
	h: number;
	wide: number;
	cloth: 'tone' | 'wash' | 'gold';
}
const FAMILY: readonly Figure[] = [
	{ x: -0.56, z: -0.02, h: 1.14, wide: 0.29, cloth: 'tone' },
	{ x: 0.08, z: -0.04, h: 1.04, wide: 0.3, cloth: 'wash' },
	{ x: -0.25, z: 0.42, h: 0.68, wide: 0.21, cloth: 'gold' },
	{ x: 0.32, z: 0.4, h: 0.54, wide: 0.19, cloth: 'tone' }
];
const FAMILY_LOW: readonly Figure[] = [
	{ x: -0.44, z: 0, h: 1.16, wide: 0.3, cloth: 'tone' },
	{ x: 0.14, z: 0, h: 1.04, wide: 0.3, cloth: 'wash' },
	{ x: -0.14, z: 0.4, h: 0.66, wide: 0.24, cloth: 'gold' }
];

/** A wooden peg with no face. */
function peg(p: Bench, c: Gilt, o: SolidLook, { x, z, h, wide, cloth }: Figure): void {
	const simple = Boolean(o.plain) || Boolean(o.low);
	const sides = o.low ? 5 : simple ? 6 : 8;
	const head = wide * 0.7;
	const body = h - head * 1.72;
	const col = c[cloth];
	const own = p.sub([x, 0, z]);
	if (o.low) {
		const cone = new o.s.T.CylinderGeometry(wide * 0.4, wide, body, sides, 1, true).translate(0, body / 2, 0);
		own.add(cone, { col });
	} else {
		own.drum(wide, wide * 0.42, body, { col, top: col.clone().lerp(c.white, 0.15), sides });
		const grown = h > 0.8;
		const collar = cloth === 'wash' ? c.tone : c.white;
		if (grown) own.drum(wide * 0.5, wide * 0.5, 0.06, { at: [0, body - 0.04, 0], col: collar, sides });
	}
	const wood = c.wall.clone().lerp(c.gold, o.s.night ? 0.72 : 0.34);
	own.ball(head, { at: [0, body + head * 0.78, 0], fine: simple ? 0 : 1, col: wood });
}

/* ---------- the two pictures ---------- */

/** Tilted into the weather, its stick beside them. */
const policy: Make = (p, c, o) => {
	for (const figure of FAMILY) peg(p, c, o, figure);
	const open = settled(momentOf(o));
	canopy(p.sub([0.06, 1.6, -0.04], [-0.06, 0, 0.16]), c, o, { r: 1.06, h: 0.66, open, one: c.tone, two: c.wash });
	stick(p, c, o, [-0.05, 2.2, -0.04], [0.68, 0, 0]);
	medal(p, c, o, { at: [0.86, 0.27, 0.4], lean: -0.1, r: 0.27, thick: 0.08, inner: 0.13, outer: 0.25 });
	padlock(p, c, o, [-0.72, 0, 0.44], 0.66);
};
const policyLow: Make = (p, c, o) => {
	pole(p, c, o);
	canopy(p.sub([0, 1.5, 0]), c, o, { r: 1.06, h: 0.7, open: 1, one: c.tone, two: c.wash });
	for (const figure of FAMILY_LOW) peg(p, c, o, figure);
};

/** Cover and investment in one: the umbrella upright, and the bars that climb under it. */
const linked: Make = (p, c, o) => {
	const open = settled(momentOf(o));
	canopy(p.sub([0, 1.52, 0]), c, o, { r: 1.06, h: 0.6, open, one: c.tone, two: c.tone.clone().lerp(c.lit, 0.5) });
	stick(p, c, o, [0, 2.08, -0.3], [0, 0, -0.3]);
	p.box(1.66, 0.08, 0.86, { at: [0, 0, 0.02], col: c.line });
	for (const [i, full] of [0.34, 0.58, 0.84, 1.12].entries()) {
		const top = c.gold.clone().lerp(c.white, 0.5 - i * 0.165);
		const look = { at: [-0.58 + i * 0.387, 0.08, 0.16], col: top.clone().lerp(c.line, 0.12), top } as const;
		const h = full * open;
		if (o.plain) p.box(0.3, h, 0.42, look);
		else p.cut(rounded(0.3, h, 0.04, 1), 0.42, { ...look, bevel: 0.02 });
	}
	medal(p, c, o, { at: [-0.58, 0.66, 0.16], lean: 0, r: 0.24, thick: 0.07, inner: 0.12, outer: 0.22 });
	padlock(p, c, o, [0.06, 0.05, 0.5], 0.76);
};
const linkedLow: Make = (p, c, o) => {
	pole(p, c, o);
	canopy(p.sub([0, 1.5, 0]), c, o, { r: 1.06, h: 0.62, open: 1, one: c.tone, two: c.lit });
	for (const [i, h] of [0.42, 0.8, 1.2].entries()) p.box(0.4, h, 0.4, { at: [-0.5 + i * 0.5, 0, 0.1], col: c.gold });
};

export const LIFE_POLICY = deposit(policy, policyLow, [-0.06, 2.26, -0.04], settled);
export const ULIP = deposit(linked, linkedLow, [0, 2.1, 0], settled);
