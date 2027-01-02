/** The pensions in 3D (MA-503), each a place to rest behind a garden gate that stays shut until its day: a rocking chair
 * with a blanket on its porch for a workplace pension, a hammock between two palms for a SIPP, which one chooses oneself,
 * and a jhoola, the swing seat of an Indian home, for the NPS. */
import type * as THREE from 'three';
import type { PensionWhat } from '#lib/wealth/what.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Triangle } from '#lib/world/shapes.ts';
import { clamp, nth } from '#lib/world/things.ts';
import { rounded, strip } from '../bench.ts';
import type { Bench } from '../bench.ts';
import {
	crown,
	foils,
	frond,
	frondsOf,
	HANG,
	hung,
	PALMS,
	ROCKER,
	ROCKER_ARM,
	ROCKER_LEG,
	ROCKER_POST,
	runner,
	slope,
	steps,
	SWING,
	SWING_POST,
	trunk
} from '../pension-shapes.ts';
import type { Palm } from '../pension-shapes.ts';
import type { Solid, SolidPicture } from '../types.ts';
import {
	clothOf,
	floor,
	front,
	huesOf,
	lantern,
	lowFront,
	quad,
	sands,
	sideOf,
	skin,
	sway,
	wall
} from './pension-garden.ts';
import type { Hues, PensionLook } from './pension-garden.ts';

/* ---------- a workplace pension: a rocking chair on its porch ---------- */

/** The blanket over the back, in stripes: from, how high, and whether it is the band's colour. */
const BLANKET: readonly (readonly [number, number, boolean])[] = [
	[0, 0.17, false],
	[0.17, 0.1, true],
	[0.27, 0.32, false],
	[0.59, 0.1, true],
	[0.69, 0.22, false]
];

function rocker(p: Bench, h: Hues, o: PensionLook): void {
	const { w, seat, x, z, turn, k } = ROCKER;
	const { plain = false } = o;
	const side = sideOf(o);
	const pale = clothOf(o) === 1;
	const [cloth, band, lit] = pale ? [h.cream, h.tone, h.white] : [h.tone, h.cream, h.lit];
	const bevel = plain ? 0 : 0.04;
	const chair = p.sub([x * side, 0.13, z], [0, turn * side, 0], k).sub([0, 0, 0], [sway(o.t, 0.2), 0, 0]);
	for (const way of [-1, 1]) chairSide(chair.sub([way * w, 0, 0], -PI / 2), h, plain);

	chair.box(w * 2, 0.08, 0.9, { at: [0, seat - 0.08, -0.03], col: h.bark, top: h.wood });
	const cushion = rounded(w * 2 - 0.12, 0.17, 0.07, plain ? 1 : 2);
	chair.cut(cushion, 0.84, { at: [0, seat, -0.02], bevel, col: cloth, top: lit });

	/* The back: a rail on top, slats, and the blanket thrown over it. */
	const [[z0, y0], [z1, y1]] = [slope(0.06), slope(1)];
	const long = Math.hypot(z1 - z0, y1 - y0);
	const back = chair.sub([0, y0, z0], [Math.atan2(z1 - z0, y1 - y0), 0, 0]);
	const rail = [
		[-w - 0.08, long - 0.1],
		[w + 0.08, long - 0.1],
		[w + 0.08, long + 0.06],
		[w * 0.5, long + 0.17],
		[-w * 0.5, long + 0.17],
		[-w - 0.08, long + 0.06]
	] as const;
	back.cut(rail, 0.1, { col: h.wood, top: h.sand });
	const slats = plain ? 3 : 4;
	for (let i = 0; i < slats; i++) {
		const at = ((i - (slats - 1) / 2) * w * 1.72) / slats;
		back.box(0.08, long - 0.08, 0.05, { at: [at, 0, 0], col: h.wood });
	}
	for (const [from, high, banded] of BLANKET)
		back.box(w * 1.36, long * high * 1.02, 0.14, { at: [0, long * from + 0.1, 0.03], col: banded ? band : cloth });
	back.box(w * 1.36, 0.05, 0.2, { at: [0, long + 0.13, -0.01], col: cloth, top: lit });
	if (!plain)
		chair
			.sub([0.05, seat + 0.17, -0.3], [-0.42, 0, 0.16])
			.cut(rounded(0.44, 0.38, 0.08, 1), 0.14, { bevel: 0.04, col: h.gold });
}
/** One side of it, in a place turned so that its x is the chair's depth. */
function chairSide(p: Bench, h: Hues, plain: boolean): void {
	const [[legX, legY], [armX, armY]] = ROCKER_LEG;
	const [foot, hip, head] = ROCKER_POST;
	const [back, tip] = ROCKER_ARM;
	p.cut(strip(runner(plain ? 4 : 7), 0.1), 0.1, { col: h.bark, top: h.wood });
	p.bar([legX, legY, 0], [armX, armY, 0], 0.1, { col: h.wood });
	p.bar([...foot, 0], [...hip, 0], 0.11, { col: h.wood });
	p.bar([...hip, 0], [...head, 0], 0.1, { col: h.wood });
	p.cut(strip([back, [0.2, 0.97], tip], 0.075), 0.15, { col: h.wood, top: h.sand });
}

