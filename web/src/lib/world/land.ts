/** The ground everything stands on, what is owed, and Property (MA-497). A unit is about a storey; y is up, the land's top
 * is y = 0 and the front faces +z. An island's top covers exactly `Math.PI * r * r` and a stone's `w * w`, so what is
 * owned and what is owed can be compared by eye. Every shape is drawn from its seed, so it never moves between visits. */
import type * as THREE from 'three';
import { PLOT, SQUARE, coatOf, drawHome, houseGarden, siteOf, tree } from './homes.ts';
import type { Coat, Form, Point, Site } from './homes.ts';
import { PI, TAU, areaOf, close, heightOver, round, sew, solidOf, spreadOf } from './shapes.ts';
import type { Corner, Triangle } from './shapes.ts';
import type {
	IsleModel,
	IsleTone,
	KindMaker,
	PaintStep,
	PaintTone,
	Stuff,
	ThingModel,
	Vec3,
	WorldThing
} from './types.ts';

/* ---------- an island ---------- */

export interface Ground extends IsleModel {
	/** How low its rock comes under a point; null outside it. */
	under(x: number, z: number): number | null;
}

export interface IsleOptions {
	tone: IsleTone;
	r: number;
	/** Its shape; the tone when left out. */
	seed?: string;
	/** No tufts or pebbles along the rim: for an island whose edge is sand. */
	bare?: boolean;
}

/** The rock from the turf down, a ring at a time: how many corners, how wide, how deep, how uneven. */
const ROCK: readonly (readonly [number, number, number, number])[] = [
	[20, 0.93, 0.05, 0],
	[15, 0.965, 0.2, 0.05],
	[15, 0.9, 0.3, 0.05],
	[15, 0.925, 0.335, 0.05],
	[13, 0.74, 0.45, 0.1],
	[10, 0.56, 0.62, 0.12],
	[7, 0.33, 0.8, 0.14],
	[5, 0.15, 0.95, 0.1]
];

/** Where chains hang after the root, as parts of the way out: the flanks, front pairs first. */
const FLANKS: readonly (readonly [number, number])[] = [
	[0.86, 0.3],
	[-0.86, 0.3],
	[0.62, 0.62],
	[-0.62, 0.62],
	[0.3, 0.8],
	[-0.3, 0.8],
	[0.8, -0.35],
	[-0.8, -0.35],
	[0.4, -0.78],
	[-0.4, -0.78]
];

/** The coast: a slow wave, a quicker one and a nick here and there, then scaled so that its area is true. */
function coastOf(r: number, die: () => number): [number, number][] {
	const spread = spreadOf(die);
	const [slow, quick, small] = [die() * TAU, die() * TAU, die() * TAU];
	const count = 26;
	const rough = Array.from({ length: count }, (_, i): [number, number] => {
		const a = ((i + spread(0.22)) / count) * TAU;
		const out =
			1 +
			0.055 * Math.sin(2 * a + slow) +
			0.045 * Math.sin(3 * a + quick) +
			0.03 * Math.sin(5 * a + small) +
			spread(0.022);
		return [Math.cos(a) * out, Math.sin(a) * out];
	});
	const k = r * Math.sqrt(PI / areaOf(rough));
	return rough.map(([x, z]) => [x * k, z * k]);
}

/** How far the land goes at an angle: 0 is +x, a quarter turn is the front. */
function reachOf(coast: readonly (readonly [number, number])[], r: number): (angle: number) => number {
	return (angle) => {
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		for (let j = 0; j < coast.length; j++) {
			const p = round(coast, j);
			const q = round(coast, j + 1);
			const [ex, ez] = [q[0] - p[0], q[1] - p[1]];
			const across = c * ez - s * ex;
			if (Math.abs(across) < 1e-9) continue;
			const far = (p[0] * ez - p[1] * ex) / across;
			const along = (p[0] * s - p[1] * c) / across;
			if (far > 0 && along >= -1e-6 && along <= 1 + 1e-6) return far;
		}
		return r;
	};
}

