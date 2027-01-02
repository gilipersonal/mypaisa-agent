/** The ground everything stands on, what is owed, and Property (MA-497). A unit is about a storey; y is up, the land's top
 * is y = 0 and the front faces +z. An island's top covers exactly `Math.PI * r * r` and a stone's `w * w`, so what is
 * owned and what is owed can be compared by eye. Every shape is drawn from its seed, so it never moves between visits. */
import type * as THREE from 'three';
import type { HomeWhat } from '#lib/wealth/what.ts';
import { benchOf } from '#lib/pictures/bench.ts';
import type { Bench, Corner2 as Point } from '#lib/pictures/bench.ts';
import { isHome } from '#lib/pictures/homes-form.ts';
import { paintsOf } from '#lib/pictures/paints.ts';
import type { Paints } from '#lib/pictures/paints.ts';
import { garden, home } from '#lib/pictures/solid/homes.ts';
import type { HomeCut } from '#lib/pictures/solid/homes.ts';
import { heapsOf, measured, pouredOut, sizedOnce, sizeOf, type Size } from '#lib/pictures/solid/things.ts';
import { lookOf, shownOf, whatOf } from '#lib/pictures/tone.ts';
import type { Look } from '#lib/pictures/types.ts';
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

/* ---------- Property: homes that are what they are (MA-503) ---------- */

/** Over this many, the small ones share one mesh. */
const MANY = 40;
/** Over this many, each of those is no more than its outline and its one light. */
const CROWD = 100;

/** What takes up room on the land, seen from above and from the front. */
interface Taken {
	x: number;
	z: number;
	w: number;
	d: number;
	h: number;
	tree?: boolean;
}

/** One home and the room it takes. */
interface Plot extends Taken {
	what: HomeWhat;
	look: Look;
	/** Its scale, and how far its own middle is from where its maker stood it. */
	k: number;
	cx: number;
	cz: number;
	/** Drawn whole, with what grows round it. */
	full: boolean;
}

/** How much of a home is drawn: what the island grows round it is never its own. */
const cutOf = (full: boolean, count: number): HomeCut => (full ? 'bare' : count > CROWD ? 'speck' : 'few');

/** A home's sizes as this island draws it: a home without its garden and one cut down cover less than the whole picture. */
export const builtOf = (s: Stuff, what: HomeWhat, look: Look, cut: HomeCut): Size => {
	const { country } = look;
	const full = shownOf(what, look);
	return sizedOnce(JSON.stringify(['home', what, country, cut, full]), () =>
		measured(s, ({ poured, lit }) => {
			const p = benchOf(s, poured, lit, new s.T.Matrix4());
			home(p, paintsOf(s, 'c1'), { country, full, s, die: () => 0.5 }, what, cut);
		})
	);
};

/** What each home is, and how large: the area of its front is true to its amount, whatever its shape. Then one scale for
 * all, so that together they take their share of the land and none stands too tall. */
function plotsOf(s: Stuff, things: readonly WorldThing[], r: number, hidden: boolean): Plot[] {
	const count = things.length;
	const whole = count > MANY ? 1 : count > 9 ? 4 : 9;
	const share = count > 9 ? 0.36 : count > 1 ? 0.46 : 0.4;
	const list = things.map((thing, i) => {
		const asked = whatOf('property', thing);
		const what: HomeWhat = isHome(asked) ? asked : 'house';
		const look = lookOf(thing, hidden);
		const built = builtOf(s, what, look, cutOf(i < whole, count));
		/* One drawn whole needs the room of its garden too. */
		const size = i < whole ? sizeOf(s, what, { country: look.country }) : built;
		return { what, look, size, k: Math.sqrt(Math.max(thing.part, 0.0004) / built.face) };
	});
	const ground = list.reduce((sum, { k, size }) => sum + k * k * (size.w * 1.12) * (size.d * 1.15), 0) || 1;
	const tallest = Math.max(0, ...list.map(({ k, size }) => k * Math.max(size.h, size.w * 0.92))) || 1;
	const unit = Math.min(Math.sqrt((share * PI * r * r) / ground), (1.28 * r) / tallest);
	return list.map(({ what, look, size, k: own }, i) => {
		const k = own * unit;
		return {
			what,
			look,
			k,
			x: 0,
			z: 0,
			w: size.w * k * 1.08,
			d: size.d * k * 1.1,
			h: size.h * k,
			cx: ((size.x0 + size.x1) / 2) * k,
			cz: ((size.z0 + size.z1) / 2) * k,
			full: i < whole
		};
	});
}

