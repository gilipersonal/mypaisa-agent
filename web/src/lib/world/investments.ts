/** Investments (MA-497): a walled garden of clipped trees, one for each holding, the great one at the head of the walk.
 * What is true is in one plane, seen from the front: a crown covers an area true to its amount whatever its shape; its
 * fresh green top is exactly the part of the crown's height that rose; bare twigs over it are what it fell by. three.js
 * comes in through `Stuff`. */
import { isle as makeIsle } from './land.ts';
import { TAU, between, clamp, faceOf, gem, lengthOf, most, nth, strip, wideAt } from './things.ts';
import type { Pair } from './things.ts';
import type {
	Builder,
	IsleModel,
	IsleTone,
	KindMaker,
	PartOptions,
	Stuff,
	ThingModel,
	Vec3,
	WorldThing
} from './types.ts';
import type * as THREE from 'three';

const PI = Math.PI;

/* ---------- the clipped shapes ---------- */

type Shape = 'round' | 'oval' | 'tiered' | 'spread';

interface Clip {
	/** The crown's outline from its foot, for a tree one unit large. */
	crown: readonly Pair[];
	stem: number;
	wide: number;
	high: number;
}

/** What a crown covers from the front when its tree is one unit large. */
const COVER = 0.76;

/** Scales an outline until its front covers `COVER`, so that a shape never says anything about the amount. */
function clip(stem: number, outline: readonly Pair[]): Clip {
	const k = Math.sqrt(COVER / faceOf(outline));
	const crown = outline.map(([r, y]): Pair => [r * k, y * k]);
	return {
		crown,
		stem: stem * k,
		wide: Math.max(...crown.map(([r]) => r * 2)),
		high: nth(crown, crown.length - 1)[1]
	};
}

const CLIPS: Record<Shape, Clip> = {
	round: clip(0.3, [
		[0.27, 0],
		[0.43, 0.11],
		[0.5, 0.31],
		[0.5, 0.55],
		[0.41, 0.77],
		[0.24, 0.91],
		[0, 0.96]
	]),
	oval: clip(0.24, [
		[0.2, 0],
		[0.34, 0.12],
		[0.4, 0.38],
		[0.39, 0.7],
		[0.31, 1.02],
		[0.17, 1.26],
		[0, 1.36]
	]),
	tiered: clip(0.26, [
		[0.36, 0],
		[0.54, 0.1],
		[0.52, 0.25],
		[0.26, 0.37],
		[0.24, 0.43],
		[0.4, 0.5],
		[0.38, 0.63],
		[0.18, 0.74],
		[0.17, 0.79],
		[0.27, 0.86],
		[0.24, 0.98],
		[0, 1.08]
	]),
	spread: clip(0.52, [
		[0.22, 0],
		[0.5, 0.07],
		[0.66, 0.2],
		[0.62, 0.34],
		[0.42, 0.47],
		[0.2, 0.54],
		[0, 0.57]
	])
};

/** The shapes in the order they are planted, two by two, so that each side of the walk has its own mix. */
const PLANTED: readonly Shape[] = ['oval', 'round', 'tiered', 'spread', 'round', 'oval', 'spread', 'tiered'];

/** The smallest a tree is drawn, against the largest. */
const LEAST_TREE = 0.055;
/** How many have a tree of their own before the smallest are poured into one bed. */
const OWN = 40;

/** One record as it is planted. */
interface Tree {
	record: WorldThing;
	clip: Clip;
	shape: Shape;
	/** Its length and its crown's width against the largest tree's length. */
	size: number;
	wide: number;
	/** One of the many small ones that share a bed. */
	low: boolean;
	x: number;
	z: number;
}