export function isle(s: Stuff, o: IsleOptions): Ground {
	const { T } = s;
	const { tone, r } = o;
	const paint = (of: PaintTone, step?: PaintStep) => s.paint(of, step);
	const die = s.dice(`isle ${o.seed ?? tone}`);
	const spread = spreadOf(die);
	const b = s.build();
	const coast = coastOf(r, die);
	const edge = reachOf(coast, r);

	/** Shares triangles out among some shades, so that no two broad facets side by side are quite the same. */
	function shades(triangles: readonly Triangle[], colours: readonly THREE.Color[], rough: number): void {
		const heaps: Triangle[][] = colours.map(() => []);
		for (const triangle of triangles) round(heaps, Math.floor(die() * colours.length)).push(triangle);
		heaps.forEach((heap, i) => {
			if (heap.length) b.add(solidOf(T, heap), { col: round(colours, i), rough });
		});
	}

	/* The top: flat where things stand, turning down at the rim, a meadow of broad facets. */
	const ground = paint(tone, 'pale');
	const light = paint(tone, 'wash');
	const turf = paint(tone, 'lit');
	const rim = coast.map(([x, z]): Corner => [x, -0.028 * r + spread(0.004) * r, z]);
	const flat = coast.map(([x, z]): Corner => [x * 0.94, 0, z * 0.94]);
	const heart: Corner = [spread(0.1) * r, 0, spread(0.1) * r];
	const meadow = (count: number, out: number): Corner[] =>
		Array.from({ length: count }, (_, i) => {
			const a = ((i + spread(0.3)) / count) * TAU;
			const l = edge(a) * out * (1 + spread(0.1));
			return [Math.cos(a) * l, 0, Math.sin(a) * l];
		});
	const outer = meadow(13, 0.7);
	const inner = meadow(7, 0.4);
	const top = [...sew(flat, outer), ...sew(outer, inner), ...close(inner, heart)];
	b.add(solidOf(T, sew(flat, rim)), { col: ground.clone().lerp(light, 0.6), rough: 0.012 });
	shades(
		top.map(([p, q, v]): Triangle => [p, v, q]),
		[ground, ground.clone().lerp(turf, 0.16), ground.clone().lerp(light, 0.22)],
		0.012
	);

	/* The lip: turf that hangs over the rock in tongues, mostly short, a long one here and there and never two together. */
	const fringe: Corner[] = [];
	let tongue = 0;
	coast.forEach(([x, z], i) => {
		const [nx, nz] = round(coast, i + 1);
		const cut = 0.3 + die() * 0.4;
		tongue = tongue > 0.5 ? die() * 0.35 : die();
		fringe.push([x * 1.012, -(0.06 + tongue * tongue * 0.15) * r, z * 1.012]);
		fringe.push([(x + (nx - x) * cut) * 1.006, -(0.045 + die() * 0.045) * r, (z + (nz - z) * cut) * 1.006]);
	});
	const tuck = fringe.map(([x, y, z]): Corner => [x * 0.9, y + 0.035 * r, z * 0.9]);
	b.add(solidOf(T, sew(rim, fringe)), { col: turf.clone().lerp(paint(tone), 0.12), top: ground, rough: 0.03 });
	b.add(solidOf(T, sew(fringe, tuck)), { col: paint(tone, 'deep'), rough: 0.03 });

	/* The rock: broad planes, a seam of paler stone, a step, then drawn down to a root off the middle, with three spurs. */
	const root = [spread(0.2), spread(0.12)] as const;
	const deep = 1 + die() * 0.18;
	const from = die() * TAU;
	const dip = die() * TAU;
	const spurs = [0, 1, 2].map((i) => {
		const a = from + i * 2.1 + spread(0.5);
		const out = 0.44 + die() * 0.14;
		return { x: Math.cos(a) * out, z: Math.sin(a) * out, high: 0.14 + die() * 0.2, wide: 0.2 + die() * 0.07 };
	});
	/* The seam's three rings share their corners' angles and waves, so that it reads as one band. */
	const seam = Array.from({ length: 15 }, (_, i) => ({
		out: spread(0.05),
		y: spread(0.035),
		a: ((i + spread(0.28)) / 15) * TAU,
		sag: Math.pow(die(), 1.8) * 0.085 - 0.006,
		first: spread(0.05)
	}));
	const rings = ROCK.map(([count, wide, down, uneven], j) =>
		Array.from({ length: count }, (_, i): Corner => {
			const band = j > 0 && j < 4 ? round(seam, i) : null;
			const a = band ? band.a : ((i + 0.5 * (j % 2) + spread(0.26)) / count) * TAU;
			const pull = Math.pow(down, 1.6);
			const out = (wide * (1 + (band ? (j === 1 ? band.first : band.out) : spread(uneven))) * edge(a)) / r;
			const x = Math.cos(a) * out + root[0] * pull;
			const z = Math.sin(a) * out + root[1] * pull;
			let y = (band && j === 3 ? 0.31 + band.sag : down) * deep;
			if (j) y += (band ? band.y : spread(0.035)) + 0.035 * Math.sin(a + dip);
			if (j > 3)
				for (const spur of spurs)
					y += spur.high * Math.exp(-((x - spur.x) ** 2 + (z - spur.z) ** 2) / (spur.wide * spur.wide));
			return [x * r, -y * r, z * r];
		})
	);
	const tip: Corner = [root[0] * r * 1.2, -deep * 1.12 * r, root[1] * r * 1.2];
	const base = paint(tone);
	const dark = paint(tone, 'dark');
	const pale = base.clone().lerp(turf, 0.75);
	const rock: Triangle[] = [];
	rings.forEach((ring, i) => {
		const below = rings[i + 1];
		const skin = below ? sew(ring, below) : close(ring, tip);
		const low = Math.max(0, i - 2) * 0.065;
		rock.push(...skin);
		if (i === 2) b.add(solidOf(T, skin), { col: pale.clone().lerp(ground, 0.08), rough: 0.07 });
		else
			shades(
				skin,
				[
					base.clone().lerp(dark, low),
					base.clone().lerp(pale, 0.34).lerp(dark, low),
					base.clone().lerp(dark, 0.36 + low)
				],
				0.05
			);
	});
	const under = (x: number, z: number): number | null => {
		const heights = rock.map((triangle) => heightOver(triangle, x, z)).filter((y) => y !== null);
		return heights.length ? Math.min(...heights) : null;
	};

	/* Roots leave the rock below the turf, curl out and hang. */
	const up = new T.Vector3(0, 1, 0);
	for (let i = 0; i < 7; i++) {
		const a = ((i + 0.5 + spread(0.3)) / 7) * TAU;
		const out = edge(a) * (0.86 + die() * 0.06);
		const long = (0.2 + die() * 0.26) * r;
		const bend = spread(0.09) * r;
		const points = [0, 0.25, 0.5, 0.75, 1].map((f) => {
			const l = out * (1 + Math.sin(f * 2.2) * 0.075);
			const curl = Math.sin(f * 3) * bend;
			return new T.Vector3(
				Math.cos(a) * l - curl * Math.sin(a),
				-0.15 * r - long * f,
				Math.sin(a) * l + curl * Math.cos(a)
			);
		});
		points.slice(1).forEach((to, q) => {
			const start = round(points, q);
			const way = to.clone().sub(start);
			const turn = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, way.clone().normalize()));
			const thick = 0.013 * r * (1 - q * 0.21);
			b.drum(thick, thick * 0.78, way.length() * 1.04, {
				sides: 4,
				at: [start.x, start.y, start.z],
				turn: [turn.x, turn.y, turn.z],
				col: dark
			});
		});
	}

	/* Loose pieces that never quite fell. */
	for (let i = 0; i < 5; i++) {
		const a = from + i * 1.35 + spread(0.35);
		const out = (0.5 + die() * 0.42) * r;
		const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
		const size = (0.032 + die() * 0.04) * r;
		b.ball(size, {
			fine: 0,
			at: [x, (under(x, z) ?? -0.4 * r) - (0.13 + die() * 0.16) * r, z],
			turn: [die() * 3, die() * 3, die() * 3],
			scale: [1.25, 0.95, 0.8],
			col: paint(tone, i % 2 ? 'base' : 'deep'),
			rough: 0.08
		});
	}

	/* Along the rim, tufts and a few pebbles, low enough to stand in front of anything. */
	for (let i = 0; i < (o.bare ? 0 : 15); i++) {
		const a = ((i + spread(0.4)) / 15) * TAU;
		const out = edge(a) * (0.9 + die() * 0.055);
		const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
		if (i % 5 === 3) {
			const size = (0.018 + die() * 0.014) * r;
			b.ball(size, {
				fine: 0,
				at: [x, 0.004 * r, z],
				turn: [die() * 3, die() * 3, 0],
				scale: [1.3, 0.8, 1],
				col: turf
			});
			continue;
		}
		for (const side of [-1, 0, 1])
			b.drum(0.009 * r, 0, (0.04 + die() * 0.03) * r, {
				sides: 3,
				at: [x + side * 0.013 * r, -0.012 * r, z + spread(0.008) * r],
				turn: [spread(0.25), die() * 3, side * -0.38],
				col: base,
				top: turf
			});
	}

	const hooks: Vec3[] = FLANKS.map(([fx, fz]) => {
		const a = Math.atan2(fz, fx);
		const out = Math.hypot(fx, fz) * edge(a) * 0.88;
		const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
		return [x, (under(x, z) ?? -0.2 * r) + 0.025 * r, z];
	});
	hooks.unshift([tip[0], tip[1] + 0.05 * r, tip[2]]);

	return {
		node: b.done('isle'),
		r,
		hooks,
		edge,
		under,
		inside: (x, z, margin = 0) => Math.hypot(x, z) + margin <= edge(Math.atan2(z, x))
	};
}