const porch: Solid = (p, c, o: PensionLook) => {
	const h = huesOf(o.s, c);
	const boards = o.plain ? 3 : 6;
	p.box(2.16, 0.1, 1.62, { at: [0, 0, -0.06], col: h.cream });
	for (let i = 0; i < boards; i++)
		p.box(2.1, 0.03, 1.56 / boards - 0.03, {
			at: [0, 0.1, -0.84 + (1.56 * (i + 0.5)) / boards],
			col: i % 2 ? h.sand : h.wood
		});
	rocker(p, h, o);
	front(p, h, o);
};

const lowPorch: Solid = (p, c, o) => {
	const h = huesOf(o.s, c);
	const { T } = o.s;
	const { w, seat, x, z, turn, k } = ROCKER;
	lowFront(p, h, o);
	p.add(skin(T, floor(-1.08, 1.08, -0.86, 0.76, 0.12)), { col: h.wood });
	p.add(skin(T, wall(-1.08, 1.08, 0, 0.12, 0.76)), { col: h.cream });
	const chair = p.sub([x, 0.12, z], [0, turn, 0], k);
	for (const at of [-w, w]) {
		const rockers = steps(runner(2)).flatMap(([[z0, y0], [z1, y1]]) =>
			quad([at, y0, z0], [at, y1, z1], [at, y1 + 0.12, z1], [at, y0 + 0.12, z0])
		);
		const leg = quad([at, 0.05, 0.3], [at, 0.05, 0.42], [at, 1, 0.46], [at, 1, 0.34]);
		const arm = quad([at, 0.94, -0.52], [at, 1, 0.52], [at, 1.08, 0.52], [at, 1.02, -0.52]);
		chair.add(skin(T, [...rockers, ...leg, ...arm], true), { col: h.wood });
	}
	chair.box(w * 2, 0.24, 0.9, { at: [0, seat - 0.06, 0], col: h.tone, top: h.lit });
	const across = (from: number, to: number, [y0, y1]: readonly [number, number], lift: number): Triangle[] => {
		const [z0, z1] = [slope(from)[0] + lift, slope(to)[0] + lift];
		return quad([-w, y0, z0], [w, y0, z0], [w, y1, z1], [-w, y1, z1]);
	};
	chair.add(skin(T, across(0, 1, [slope(0)[1], slope(1)[1]], 0), true), { col: h.tone });
	chair.add(skin(T, across(0.33, 0.48, [1.05, 1.2], 0.03)), { col: h.cream });
};

/* ---------- a SIPP: a hammock between two palms ---------- */

function palm(p: Bench, h: Hues, { s, plain = false }: PensionLook, own: Palm): void {
	const pieces = plain ? 2 : 4;
	steps(trunk(own, pieces)).forEach(([from, [x, y, z]], i) => {
		const thick = 0.2 - (i * 0.08) / pieces;
		p.bar(from, [x, y + 0.02, z], thick, { col: i % 2 ? h.wood : h.bark, sides: plain ? 5 : 6 });
	});
	const head = crown(own);
	for (const { angle, long, dark } of frondsOf(own, plain ? 6 : 7)) {
		const leaf = steps(frond(head, angle, long, plain ? 2 : 3)).flatMap(([[l0, rib0, r0], [l1, rib1, r1]]) => [
			...quad(l0, l1, rib1, rib0),
			...quad(rib0, rib1, r1, r0)
		]);
		p.add(skin(s.T, leaf, true), { col: dark ? h.deep : h.tone, top: dark ? h.tone : h.lit });
	}
	if (plain) return;
	for (const a of [0.3, 2.6])
		p.ball(0.075, {
			at: [head[0] + Math.sin(a) * 0.1, head[1] - 0.05, head[2] + Math.cos(a) * 0.1],
			fine: 0,
			col: h.bark
		});
}
/** One stripe of the hammock, from palm to palm in `pieces`. */
const stripe = (from: number, to: number, pieces: number): Triangle[] =>
	Array.from({ length: pieces }, (_, i) => [i / pieces, (i + 1) / pieces] as const).flatMap(([u0, u1]) =>
		quad(hung(u0, from), hung(u0, to), hung(u1, to), hung(u1, from))
	);