/** Puts one tree in, `k` large, its foot at `at`. Gives its height. */
function plant(s: Stuff, b: Builder, tone: IsleTone, tree: Tree, k: number, at: Vec3, r: number): number {
	const { T } = s;
	const { record, clip: shape, low } = tree;
	const small = k < r * 0.19;
	const sides = low ? 5 : small ? 7 : k > r * 0.36 ? 12 : 9;
	const die = s.dice(record.id);
	const turn = die() * TAU;
	const { crown, high, stem } = simpler(shape, low, small);
	const base = s.paint(tone);
	const gold = s.paint('gold');
	const known = record.up !== undefined || record.down !== undefined;
	const up = clamp(record.up ?? 0, 0, 1);
	const down = clamp(record.down ?? 0, 0, 1);
	/* Worth nothing: a bare tree. */
	const dead = !(record.part > 0);

	const put = (solid: THREE.BufferGeometry, o: PartOptions): void => {
		b.add(solid, { ...o, at, scale: k, turn: [0, turn, 0] });
	};
	const bark = s.paint(tone, 'dark');
	if (!low) {
		const trunk: Pair[] = [
			[0.085, 0],
			[0.055, stem * 0.45],
			[0.06, stem + 0.12]
		];
		put(gem(T, trunk, small ? 4 : 6), { col: bark, top: s.paint(tone, 'deep') });
		if (tree.shape === 'spread' && !small)
			for (const a of [0.4, 2.5, 4.6])
				limb([0, stem * 0.52, 0], [Math.sin(a) * 0.3, stem + 0.1, Math.cos(a) * 0.3], 0.036, 0.024, bark);
	}
	if (!dead) crowned();
	return (down > 0 || dead ? bare() : stem + high) * k;

	/** A straight piece of wood between two points of the tree. */
	function limb(from: Vec3, to: Vec3, foot: number, tip: number, col: THREE.Color): void {
		const way = new T.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
		const long = way.length();
		const lean = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize());
		const { x, y, z } = new T.Euler().setFromQuaternion(lean);
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		/* Its ends are too thin to see, so they are left open. */
		const wood = new T.CylinderGeometry(tip, foot, long, low ? 3 : 4, 1, true).translate(0, long / 2, 0);
		b.add(wood, {
			scale: k,
			at: [
				at[0] + (from[0] * cos + from[2] * sin) * k,
				at[1] + from[1] * k,
				at[2] + (from[2] * cos - from[0] * sin) * k
			],
			turn: [x, y, z],
			col
		});
	}

	function crowned(): void {
		const cut = high * (1 - up);
		const slice = (y0: number, y1: number, fat: number): THREE.BufferGeometry => {
			const rings = between(crown, y0, y1).map(([wide, y]): Pair => [wide * fat, y + stem]);
			if (y0 > 0) rings.unshift([wideAt(crown, y0) * 0.9, y0 + stem]);
			if (y1 < high) rings.push([0, y1 + stem]);
			return gem(T, rings, sides, low ? 0 : 0.03, die);
		};
		if (up < 1) {
			/* One whose rise is not known is paler, and plain. */
			const leaf = base.clone().lerp(gold, known ? 0.1 : 0.6);
			const shine = known ? gold : gold.clone().lerp(s.paint('cream'), 0.35);
			put(slice(0, cut, 1), {
				col: known ? base.clone().lerp(s.paint(tone, 'deep'), 0.6) : leaf,
				top: leaf.clone().lerp(shine, known ? 0.2 : 0.6),
				rough: known ? 0.07 : 0.02
			});
		}
		if (up > 0) {
			const fresh = s.night ? s.paint('c3') : s.paint('leaf');
			put(slice(cut, high, 1.035), {
				col: s.night ? fresh.clone().lerp(gold, 0.1) : fresh.clone().lerp(s.paint('c3'), 0.4),
				top: fresh.clone().lerp(gold, s.night ? 0.36 : 0.24),
				rough: 0.06
			});
		}
	}

	/** Bare wood in the shape the crown had, as high over what is left as the part that went. Gives where it ends. */
	function bare(): number {
		const from = dead ? stem : stem + high;
		/* A small fall is still a few twigs, or nobody would see it. */
		const over = dead ? high : Math.max(high * down, high * 0.2);
		const wood = s.paint(tone, 'deep').lerp(s.paint(tone, 'lit'), s.night ? 0.5 : 0.15);
		const spread = wideAt(shape.crown, high * 0.55) * (dead ? 0.95 : 0.62);
		limb([0, from - 0.06, 0], [0, from + over, 0], 0.03, 0.012, wood);
		for (let i = 0; i < (low ? 2 : 6); i++) {
			const [a, f] = [i * 2.4, 0.1 + i * 0.11];
			const far = spread * (1 - f * 0.6);
			const tip: Vec3 = [Math.sin(a) * far, from + over * Math.min(0.98, f + 0.38), Math.cos(a) * far];
			limb([0, from + over * f, 0], tip, 0.022, 0.01, wood);
		}
		return from + over;
	}
}