/* ---------- what is owed ---------- */

export interface StoneModel {
	node: THREE.Object3D;
	/** Its height and its width: half as high as it is wide. */
	h: number;
	w: number;
	/** Where the end of its chain goes. */
	eye: Vec3;
}

/** A rough block whose outline from above covers exactly `w * w`, with an iron eye on top for its chain. */
export function stone(s: Stuff, o: { w: number; seed?: string }): StoneModel {
	const { T } = s;
	const { w } = o;
	const die = s.dice(`stone ${o.seed ?? w.toFixed(3)}`);
	const spread = spreadOf(die);
	const b = s.build();
	/** A square ring with its corners cut off, `out` of its full width at the height `y`. */
	const ring = (cut: number, out: number, y: number, uneven: number): Corner[] => {
		const c = 0.5 - cut;
		const outline: [number, number][] = [
			[0.5, -c],
			[0.5, c],
			[c, 0.5],
			[-c, 0.5],
			[-0.5, c],
			[-0.5, -c],
			[-c, -0.5],
			[c, -0.5]
		];
		return outline.map(([x, z]) => [x * out + spread(uneven), y + spread(uneven), z * out + spread(uneven)]);
	};
	const belt = ring(0.045, 1, 0.3, 0);
	const k = w / Math.sqrt(areaOf(belt.map(([x, , z]) => [x, z])));
	const foot = ring(0.05, 0.97, 0, 0);
	const hip = ring(0.06, 0.99, 0.13, 0.007);
	const neck = ring(0.05, 0.992, 0.455, 0.005);
	const crown = ring(0.07, 0.93, 0.5, 0);
	const middle: Corner = [spread(0.1), 0.5, spread(0.1)];

	const ink = s.paint('ink');
	const face = s.paint('stone').lerp(ink, s.night ? 0.3 : 0);
	const top = face.clone().lerp(new T.Color(s.night ? '#C9D6F2' : '#AEBEDC'), s.night ? 0.3 : 0.42);
	b.add(solidOf(T, sew(hip, foot)), { col: face.clone().lerp(ink, 0.2), scale: k, rough: 0.05 });
	b.add(solidOf(T, sew(belt, hip)), { col: face, scale: k, rough: 0.07 });
	b.add(solidOf(T, sew(neck, belt)), { col: face.clone().lerp(top, 0.25), scale: k, rough: 0.07 });
	b.add(solidOf(T, sew(crown, neck)), { col: top, scale: k, rough: 0.06 });
	b.add(
		solidOf(
			T,
			crown.map((corner, i): Triangle => [middle, round(crown, i + 1), corner])
		),
		{
			col: top,
			scale: k,
			rough: 0.03
		}
	);

	/* Chisel marks on the faces that are seen. */
	const mark = s.paint('stone', 'dark');
	const marks: Vec3[] = [
		[-0.3, 0.33, 0],
		[0.24, 0.2, 0.3],
		[0.02, 0.4, -0.2],
		[-0.12, 0.17, 0.2]
	];
	marks.forEach(([along, y, lean], i) => {
		const side = i % 2 ? 0.495 : -0.495;
		b.add(new T.BoxGeometry(0.1 + die() * 0.05, 0.012, 0.012), {
			at: [along * k, y * k, 0.495 * k],
			turn: [0, 0, lean],
			scale: k,
			col: mark
		});
		b.add(new T.BoxGeometry(0.012, 0.012, 0.1 + die() * 0.05), {
			at: [side * k, y * k, along * k],
			turn: [lean, 0, 0],
			scale: k,
			col: mark
		});
	});

	const h = w * 0.5;
	const iron = ink.clone().lerp(s.paint('stone', 'lit'), s.night ? 0.55 : 0.08);
	b.drum(0.075 * w, 0.06 * w, 0.03 * w, { at: [0, h, 0], sides: 8, col: iron });
	b.add(new T.TorusGeometry(0.05 * w, 0.014 * w, 5, 12), { at: [0, h + 0.055 * w, 0], col: iron, soft: true });
	return { node: b.done('stone'), h, w, eye: [0, h + 0.09 * w, 0] };
}