const hammock: Solid = (p, c, o: PensionLook) => {
	const { s, plain = false } = o;
	const h = huesOf(s, c);
	const side = sideOf(o);
	const [cloth, band] = clothOf(o) === 2 ? [h.cream, h.tone] : [h.tone, h.cream];
	sands(p, h, o);
	for (const own of PALMS) palm(p, h, o, { ...own, x: own.x * side, lean: own.lean * side });

	const hangs = p.sub([0, HANG.tie, HANG.z], [sway(o.t, 0.5), 0, 0]).sub([0, -HANG.tie, -HANG.z]);
	const stripes = plain ? 3 : 5;
	for (let i = 0; i < stripes; i++)
		hangs.add(skin(s.T, stripe(i / stripes, (i + 1) / stripes, plain ? 5 : 8), true), { col: i % 2 ? band : cloth });
	for (const end of [0, 1])
		for (const edge of [0, 1])
			hangs.bar([(end * 2 - 1) * HANG.post, HANG.tie, HANG.z], hung(end, edge), 0.035, { col: h.wood, sides: 3 });
	if (!plain) {
		hangs
			.sub([-0.42 * side, 0.8, HANG.z - 0.03], [-0.2, 0.1 * side, -0.55 * side])
			.cut(rounded(0.34, 0.15, 0.06, 1), 0.38, { bevel: 0.03, col: h.gold });
		lantern(p, h, -0.66 * side, 0.44);
	}
	front(p, h, o);
};

const lowHammock: Solid = (p, c, o: PensionLook) => {
	const h = huesOf(o.s, c);
	const { T } = o.s;
	lowFront(p, h, o);
	const leaves: Triangle[] = [];
	for (const own of PALMS) {
		const { x, z, turn } = own;
		const head = crown(own);
		const [top, y] = head;
		p.add(skin(T, quad([x - 0.1, 0, z], [x + 0.1, 0, z], [top + 0.06, y, z], [top - 0.06, y, z]), true), {
			col: h.wood
		});
		for (let i = 0; i < 5; i++) {
			const ribs = frond(head, turn + (i / 5) * TAU, 0.86, 2);
			const [[left, , right], [, tip]] = [nth(ribs, 1), nth(ribs, 2)];
			leaves.push([left, tip, head], [head, tip, right]);
		}
	}
	p.add(skin(T, leaves), { col: h.tone });
	const pale = clothOf(o) === 2;
	for (let i = 0; i < 3; i++)
		p.add(skin(T, stripe(i / 3, (i + 1) / 3, 3)), { col: (i % 2 === 0) === pale ? h.cream : h.deep });
};

/* ---------- the NPS: a jhoola ---------- */

/** A turned post on its plinth, with a brass finial over the beam. */
function swingPost(p: Bench, h: Hues, { s, plain = false }: PensionLook, side: number, painted: boolean): void {
	const { w, top, z } = SWING;
	const { LatheGeometry, Vector2, ConeGeometry } = s.T;
	const own = p.sub([side * w, 0.07, z]);
	const line = plain ? SWING_POST.filter((_, i) => i % 2) : SWING_POST;
	const turned = new LatheGeometry(
		line.map(([r, y]) => new Vector2(r, y)),
		plain ? 5 : 6
	);
	own.box(0.26, 0.15, 0.3, { col: painted ? h.deep : h.cream });
	own.add(turned, painted ? { col: h.tone, top: h.lit } : { col: h.cream, top: h.white });
	own.drum(0.1, 0.05, 0.09, { at: [0, top + 0.06, 0], col: h.gold, sides: 6 });
	own.ball(0.085, { at: [0, top + 0.21, 0], fine: 0, col: h.gold });
	own.add(new ConeGeometry(0.035, 0.1, 5), { at: [0, top + 0.32, 0], col: h.gold });
}
/** The seat on its four brass chains, a bolster at each end, and two cushions; its back is a rail on spindles. */
function swingSeat(p: Bench, h: Hues, { s, plain = false }: PensionLook): void {
	const { top, y, e, d } = SWING;
	const { CylinderGeometry, CircleGeometry } = s.T;
	const bevel = plain ? 0 : 0.04;
	p.box(e * 2, 0.09, d * 2, { at: [0, y, 0], col: h.wood });
	const seat = rounded(e * 2 - 0.08, 0.17, 0.07, 1);
	p.cut(seat, d * 2 - 0.06, { at: [0, y + 0.09, 0.01], bevel, col: h.wash, top: h.white });
	for (const way of [-1, 1]) {
		const [end, bolster] = [way * (e - 0.05), way * (e - 0.24)];
		for (const z of [-d + 0.05, d - 0.05])
			p.bar([end, y, z], [end, top, z * 0.3], 0.055, { col: h.gold, sides: plain ? 3 : 4 });
		const roll = new CylinderGeometry(0.17, 0.17, d * 2 - 0.16, plain ? 6 : 8).rotateX(PI / 2);
		p.add(roll, { at: [bolster, y + 0.42, 0.03], col: h.tone, top: h.lit });
		if (!plain) p.add(new CircleGeometry(0.09, 6), { at: [bolster, y + 0.42, d - 0.045], col: h.gold });
	}
	if (plain) p.box(e * 2 - 0.1, 0.52, 0.05, { at: [0, y + 0.09, -d + 0.03], col: h.wood });
	else {
		const rail = strip(
			[
				[e - 0.05, 0.56],
				[0.4, 0.66],
				[0, 0.71],
				[-0.4, 0.66],
				[0.05 - e, 0.56]
			],
			0.08
		);
		p.cut(rail, 0.06, { at: [0, y, -d + 0.03], col: h.wood });
		for (let i = 0; i < 7; i++) p.box(0.05, 0.56, 0.04, { at: [-0.63 + i * 0.21, y + 0.08, -d + 0.03], col: h.wood });
	}
	const cushion = (x: number, col: THREE.Color) =>
		p.sub([x, y + 0.25, -0.14], [-0.25, 0, 0]).cut(rounded(0.4, 0.38, 0.07, 1), 0.13, { bevel, col });
	cushion(-0.2, h.gold);
	cushion(0.2, h.tone);
}