/** The corners of a square, going round. */
const SQUARE = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1]
] as const;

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
			bad += look.weight * 80 * gone * gone;
		}
	}
	return bad;
}

/** How many of its four corners are on the land, where only a part of its width and of its depth is counted. */
function cornersOn(
	land: IsleModel,
	{ x, z, w, d }: Pick<Taken, 'x' | 'z' | 'w' | 'd'>,
	wide: number,
	deep: number,
	margin: number
): number {
	return SQUARE.filter(([cx, cz]) => land.inside(x + (cx * w * wide) / 2, z + (cz * d * deep) / 2, margin)).length;
}

/** Finds each home its place: the first a little left of the middle, and each next one where, seen from the front, it
 * hides least and is hidden least. Answers all that now takes up room. */
function settle(plots: readonly Plot[], land: IsleModel, die: () => number): Taken[] {
	const { r } = land;

	/** As far left of the middle as it fits. */
	function begin({ w, d }: Plot): Point {
		let out = plots.length > 1 ? 1 : 0;
		while (out > 0 && cornersOn(land, { x: -0.28 * r * out, z: -0.06 * r * out, w, d }, 0.86, 0.9, 0.05 * r) < 4)
			out -= 0.1;
		return [-0.28 * r * Math.max(0, out), -0.06 * r * Math.max(0, out)];
	}
	/** `most` is how many of its corners may stand over the rim: more than one only when there is no other place. */
	function best(plot: Plot, others: readonly Taken[], most = 1): Point {
		const { w, d, h } = plot;
		let found: { at: Point; bad: number } | null = null;
		for (let i = 0; i < 17; i++)
			for (let j = 0; j < 40; j++) {
				const a = ((j + (i % 2) / 2) / 40) * TAU;
				const l = (0.1 + i * 0.055) * r;
				const [x, z] = [Math.cos(a) * l, Math.sin(a) * l];
				const over = 4 - cornersOn(land, { x, z, w, d }, 0.95, 0.95, 0.045 * r);
				if (over > most) continue;
				/* Near the middle, and the tall ones to the back; a grain of chance settles a tie. */
				let bad = 14 * over + (0.25 * l) / r + (((2.2 * z) / r) * h) / r + die() * 0.02;
				/* A clash only ever adds, so a place is given up as soon as it is worse than the best. */
				const limit = found?.bad ?? Infinity;
				for (let nth = 0; nth < others.length && bad < limit; nth++)
					bad += clash({ x, z, w, d, h }, round(others, nth), nth === 0);
				if (bad < limit) found = { at: [x, z], bad };
			}
		if (found) return found.at;
		return most < 3 ? best(plot, others, 3) : [0, 0];
	}

	const taken: Taken[] = [];
	plots.forEach((plot, i) => {
		[plot.x, plot.z] = i ? best(plot, taken) : begin(plot);
		taken.push(plot);
		const { x, z, w, d, h } = plot;
		/* The way to the first one's door is kept clear. */
		if (!i) taken.push({ x, z: z + d / 2 + 0.15 * w, w: w * 0.66, d: w * 0.3, h: 0.16 * h });
	});
	/* A few are each tried again with the others in place, so that a later one can settle them better. */
	if (plots.length <= MANY)
		for (let again = 0; again < 3; again++)
			for (const plot of plots.slice(1))
				[plot.x, plot.z] = best(
					plot,
					taken.filter((other) => other !== plot)
				);
	return taken;
}

/** True when every home stands on the land, one corner of its plot over the rim at most, and none on another's ground: a
 * tenth of it is no more than a step. */