/** A chain that hangs from its own y = 0 down, `links * pitch` long. */
export function chain(s: Stuff, o: { links?: number; pitch?: number }): { node: THREE.Object3D; h: number } {
	const { T } = s;
	const links = Math.max(1, Math.round(o.links ?? 6));
	const pitch = o.pitch ?? 0.3;
	const b = s.build();
	const iron = s.paint('ink').lerp(s.paint('stone', 'lit'), s.night ? 0.6 : 0.12);
	const link = new T.TorusGeometry(pitch * 0.34, pitch * 0.1, 5, 10).scale(1, 1.62, 1);
	for (let i = 0; i < links; i++)
		b.add(link, { at: [0, -(i + 0.5) * pitch, 0], turn: [0, i % 2 ? PI / 2 : 0, 0], col: iron, soft: true });
	return { node: b.done('chain'), h: links * pitch };
}

/* ---------- Property: the homes in their streets ---------- */

/** How high each form stands for the way homes are placed, in storeys of its plot. */
const TALL: Record<Form, number> = { house: 4.9, flats: 6.6, tower: 11.8, villa: 2.6, frame: 8.2, cottage: 2.8 };
/** The forms of those after the family house, in turn. */
const NEXT = ['flats', 'tower', 'villa'] as const;

/** Over this many, the small ones share one mesh. */
const MANY = 40;