/** A crown with fewer rings for a tree that is seen small, still covering what it did. */
function simpler(shape: Clip, low: boolean, small: boolean): { crown: readonly Pair[]; high: number; stem: number } {
	const { crown, high, stem } = shape;
	if (!low && !small) return { crown, high, stem };
	const last = crown.length - 1;
	const fewer: Pair[] = low
		? [nth(crown, 0), [wideAt(crown, high * 0.4), high * 0.4], [0, high]]
		: crown.filter((_, i) => i % 2 === 0 || last > 8 || i === last);
	const even = Math.sqrt(COVER / faceOf(fewer));
	return { crown: fewer.map(([r, y]): Pair => [r * even, y * even]), high: high * even, stem };
}

/* ---------- the rows ---------- */

type Side = -1 | 1;
const SIDES: readonly Side[] = [-1, 1];

interface Half {
	side: Side;
	trees: Tree[];
	/** How far the ground goes on this side, and how much of it is taken. */
	room: number;
	taken: number;
}

interface Row {
	z: number;
	/** How deep its largest tree is. */
	deep: number;
	/** The great tree, at the head of the walk. */
	middle: Tree | null;
	halves: [Half, Half];
}

interface Garden {
	rows: Row[];
	/** How large the largest tree is. */
	scale: number;
	/** Half the width of the walk. */
	aisle: number;
	back: number;
	/** Where a row lies at a distance from the walk: the rows bend round the great tree. */
	bend: (z: number, x: number) => number;
}

/** Plans the rows from the back, the great ones first, each side of the walk filled in turn, as large as the ground
 * allows, and stands every tree in its place. */
function gardenOf(land: IsleModel, r: number, trees: readonly Tree[]): Garden {
	const count = trees.length;
	const aisle = 0.075 * r;
	const back = -land.edge(-PI / 2) * 0.82;
	const front = land.edge(PI / 2) * 0.64;
	const bend = (z: number, x: number): number => z * (1 - 0.2 * (x / r) ** 2);

	/** How far the ground goes to one side at a depth. The rows are tried many times, so each is worked out once. */
	const known = new Map<string, number>();
	const roomAt = (z: number, side: Side): number => {
		const key = `${String(Math.round((z / r) * 60))}|${String(side)}`;
		const before = known.get(key);
		if (before !== undefined) return before;
		let x = 0;
		while (x < r * 1.3 && Math.hypot(x, z) < land.edge(Math.atan2(z, side * x)) * 0.9) x += r * 0.02;
		known.set(key, x);
		return x;
	};
	/* No row before the last is so full that the ones after it are left bare. */
	const caps = count > 14 ? [3, 5, 8] : count > 7 ? [3, 4, 6] : count > 3 ? [3, 4] : [3];

	/** The rows when the largest tree is `scale` large, or null when they do not all fit. */
	function lay(scale: number): Row[] | null {
		const rows: Row[] = [];
		let i = 0;
		let z = back;
		let before = 0;
		while (i < count) {
			const deep = nth(trees, i).wide * scale;
			z += rows.length ? (before + deep) * 0.48 : deep * 0.36;
			if (z > front) return null;
			const middle = rows.length ? null : nth(trees, i++);
			const taken = middle ? middle.wide * scale * 0.56 : aisle;
			const halves: [Half, Half] = [
				{ side: -1, trees: [], room: roomAt(z, -1), taken },
				{ side: 1, trees: [], room: roomAt(z, 1), taken }
			];
			const [left, right] = halves;
			const cap = caps[rows.length] ?? Infinity;
			for (; i < count && left.trees.length + right.trees.length + (middle ? 1 : 0) < cap; i++) {
				const tree = nth(trees, i);
				const wide = tree.wide * scale * 1.1;
				const [first, second] = left.room - left.taken >= right.room - right.taken ? [left, right] : [right, left];
				const half = [first, second].find((one) => one.taken + wide <= one.room);
				if (!half) break;
				half.taken += wide;
				half.trees.push(tree);
			}
			if (!middle && !left.trees.length && !right.trees.length) return null;
			rows.push({ z, deep, middle, halves });
			before = deep;
		}
		return rows;
	}

	const largest = r * (count === 1 ? 0.88 : count < 7 ? 0.64 : 0.62);
	/* A crowd may need the least tree smaller still: the scale goes down until every one has its place. */
	let least = 0.05 * r;
	while (count && !lay(least)) least /= 2;
	let scale = count ? most(least, largest, (d) => lay(d) !== null) : 0.5 * r;
	let rows = planted();
	/* All shrink, on one scale, until no tree stands in another's crown. */
	for (let tries = 0; tries < 12 && crowding(trees, scale) < 1; tries++) {
		scale *= 0.96;
		rows = planted();
	}
	return { rows, scale, aisle, back, bend };

	/** Stands every tree. What room is left over goes between the rows, and between the trees of a row. */
	function planted(): Row[] {
		const rows = lay(scale) ?? [];
		const loose = Math.max(0, front - (rows.at(-1)?.z ?? front));
		rows.forEach((row, i) => {
			row.z += rows.length > 1 ? ((loose * i) / (rows.length - 1)) * 0.92 : loose * 0.14;
			if (row.middle) row.middle.z = row.z;
			for (const half of row.halves) {
				/* The row before the great tree has its tall ones outside, so that it is framed and not hidden; the rows
				 * after it take turns. */
				if (i % 2) half.trees.reverse();
				const free = half.room * 0.98 - half.taken;
				/* Every other row stands a little further out, so that its trees look through the gaps of the one before. */
				const first = half.trees[0];
				const shy = i && i % 2 === 0 && first ? Math.min(Math.max(0, free) * 0.6, first.wide * scale * 0.55) : 0;
				const gap = first ? Math.min((free - shy) / half.trees.length, scale * (count < 8 ? 0.5 : 0.2)) : 0;
				let x = (row.middle ? row.middle.wide * scale * 0.56 : aisle) + shy;
				for (const tree of half.trees) {
					const step = gap * 0.5 + tree.wide * scale * 0.55;
					x += step;
					tree.x = half.side * x;
					tree.z = bend(row.z, x);
					x += step;
				}
				half.taken = x;
			}
		});
		return rows;
	}
}