function fits(plots: readonly Plot[], land: IsleModel): boolean {
	const overlap = (one: Plot, other: Plot): number => {
		const across = (one.w + other.w) * 0.46 - Math.abs(one.x - other.x);
		const deep = (one.d + other.d) * 0.46 - Math.abs(one.z - other.z);
		return across > 0 && deep > 0 ? (across * deep) / Math.min(one.w * one.d, other.w * other.d) : 0;
	};
	return plots.every(
		(one, i) =>
			cornersOn(land, one, 0.92, 0.92, 0) >= 3 && plots.slice(i + 1).every((other) => overlap(one, other) < 0.1)
	);
}

/** Each home with its place. Some lists find no good one (nine homes being built, say), and would stand on each other:
 * then all are made smaller by the same part, so that they stay true to each other, until they fit. */
function layOut(plots: readonly Plot[], land: IsleModel, die: () => number): Taken[] {
	let taken = settle(plots, land, die);
	for (let tries = 0; tries < 8 && plots.length <= MANY && !fits(plots, land); tries++) {
		for (const plot of plots) for (const size of ['k', 'w', 'd', 'h', 'cx', 'cz'] as const) plot[size] *= 0.93;
		taken = settle(plots, land, die);
	}
	return taken;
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

/** A tree's leaves, as balls: where, and how large. */
const LEAVES = [
	[0, 2.15, 0, 0.8],
	[0.62, 1.78, 0.12, 0.52],
	[-0.6, 1.72, 0.06, 0.56],
	[0.08, 1.7, -0.52, 0.5],
	[0.05, 1.68, 0.5, 0.46]
] as const;

/** A garden tree `h` high, with two boughs; `tint`, 0 to 1, from deep to fresh. */
function tree(p: Bench, c: Paints, h: number, die: () => number, tint: number): void {
	const col = c.tone.clone().lerp(c.line, 0.3).lerp(c.tone, tint);
	const top = tint < 0.5 ? c.tone.clone().lerp(c.lit, 0.45 + tint) : c.lit.clone().lerp(c.pale, tint * 0.4);
	const own = p.sub([0, 0, 0], die() * 6, h / 3);
	own
		.drum(0.16, 0.09, 1.5, { col: c.line, sides: 6 })
		.bar([0, 0.95, 0], [0.42, 1.6, 0.1], 0.09, { col: c.line })
		.bar([0, 0.8, 0], [-0.4, 1.5, -0.06], 0.08, { col: c.line });
	for (const [x, y, z, r] of LEAVES)
		own.ball(r * (0.94 + die() * 0.14), {
			at: [x, y, z],
			turn: [die() * 3, die() * 3, 0],
			scale: [1, 0.88, 1],
			col,
			top,
			rough: 0.04
		});
}

/** Trees where there is room and never in front of a home, then a few bushes along the rim. */
function plant(p: Bench, c: Paints, land: IsleModel, taken: Taken[], count: number, die: () => number): void {
	const { r } = land;
	const inTheWay = (x: number, z: number, w: number) => (other: Taken) => {
		const dx = Math.abs(x - other.x);
		const dz = z - other.z;
		if (other.tree) return Math.hypot(dx, dz) < (w + other.w) * 0.8;
		if (dx < other.w * 0.4 + w * 0.7 && Math.abs(dz) < other.d * 0.4 + w * 0.7) return true;
		return dz > 0 && dx < other.w * 0.42 + w * 0.6;
	};
	let want = count > CROWD ? 0 : count > MANY ? 2 : count > 9 ? 3 : 6;
	for (let tries = 0; want && tries < 260; tries++) {
		const a = PI + die() * PI + (die() - 0.5) * 1.5;
		const l = 0.5 + die() * 0.38;
		const [fx, fz, fh] = GROVE[tries] ?? [Math.cos(a) * l, Math.sin(a) * l, 0.32 + die() * 0.2];
		const [x, z, h] = [fx * r, fz * r, fh * r];
		const w = h * 0.36;
		if (!land.inside(x, z, w * 0.4) || taken.some(inTheWay(x, z, w))) continue;
		tree(p.sub([x, 0, z]), c, h, die, want % 2 ? die() * 0.45 : 0.55 + die() * 0.45);
		taken.push({ x, z, w, d: w, h, tree: true });
		want--;
	}
	for (let i = 0; i < 7; i++) {
		const a = die() * TAU;
		const out = land.edge(a) * (0.8 + die() * 0.07);
		const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
		const w = (0.025 + die() * 0.03) * r;
		const clear = taken.every((q) => Math.abs(x - q.x) >= q.w / 2 + w || Math.abs(z - q.z) >= q.d / 2 + w);
		if (clear) p.ball(w, { at: [x, w * 0.5, z], scale: [1.15, 0.8, 1], col: c.tone, top: c.lit, rough: 0.05 });
	}
}

/** The paving under a block, its corners cut off, `w` by `d`. */
function paving(w: number, d: number): Point[] {
	const [x, z] = [w / 2, d / 2];
	const cut = Math.min(x, z) * 0.22;
	return [
		[cut - x, -z],
		[x - cut, -z],
		[x, cut - z],
		[x, z - cut],
		[x - cut, z],
		[cut - x, z],
		[-x, z - cut],
		[-x, cut - z]
	];
}

/** The least height over its ground that the camera leaves an island of homes, so that it frames one the same whatever
 * stands on it: higher while they are all one size. It is a point with nothing drawn at it. */
function headroom(s: Stuff, things: readonly WorldThing[], r: number): THREE.Object3D {
	const { T } = s;
	const even = things.length > 1 && things.every(({ part }) => part === 1);
	const point = new Float32Array([0, (even ? 1.302 : 0.996) * r, 0]);
	const geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(point, 3));
	return Object.assign(new T.Object3D(), { name: 'room', geometry });
}