/** What takes up room on the land, seen from above and from the front. */
interface Taken {
	x: number;
	z: number;
	w: number;
	d: number;
	h: number;
	/** The way to the family house's door: kept clear, though a tree may stand before it. */
	way?: boolean;
	tree?: boolean;
}

interface Plot extends Taken {
	/** Its scale: `PLOT` times this is its ground. */
	s: number;
	form: Form;
	/** Drawn in full, with a yard; else a cottage. */
	full: boolean;
}

/** Where it is looked at from: the front, and a little to either side, which counts for less. */
const LOOKS = [
	[0, 1],
	[-0.42, 0.6],
	[0.42, 0.6]
].map(([a = 0, weight = 0]) => ({ c: Math.cos(a), s: Math.sin(a), weight }));

/** How badly a home would stand at [x, z] beside another: on its ground, in front of it, or behind it. */
function clash(one: Taken, other: Taken, first: boolean): number {
	const { x, z, w, d, h } = one;
	const over = (w + other.w) / 2 - Math.abs(x - other.x);
	const deep = (d + other.d) / 2 - Math.abs(z - other.z);
	let bad = over > 0 && deep > 0 ? 3 + (30 * over * deep) / (w * d) : 0;
	for (const look of LOOKS) {
		const gap = (z - other.z) * look.c + (x - other.x) * look.s;
		const apart = Math.abs((x - other.x) * look.c - (z - other.z) * look.s);
		const side = Math.min((w + other.w) / 2 - apart, w, other.w);
		if (side <= 0) continue;
		/* The camera looks down a little, so what stands further back shows this much more over what is before it. */
		const rise = Math.abs(gap) * 0.36;
		if (gap > 0) {
			const hides = (side * Math.max(0, h - rise)) / (other.w * other.h);
			bad += look.weight * 5 * hides * Math.max(1, (other.w / w) * 0.5) * (first ? 5 : 1);
		} else {
			const gone = (side * Math.max(0, Math.min(h, other.h - rise))) / (w * h);
			bad += look.weight * 11 * gone * gone;
		}
	}
	return bad;
}

