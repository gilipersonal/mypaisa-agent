/** What each debt bought, on its own small island (MA-496, 1d): the pictures of MA-503, each in its own garden, and the
 * credit card on its raft. The ground is the islands' own (`isle` in `land.ts`), the things are `pictures/solid/`'s, and
 * what grows round them is here. They are all of one size: they say what a debt is, never how much. An island is 6 across,
 * its turf at y = 0, its front to +z. three.js is handed in with the paint, never imported. */
import type * as THREE from 'three';
import type { DebtLook } from '#lib/components/debts/parts.ts';
import { benchOf, bush, lamp, tree } from '#lib/pictures/bench.ts';
import type { Bench, Corner2 } from '#lib/pictures/bench.ts';
import { outline } from '#lib/pictures/debts-shapes.ts';
import { paintsOf } from '#lib/pictures/paints.ts';
import type { Paints } from '#lib/pictures/paints.ts';
import { heapsOf, pour, pouredOut, sizeOf } from '#lib/pictures/solid/things.ts';
import { raft } from './debt-raft.ts';
import { pictured, plotOf } from './debt-plots.ts';
import type { Plot } from './debt-plots.ts';
import { shadeOf } from './debt-shades.ts';
import type { Shade } from './debt-shades.ts';
import { isle } from './land.ts';
import type { Ground } from './land.ts';
import { STEPS } from './paint.ts';
import type { IsleTone, PaintStep, PaintTone, Stuff, Vec3 } from './types.ts';

export interface DebtThingModel {
	node: THREE.Object3D;
	/** How high the thing stands over its turf. */
	top: number;
	/** The point under the island where its chain is fixed. */
	hook: Vec3;
}
export interface DebtThingOptions extends Omit<DebtLook, 'nth'> {
	/** Which of its kind it is, 0 the first: each takes the next shade of the kind's colour. */
	nth?: number;
	/** In pale shades, for one that stands on the kind's own colour. */
	pale?: boolean;
}

/** Half an island's width, and how deep its rock goes: shallower than Home's, because a chain hangs from it. */
const R = 3;
const DEEP = 2.55;

/* ---------- the colours ---------- */

/** The tone a debt's own colour is handed on under: its kind's, so that every other colour keeps its paint. A pale one goes
 * under blue, which is never brightened with gold as the amber of a car is. */
const slotOf = ({ tone, pale }: Shade): IsleTone => (pale || tone === 'owed' ? 'c2' : tone);

/** The same stuff, with this debt's own colour in the place of its kind's. */
export function inShade(s: Stuff, shade: Shade): { own: Stuff; slot: IsleTone } {
	const { T, night } = s;
	const slot = slotOf(shade);
	const base = new T.Color(shadeOf(shade, night, (kind) => `#${s.paint(kind).getHexString()}`));
	const paint = (of: PaintTone, step: PaintStep = 'base'): THREE.Color => {
		if (of !== slot) return s.paint(of, step);
		const [into, much] = STEPS[step];
		return base.clone().lerp(new T.Color(into), much);
	};
	return { own: { ...s, paint }, slot };
}

/* ---------- what grows and stands round a thing ---------- */