/** How far apart the two closest trees stand, against the larger one's crown; under 1 one stands in the other's. */
function crowding(trees: readonly Tree[], scale: number): number {
	let least = Infinity;
	for (const [i, a] of trees.entries())
		for (const b of trees.slice(0, i))
			least = Math.min(least, Math.hypot(a.x - b.x, a.z - b.z) / ((Math.max(a.wide, b.wide) * scale) / 2));
	return least;
}

/* ---------- the garden itself ---------- */

/** The beds, the walk, the wall, the gate and what stands about in them. */
function grounds(s: Stuff, tone: IsleTone, land: IsleModel, r: number, garden: Garden, count: number): THREE.Group {
	const { T } = s;
	const b = s.build();
	const die = s.dice('garden');
	const { rows, scale, aisle, back, bend } = garden;
	const base = s.paint(tone);
	const deep = s.paint(tone, 'deep');
	const pale = s.paint(tone, 'pale');
	const cream = s.paint('cream');
	const gold = s.paint('gold');
	/** The gate, and where the walk ends before the great tree. */
	const gate = land.edge(PI / 2) * 0.83;
	const first = rows[0];
	const end = first ? first.z + (first.middle ? first.middle.wide * scale * 0.3 : 0) : back;

	beds();
	walk();
	if (count < 8 && gate - end > 0.4 * r) hedges();
	wall();
	gateway();
	bench();
	lamps();
	if (first?.middle && first.middle.wide * scale > 0.3 * r) ladder(first.middle);
	return b.done('garden');

	/** Each row stands in its own bed of turned earth; the pale ground between them is where you walk. */
	function beds(): void {
		const soil = s.paint(tone, 'lit').lerp(pale, 0.35);
		for (const row of rows) {
			const half = clamp(row.deep * 0.24, 0.03 * r, 0.085 * r);
			for (const { side, trees, taken, room } of row.halves) {
				if (!trees.length && !row.middle) continue;
				const from = row.middle ? 0 : aisle * 1.1;
				const to = row.middle && !trees.length ? row.middle.wide * scale * 0.4 : Math.min(taken + 0.01 * r, room);
				const parts = 7;
				const line = (way: Side): Pair[] =>
					Array.from({ length: parts + 1 }, (_, q): Pair => {
						const x = from + ((to - from) * q) / parts;
						return [side * x, bend(row.z, x) + way * half * (q === parts ? 0.55 : 1)];
					});
				b.add(strip(T, line(-1), line(1), -0.01 * r, 0.008 * r), { col: soil, rough: 0.025 });
			}
		}
	}

	/** Flagstones from the gate to the great tree, no two the same. */
	function walk(): void {
		const stone = pale.clone().lerp(s.paint(tone, 'wash'), 0.5);
		for (let z = gate + 0.03 * r; z > end;) {
			const step = r * (0.085 + die() * 0.03);
			b.box(aisle * (1.36 + die() * 0.3), 0.013 * r, step * 0.8, {
				at: [(die() - 0.5) * aisle * 0.22, 0, z - step / 2],
				turn: [0, (die() - 0.5) * 0.12, 0],
				col: stone,
				rough: 0.03
			});
			z -= step;
		}
	}

	/** With few trees there is room for a low clipped hedge along the walk, open where a row crosses it. */
	function hedges(): void {
		const [from, to] = [end + 0.09 * r, gate - 0.2 * r];
		const cross = rows[1]?.z;
		const runs: Pair[] =
			cross === undefined
				? [[from, to]]
				: [
						[from, cross - 0.1 * r],
						[cross + 0.1 * r, to]
					];
		for (const side of SIDES) {
			const x = side * aisle * 1.35;
			for (const [z0, z1] of runs) {
				if (z1 - z0 < 0.12 * r) continue;
				b.box(0.055 * r, 0.05 * r, z1 - z0, {
					at: [x, 0, (z0 + z1) / 2],
					col: deep.clone().lerp(base, 0.5),
					top: base.clone().lerp(gold, 0.3)
				});
				for (const z of [z0, z1])
					b.ball(0.042 * r, { at: [x, 0.062 * r, z], col: base, top: base.clone().lerp(gold, 0.4) });
			}
		}
	}

	/** The wall round the back, cream with a coping, and a pillar at each end. */
	function wall(): void {
		const high = 0.13 * r;
		const parts = 12;
		const line = (far: number): Pair[] =>
			Array.from({ length: parts + 1 }, (_, i): Pair => {
				const a = -PI / 2 - 1.36 + (2.72 * i) / parts;
				const edge = land.edge(a) * far;
				return [Math.cos(a) * edge, Math.sin(a) * edge];
			});
		b.add(strip(T, line(0.925), line(0.885), -0.02 * r, high), { col: cream.clone().lerp(pale, 0.35), top: cream });
		b.add(strip(T, line(0.937), line(0.873), high, high + 0.022 * r), { col: base });
		const middle = line(0.905);
		for (const [x, z] of [nth(middle, 0), nth(middle, parts)]) {
			b.box(0.062 * r, high * 1.3, 0.062 * r, { at: [x, 0, z], col: cream });
			b.drum(0.052 * r, 0, 0.055 * r, { at: [x, high * 1.3, z], sides: 4, turn: [0, PI / 4, 0], col: base });
		}
	}

	/** Two posts a side and a small tiled roof you walk in under, a lamp in it. */
	function gateway(): void {
		const [wide, high, thick] = [aisle * 1.08, 0.15 * r, 0.038 * r];
		for (const side of SIDES) {
			for (const way of SIDES)
				b.box(0.024 * r, high, 0.024 * r, { at: [side * wide, 0, gate + way * thick], col: cream });
			b.box(0.018 * r, 0.05 * r, thick * 2, { at: [side * wide, 0.03 * r, gate], col: base });
			b.box(0.03 * r, 0.018 * r, thick * 2.5, { at: [side * wide, high, gate], col: deep });
		}
		const on: Vec3 = [0, high + 0.012 * r, gate];
		b.roof(wide * 2.9, 0.104 * r, thick * 3.1, { at: on, col: base, top: base.clone().lerp(gold, 0.35) });
		b.roof(wide * 1.9, 0.068 * r, thick * 3.2, { at: on, col: cream });
		b.box(0.026 * r, 0.036 * r, 0.026 * r, { at: [0, high - 0.03 * r, gate + thick], col: gold, glow: true });
	}

	/** A bench by the gate. */
	function bench(): void {
		const a = PI * 0.635;
		const far = land.edge(a) * 0.83;
		const turn = 0.3;
		const seat = 0.05 * r;
		const plank = (w: number, h: number, d: number, [x, y, z]: Vec3): void => {
			b.box(w * r, h * r, d * r, {
				at: [
					Math.cos(a) * far + (x * Math.cos(turn) + z * Math.sin(turn)) * r,
					y,
					Math.sin(a) * far + (z * Math.cos(turn) - x * Math.sin(turn)) * r
				],
				turn: [0, turn, 0],
				col: base,
				top: s.paint(tone, 'lit')
			});
		};
		plank(0.17, 0.013, 0.055, [0, seat, 0]);
		plank(0.17, 0.034, 0.012, [0, seat + 0.028 * r, -0.03]);
		for (const side of SIDES) {
			plank(0.014, 0.05, 0.05, [side * 0.07, 0, 0]);
			plank(0.012, 0.05, 0.012, [side * 0.07, seat, -0.03]);
		}
	}

	/** Two low lamps on the walk. */
	function lamps(): void {
		const ink = s.paint('ink');
		for (const side of SIDES) {
			const at = (y: number): Vec3 => [side * 0.2 * r, y * r, gate * 0.99];
			b.drum(0.008 * r, 0.006 * r, 0.085 * r, { at: at(0), sides: 4, col: ink });
			b.box(0.026 * r, 0.032 * r, 0.026 * r, { at: at(0.085), col: gold, glow: true });
			b.drum(0.026 * r, 0, 0.018 * r, { at: at(0.117), sides: 4, turn: [0, PI / 4, 0], col: ink });
		}
	}

	/** A ladder against the great tree, for whoever picks. */
	function ladder(great: Tree): void {
		const k = scale * great.size;
		const [z0, z1] = [great.z + 0.86 * k, great.z + 0.47 * k];
		const x = 0.24 * k;
		const high = (CLIPS.round.stem + CLIPS.round.high * 0.42) * k;
		const col = s.paint(tone, 'lit').lerp(cream, 0.35);
		const lean: Vec3 = [-Math.atan2(z0 - z1, high), 0, 0];
		const long = Math.hypot(high, z0 - z1);
		for (const side of SIDES) b.box(0.022 * k, long, 0.022 * k, { at: [x + side * 0.06 * k, 0, z0], turn: lean, col });
		for (let i = 1; i < 6; i++)
			b.box(0.12 * k, 0.014 * k, 0.014 * k, { at: [x, (high * i) / 6, z0 - ((z0 - z1) * i) / 6], col });
	}
}