interface Plan {
	plots: Plot[];
	taken: Taken[];
}

/** Shares the land out. Some lists fit badly (a few homes all of one size, say), and one would stand over the edge: then
 * every plot is made smaller by the same part, so that they stay true to each other, until all of them fit. */
function plan(things: readonly WorldThing[], land: IsleModel, die: () => number): Plan {
	const count = things.length;
	let share = count > 9 || count < 2 ? 0.46 : 0.52;
	let made = planAt(share, things, land, die);
	while (share > 0.2 && !made.plots.every((plot) => cornersOn(land, plot, 0.92, 0) === 4)) {
		share *= 0.9;
		made = planAt(share, things, land, die);
	}
	return made;
}

/** How many of a plot's four corners are on the land; `of` is how much of the plot is built on. */
function cornersOn(land: IsleModel, { x, z, w, d }: Taken, of: number, margin: number): number {
	return SQUARE.filter(([cx, cz]) => land.inside(x + (cx * w * of) / 2, z + (cz * d * of) / 2, margin)).length;
}

/** With `share` of the land for plots: each home's plot is true to its amount, the largest a little left of the middle,
 * and each next one where, seen from the front, it hides least and is hidden least. */
function planAt(share: number, things: readonly WorldThing[], land: IsleModel, die: () => number): Plan {
	const { r } = land;
	const count = things.length;
	const full = count > 100 ? 3 : count > MANY ? 4 : count > 9 ? 5 : count > 6 ? 6 : 9;
	const sizes = things.map(({ part }) => Math.sqrt(Math.max(0, part)));
	const sum = sizes.reduce((all, size) => all + size * size, 0) || 1;
	const unit = Math.sqrt((share * PI * r * r) / sum / (PLOT[0] * PLOT[1]));
	const taken: Taken[] = [];

	/** The first: as far left of the middle as it fits. The house is narrower than its plot, and may come nearer the rim. */
	function begin(plot: Plot): Point {
		const [of, margin] = plot.form === 'house' ? [0.92, 0] : [1, 0.06 * r];
		let out = count > 1 ? 1 : 0;
		while (out > 0 && cornersOn(land, { ...plot, x: -0.25 * r * out, z: 0.1 * r * out }, of, margin) < 4) out -= 0.1;
		return [-0.25 * r * Math.max(0, out), 0.1 * r * Math.max(0, out)];
	}

	function settle(plot: Plot, others: readonly Taken[]): Point {
		const { w, d, h } = plot;
		let best: { x: number; z: number; bad: number } = { x: 0, z: 0, bad: Infinity };
		for (let i = 0; i < 17; i++)
			for (let j = 0; j < 40; j++) {
				const a = ((j + (i % 2) / 2) / 40) * TAU;
				const l = (0.1 + i * 0.055) * r;
				const [x, z] = [Math.cos(a) * l, Math.sin(a) * l];
				let bad = 9 * (4 - cornersOn(land, { ...plot, x, z }, 0.95, 0.045 * r));
				if (bad > 20) continue;
				/* Near the middle, and the tall ones to the back; a grain of chance settles a tie. */
				bad += (0.25 * l) / r + (((2.2 * z) / r) * h) / r + die() * 0.02;
				/* A clash only ever adds, so a place is given up as soon as it is worse than the best. */
				for (let nth = 0; nth < others.length && bad < best.bad; nth++)
					bad += clash({ x, z, w, d, h }, round(others, nth), nth === 0);
				if (bad < best.bad) best = { x, z, bad };
			}
		return [best.x, best.z];
	}

	const plots = things.map((thing, i): Plot => {
		const s = Math.max(round(sizes, i), 0.02) * unit;
		const own = i < full;
		const form = !own ? 'cottage' : thing.built === false ? 'frame' : i === 0 ? 'house' : round(NEXT, i - 1);
		const plot: Plot = { x: 0, z: 0, w: PLOT[0] * s, d: PLOT[1] * s, h: TALL[form] * s, s, form, full: own };
		[plot.x, plot.z] = i === 0 ? begin(plot) : settle(plot, taken);
		taken.push(plot);
		if (form === 'house')
			taken.push({
				x: plot.x + 0.45 * s,
				z: plot.z + plot.d / 2 + 0.5 * s,
				w: 1.7 * s,
				d: 1.2 * s,
				h: 0.9 * s,
				way: true
			});
		return plot;
	});
	/* A few are each tried again with the others in place, so that a later one can settle them better. */
	if (count < 13)
		for (let again = 0; again < 3; again++)
			for (const plot of plots.slice(1))
				[plot.x, plot.z] = settle(
					plot,
					taken.filter((other) => other !== plot)
				);
	return { plots, taken };
}