interface Garden {
	p: Bench;
	c: Paints;
	die: () => number;
	land: Ground;
}
/** Trees, each [x, z, how high, how fresh]. */
function trees({ p, c, die }: Garden, ...all: readonly (readonly [number, number, number, number])[]): void {
	for (const [x, z, h, tint] of all) tree(p.sub([x, 0, z]), c, h, die, tint);
}
/** Bushes, each [x, z, how large]. */
function bushes({ p, c, die }: Garden, ...all: readonly Vec3[]): void {
	for (const [x, z, r] of all) bush(p, c, x, z, r, die);
}
/** The path from the thing to the front of its land, about `x`. */
function path({ p, c }: Garden, x: number): void {
	const edge = outline('-0.5 0.95, 0.5 0.95, 0.62 1.75, 0.45 2.62, -0.5 2.66, -0.62 1.75');
	p.lay(
		edge.map(([side, z]): Corner2 => [x + side, z]),
		0.05,
		{ col: c.wash }
	);
}
/** A road from edge to edge, with a pale kerb and a broken line. */
function road({ p, c, land }: Garden): void {
	/** How far the land goes to one side at z, `gap` short of its edge. */
	const reach = (z: number, side: 1 | -1, gap: number): number => {
		let x = R * 1.2;
		while (x > 0 && !land.inside(x * side, z, gap)) x -= 0.03;
		return x * side;
	};
	const across = (from: number, to: number, gap: number): Corner2[] => {
		const steps = Array.from({ length: 7 }, (_, i) => from + ((to - from) * i) / 6);
		return [
			...steps.map((z): Corner2 => [reach(z, -1, gap), z]),
			...steps.toReversed().map((z): Corner2 => [reach(z, 1, gap), z])
		];
	};
	p.lay(across(-1.2, 1.62, 0.1), 0.035, { col: c.wash });
	p.lay(across(-1.08, 1.5, 0.12), 0.045, { col: c.lit.clone().lerp(c.tone, 0.18) });
	for (const x of [-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1])
		if (land.inside(x, 1.26, 0.5)) p.box(0.4, 0.012, 0.07, { at: [x, 0.045, 1.26], col: c.white });
}
/** A post that points the way. */
function signpost({ p, c }: Garden): void {
	p.sub([2.25, 0, -1.5], -0.3)
		.drum(0.06, 0.05, 2.3, { col: c.line, sides: 5 })
		.cut(outline('-0.55 0, 0.4 0, 0.66 0.2, 0.4 0.4, -0.55 0.4'), 0.1, { at: [0.05, 1.72, 0.06], col: c.white })
		.box(0.62, 0.07, 0.03, { at: [-0.02, 1.89, 0.12], col: c.tone });
}
/** A clipped tree in its pot. */
function potted({ p, c, die }: Garden, x: number, z: number, size: number): void {
	p.sub([x, 0, z], die() * 3, size)
		.drum(0.27, 0.38, 0.5, { col: c.wall })
		.drum(0.42, 0.42, 0.1, { at: [0, 0.48, 0], col: c.white })
		.drum(0.055, 0.045, 1.4, { at: [0, 0.5, 0], col: c.line, sides: 5 })
		.ball(0.5, { at: [0, 1.12, 0], col: c.deep, top: c.tone.clone().lerp(c.lit, 0.55), rough: 0.05 })
		.ball(0.33, { at: [0, 1.84, 0], col: c.deep, top: c.tone.clone().lerp(c.lit, 0.8), rough: 0.05 });
}

/* ---------- each garden, and the room it leaves ---------- */

/** Where the middle of a thing stands in its garden, how it is turned, and the most it may measure: it is made as large as
 * fits. */
interface Room {
	at: Vec3;
	turn?: number;
	most: { w?: number; h?: number; d?: number };
	grow: (garden: Garden) => void;
}
const ROOMS: Record<Exclude<Plot, 'raft'>, Room> = {
	house: {
		at: [0.16, 0, 0],
		most: { w: 4.5, h: 4.2, d: 4.2 },
		grow(g) {
			trees(g, [-2.2, -1.2, 2.5, 0.25]);
			bushes(g, [-2.55, 0.35, 0.26], [0.9, -2, 0.36]);
		}
	},
	flats: {
		at: [0, 0, -0.1],
		most: { w: 4.7, h: 4.3, d: 4.3 },
		grow(g) {
			path(g, -0.3);
			trees(g, [-2.1, -0.35, 2.3, 0.25]);
			bushes(g, [-1.8, 0.95, 0.24], [1.5, -1.3, 0.34], [2.2, 1.35, 0.2]);
		}
	},
	tower: {
		at: [0.1, 0, -0.1],
		most: { w: 4.7, h: 4.3, d: 4.3 },
		grow(g) {
			path(g, -0.1);
			trees(g, [-2.25, -0.75, 2.6, 0.45], [-2, 0.75, 1.5, 0.3]);
			bushes(g, [1.35, -1.4, 0.38], [-1.35, 1.6, 0.2]);
		}
	},
	frame: {
		at: [0.1, 0, 0],
		most: { w: 4.7, h: 4.3, d: 4.3 },
		grow(g) {
			trees(g, [-2.3, -0.5, 1.9, 0.3]);
			bushes(g, [-2.2, 0.9, 0.24], [2.2, 1.35, 0.2]);
		}
	},
	car: {
		at: [0, 0.05, 0.02],
		most: { w: 4.75 },
		grow(g) {
			road(g);
			lamp(g.p, g.c, -2.12, -1.62, 3.05, -0.35);
			trees(g, [1.75, -1.72, 2.5, 0.4]);
			bushes(g, [0.75, -2.15, 0.34], [-0.4, 2.3, 0.22], [0.05, 2.38, 0.17]);
		}
	},
	van: {
		at: [0, 0.05, 0.02],
		most: { w: 4.9 },
		grow(g) {
			road(g);
			signpost(g);
			trees(g, [-1.9, -1.72, 2.7, 0.2]);
			bushes(g, [-0.95, -2.2, 0.36], [0.5, 2.36, 0.22], [0.9, 2.3, 0.16]);
		}
	},
	letter: {
		at: [0.05, 0, -0.1],
		most: { h: 3.95 },
		grow(g) {
			path(g, -0.3);
			trees(g, [-2.1, -1.35, 2.3, 0.4]);
			bushes(g, [-2.42, 0.1, 0.34], [-2.1, 0.75, 0.22], [1.85, 1.5, 0.26], [0.9, -1.75, 0.4]);
		}
	},
	door: {
		at: [-0.02, 0, -0.15],
		turn: 0.4,
		most: { h: 3.95 },
		grow(g) {
			path(g, 0);
			potted(g, -2.25, 0.35, 1);
			potted(g, 2.3, -0.5, 0.94);
			bushes(g, [-1.75, 1.5, 0.26], [1.95, 1.15, 0.28], [1.45, 1.8, 0.17], [0.4, -2, 0.36]);
		}
	},
	phone: {
		at: [-0.35, 0, -0.15],
		most: { w: 4.1, h: 3.8 },
		grow(g) {
			path(g, -0.2);
			trees(g, [2.42, 0.1, 2.1, 0.45]);
			bushes(g, [-2.3, 0.05, 0.36], [-2.02, 0.8, 0.22], [2.2, 1.05, 0.26], [1.6, 1.6, 0.17]);
		}
	},
	parcel: {
		at: [0.2, 0, -0.1],
		most: { h: 3.55 },
		grow(g) {
			trees(g, [-2.15, -0.85, 2.5, 0.4]);
			bushes(g, [-2.5, 0.3, 0.26], [2.25, -0.4, 0.36], [2.3, 0.95, 0.24], [1.9, 1.5, 0.18]);
		}
	}
};