export const investments: KindMaker = (s, { things: records, r, tone, seed = 'orchard11' }) => {
	const node = new s.T.Group();
	node.name = 'investments';
	const land = makeIsle(s, { tone, r, seed });
	node.add(land.node);

	const count = records.length;
	const trees = records.map((record, i): Tree => {
		const shape = i ? nth(PLANTED, Math.floor((i - 1) / 2) % PLANTED.length) : 'round';
		const size = Math.max(LEAST_TREE, lengthOf(record));
		const low = count > OWN && i >= OWN - 8;
		return { record, shape, clip: CLIPS[shape], size, wide: CLIPS[shape].wide * size, low, x: 0, z: 0 };
	});
	const garden = gardenOf(land, r, trees);
	node.add(grounds(s, tone, land, r, garden, count));

	const things: Record<string, ThingModel> = {};
	const bed = s.build();
	/* The earth of the beds is a little over the ground. */
	const earth = 0.008 * r;
	for (const tree of trees) {
		const { record, low, size, wide, x, z } = tree;
		const at: Vec3 = [x, earth, z];
		const k = garden.scale * size;
		const own = low ? bed : s.build();
		const h = plant(s, own, tone, tree, k, low ? at : [0, 0, 0], r);
		let one: THREE.Group | null = null;
		if (!low) {
			one = own.done(record.id);
			one.position.set(...at);
			node.add(one);
		}
		things[record.id] = { at, h, r: (wide * garden.scale) / 2, node: one };
	}
	if (trees.some(({ low }) => low)) node.add(bed.done('bed'));
	return { node, hooks: land.hooks, things };
};