/** Good places for a tree, as parts of the way out, and its height: behind and beside, the tallest first. */
const GROVE: readonly Vec3[] = [
	[-0.73, -0.42, 0.82],
	[0.3, -0.7, 0.8],
	[0.1, -0.8, 0.66],
	[0.78, -0.3, 0.56],
	[-0.42, -0.72, 0.9],
	[0.62, -0.58, 0.62],
	[0.82, 0.16, 0.42],
	[0.7, 0.48, 0.34],
	[-0.8, 0.34, 0.36],
	[-0.62, 0.6, 0.28]
];

/** Trees where there is room and never in front of a home, then a few bushes along the rim. */
function plant(ground: Site, c: Coat, land: IsleModel, taken: Taken[], count: number, die: () => number): void {
	const { r } = land;
	const inTheWay = (x: number, z: number, w: number) => (other: Taken) => {
		const dx = Math.abs(x - other.x);
		const dz = z - other.z;
		if (other.tree) return Math.hypot(dx, dz) < (w + other.w) * 0.8;
		if (dx < other.w * 0.4 + w * 0.7 && Math.abs(dz) < other.d * 0.4 + w * 0.7) return true;
		return !other.way && dz > 0 && dx < other.w * 0.42 + w * 0.6;
	};
	let want = count > MANY ? 2 : count > 9 ? 3 : 6;
	for (let tries = 0; want && tries < 260; tries++) {
		const a = PI + die() * PI + (die() - 0.5) * 1.5;
		const l = 0.5 + die() * 0.38;
		const [fx, fz, fh] = GROVE[tries] ?? [Math.cos(a) * l, Math.sin(a) * l, 0.32 + die() * 0.2];
		const [x, z, h] = [fx * r, fz * r, fh * r];
		const w = h * 0.36;
		if (!land.inside(x, z, w * 0.4) || taken.some(inTheWay(x, z, w))) continue;
		tree(ground.within([x, 0, z]), c, h, die, want % 2 ? die() * 0.45 : 0.55 + die() * 0.45);
		taken.push({ x, z, w, d: w, h, tree: true });
		want--;
	}
	for (let i = 0; i < 7; i++) {
		const a = die() * TAU;
		const out = land.edge(a) * (0.8 + die() * 0.07);
		const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
		const w = (0.025 + die() * 0.03) * r;
		const clear = taken.every((q) => Math.abs(x - q.x) >= q.w / 2 + w || Math.abs(z - q.z) >= q.d / 2 + w);
		if (clear) ground.ball(w, { at: [x, w * 0.5, z], scale: [1.15, 0.8, 1], col: c.roof, top: c.lit, rough: 0.05 });
	}
}