const jhoola: Solid = (p, c, o: PensionLook) => {
	const h = huesOf(o.s, c);
	const { top, z } = SWING;
	const painted = clothOf(o) !== 2;
	p.box(2.36, 0.07, 1.86, { at: [0, 0, 0.16], col: h.wash });
	p.box(1.7, 0.02, 1.06, { at: [0, 0.07, -0.08], col: h.pale });
	for (const side of [-1, 1]) swingPost(p, h, o, side, painted);
	p.box(2.34, 0.17, 0.24, { at: [0, top - 0.01, z], col: h.tone, top: h.lit });
	p.cut(foils(o.plain ? 2 : 4), 0.08, { at: [0, 0, z], col: h.cream });
	swingSeat(p.sub([0, top, z], [sway(o.t, 0.42), 0, 0]).sub([0, -top, 0]), h, o);
	front(p, h, o);
};

const lowJhoola: Solid = (p, c, o: PensionLook) => {
	const h = huesOf(o.s, c);
	const { w, top, z } = SWING;
	const lay = (col: THREE.Color, triangles: readonly Triangle[], both = false) =>
		p.add(skin(o.s.T, triangles, both), { col });
	const finial = (x: number): Triangle => [
		[x - 0.09, top + 0.16, z],
		[x + 0.09, top + 0.16, z],
		[x, top + 0.38, z]
	];
	const at = z + 0.01;
	const spandrel: Triangle = [
		[-w, top, at],
		[-w, top - 0.5, at],
		[-w + 0.5, top, at]
	];
	const other: Triangle = [
		[w, top, at],
		[w - 0.5, top, at],
		[w, top - 0.5, at]
	];
	lowFront(p, h, o);
	const posts = [-w, w].flatMap((x) => wall(x - 0.08, x + 0.08, 0, top, z));
	lay(clothOf(o) === 2 ? h.cream : h.tone, posts, true);
	lay(h.lit, [...wall(-1.1, 1.1, top, top + 0.16, z + 0.1), ...floor(-1.1, 1.1, z - 0.1, z + 0.1, top + 0.16)]);
	const chains = [-0.74, 0.67].flatMap((x) => wall(x, x + 0.07, 0.6, top, z + 0.16));
	lay(h.gold, [finial(-w), finial(w), ...chains]);
	lay(h.cream, [spandrel, other]);
	lay(h.wash, [...wall(-0.76, 0.76, 0.42, 0.68, z + 0.38), ...floor(-0.76, 0.76, z - 0.36, z + 0.38, 0.68)]);
	lay(h.wood, wall(-0.72, 0.72, 0.68, 1.12, z - 0.33));
	lay(h.gold, wall(-0.4, 0, 0.68, 1.05, z - 0.1));
	lay(h.tone, wall(0, 0.4, 0.68, 1.05, z - 0.1));
};

/** Each comes to rest: the chair rocks, the hammock and the seat swing. */
const move = (t: number): number => clamp(t, 0, 1);

export const PENSIONS: Record<PensionWhat, SolidPicture> = {
	workplace_pension: { draw: porch, low: lowPorch, move },
	sipp: { draw: hammock, low: lowHammock, move },
	nps: { draw: jhoola, low: lowJhoola, move }
};