/** Property. Each home is its record's own form in its own country, the size of its front true to its amount, and one not
 * built yet stands in its scaffolding. What grows round a home is the island's, and stays when the home is lifted. */
export const property: KindMaker = (s, { things, r, tone, seed = 'home', hidden = false }) => {
	const { T } = s;
	const count = things.length;
	const die = s.dice(`property ${seed}`);
	const land = isle(s, { tone, r, seed });
	const c = paintsOf(s, tone);
	const plots = plotsOf(s, things, r, hidden);
	const taken = layOut(plots, land, die);

	const node = new T.Group();
	node.name = 'property';
	const earth = heapsOf(s);
	const ground = benchOf(s, earth.poured, earth.lit, new T.Matrix4());
	const bed = heapsOf(s);
	const models: Record<string, ThingModel> = {};
	things.forEach(({ id }, i) => {
		const plot = round(plots, i);
		const { what, k, full } = plot;
		const mine = s.dice(what + id);
		const turn = i ? (mine() - 0.5) * 0.16 : 0;
		const at: Vec3 = [plot.x - plot.cx, 0, plot.z - plot.cz];
		const look = { ...plot.look, s, die: s.dice(`${what}|${id}`) };

		if (full) {
			const yard = ground.sub(at, turn);
			if (what === 'flat' || what === 'building')
				yard.lay(paving(plot.w, plot.d), 0.004 * r, {
					at: [plot.cx, 0, plot.cz],
					col: c.pale.clone().lerp(c.lit, 0.42)
				});
			garden(yard.sub([0, 0, 0], 0, k), c, { ...look, die: mine }, what);
		}
		const own = full || count <= MANY ? heapsOf(s) : null;
		const heaps = own ?? bed;
		const bench = benchOf(s, heaps.poured, heaps.lit, new T.Matrix4());
		home(own ? bench.sub([0, 0, 0], 0, k) : bench.sub(at, turn, k), c, look, what, cutOf(full, count));
		let model: THREE.Object3D | null = null;
		if (own) {
			model = pouredOut(s, own, what);
			model.position.set(...at);
			model.rotation.y = turn;
			node.add(model);
		}
		models[id] = { at: [plot.x, 0, plot.z], h: plot.h, r: plot.w / 2, node: model };
	});
	plant(ground, c, land, taken, count, die);
	node.add(land.node, pouredOut(s, earth, 'garden'), headroom(s, things, r));
	if (count > MANY) node.add(pouredOut(s, bed, 'bed'));
	return { node, hooks: land.hooks, things: models };
};