/** Property. The largest is the family house, the rest take their form from their place in the list, and one not built
 * yet stands in its scaffolding under a crane. About half of the land is plots, shared out by amount. */
export const property: KindMaker = (s, { things, r, tone, seed = 'home' }) => {
	const { T } = s;
	const die = s.dice(`property ${seed}`);
	const land = isle(s, { tone, r, seed });
	const c = coatOf(s, tone);
	const node = new T.Group();
	node.name = 'property';
	node.add(land.node);
	const { plots, taken } = plan(things, land, die);

	const earth = s.build();
	const ground = siteOf(T, earth, new T.Matrix4());
	const bed = s.build();
	const models: Record<string, ThingModel> = {};
	const cut = 0.45;
	const [X, Z] = [PLOT[0] / 2, PLOT[1] / 2];
	const lawn: Point[] = [
		[cut - X, -Z],
		[X - cut, -Z],
		[X, cut - Z],
		[X, Z - cut],
		[X - cut, Z],
		[cut - X, Z],
		[-X, Z - cut],
		[-X, cut - Z]
	];
	things.forEach((thing, i) => {
		const { x, z, s: scale, form, full } = round(plots, i);
		const mine = s.dice(form + thing.id);
		const turn = i ? (mine() - 0.5) * 0.16 : 0;
		const at: Vec3 = [x, 0, z];
		const yard = ground.within(at, turn, scale);
		if (full && form !== 'house') yard.lay(lawn, 0.03, { col: c.pale.clone().lerp(c.lit, 0.42) });
		const low = !full && things.length > MANY;
		const own = low ? bed : s.build();
		const matrix = new T.Matrix4();
		const p = siteOf(T, own, matrix);
		const h = drawHome({ p: low ? p.within(at, turn, scale) : p, c, s, die: mine }, form, low, thing.built !== false);
		if (form === 'house') houseGarden({ p: yard, c, s, die: mine });
		let home: THREE.Object3D | null = null;
		if (!low) {
			home = own.done(form);
			home.position.set(x, 0, z);
			home.rotation.y = turn;
			home.scale.setScalar(scale);
			node.add(home);
		}
		models[thing.id] = { at, h: h * scale, r: (full ? 2.4 : 1.9) * scale, node: home };
	});
	plant(ground, c, land, taken, things.length, die);
	node.add(earth.done('garden'));
	if (things.length > MANY) node.add(bed.done('bed'));
	return { node, hooks: land.hooks, things: models };
};