/** The scatter of an island whose own came out with a second root as deep as the one its chain hangs from. */
const LAND: Partial<Record<Plot, string>> = { van: 'van 3' };

/** The rock under it: the islands' own, a little shallower, and leaned so that its root is right under the middle and a
 * chain hangs true while it turns. */
function groundOf(own: Stuff, tone: IsleTone, seed: string): Ground {
	const land = isle(own, { tone, r: R, seed, bare: true });
	const [x, y, z] = land.hooks[0] ?? [0, 0, 0];
	const deep = 0.05 * R - y;
	const lean = new own.T.Matrix4().set(1, x / deep, 0, 0, 0, DEEP / deep, 0, 0, 0, z / deep, 1, 0, 0, 0, 0, 1);
	land.node.traverse((one) => {
		if (one instanceof own.T.Mesh) (one as THREE.Mesh).geometry.applyMatrix4(lean);
	});
	return land;
}

/** A debt's thing on its island. The same look is the same thing, to the last leaf. */
export function debtThing(s: Stuff, { tone, pale = false, ...look }: DebtThingOptions): DebtThingModel {
	const { T } = s;
	const { nth = 0, what } = look;
	const { own, slot } = inShade(s, { tone, nth, pale });
	const plot = plotOf(look);
	const c = paintsOf(own, slot);
	const heaps = heapsOf(s);
	const node = new T.Group();
	node.name = what;
	const p = benchOf(s, heaps.poured, heaps.lit, new T.Matrix4());
	const die = s.dice(`debt ${plot}`);
	if (plot === 'raft') raft(p, c, { s, die });
	else {
		const land = groundOf(own, slot, LAND[plot] ?? `debt ${plot}`);
		node.add(land.node);
		const { at, turn = 0, most, grow } = ROOMS[plot];
		grow({ p, c, die, land });
		const say = { ...pictured(look), tone: slot };
		const { w, h, d, x0, x1, z0, z1 } = sizeOf(own, what, say);
		const scale = Math.min((most.w ?? Infinity) / w, (most.h ?? Infinity) / h, (most.d ?? Infinity) / d);
		/* Its own middle goes where it is to stand, not the point it was drawn round. */
		const [x, z] = [((x0 + x1) / 2) * scale, ((z0 + z1) / 2) * scale];
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		const foot: Vec3 = [at[0] - x * cos - z * sin, at[1], at[2] + x * sin - z * cos];
		pour(own, heaps, what, say, { at: foot, turn, scale });
	}
	node.add(pouredOut(s, heaps, what));
	node.updateMatrixWorld(true);
	return {
		node,
		top: new T.Box3().setFromObject(node).max.y,
		hook: plot === 'raft' ? [0, -0.5, 0] : [0, 0.04 - DEEP, 0]
	};
}
