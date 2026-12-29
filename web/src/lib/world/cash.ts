/** Cash (MA-497): a green lagoon with a sailing boat for each account, all lying one way, to the wind. A boat's length is
 * true to its amount. Water leaves over the lip at the front left, past a line of floats. three.js comes in through
 * `Stuff`. */
import type * as THREE from 'three';
import { isle as makeIsle } from './land.ts';
import {
	FIELD,
	LEAST,
	TAU,
	clearGround,
	heap,
	hull,
	lengthOf,
	looks,
	mix,
	nth,
	reachOf,
	rocks,
	settle,
	shrub,
	stand,
	tint
} from './things.ts';
import type { Pair, Placed } from './things.ts';
import type { Builder, IsleTone, KindMaker, PaintStep, PartOptions, Stuff, ThingModel, Three, Vec3 } from './types.ts';

const PI = Math.PI;

/* ---------- a boat, one unit long, its bow at +x ---------- */

/** What a hull, a rail or a sail is painted: cream, the island's own tone, or a step of it. */
type Cloth = 'cream' | PaintStep;

interface Rig {
	hull: Cloth;
	rail: Cloth;
	/** The corners of a sail: forward at the foot, aft at the foot, the head; a fourth makes it a gaff or a lug sail. */
	main: readonly Pair[];
	mainCloth: Cloth;
	jib?: readonly Pair[];
	jibCloth?: Cloth;
	aft?: readonly Pair[];
	/** A stripe across the main sail. */
	stripe?: Cloth;
	cabin?: boolean;
	/** Where the mast stands and how high it is. */
	mast: Pair;
	yard?: boolean;
	flag?: boolean;
}

const BOATS: readonly Rig[] = [
	{
		hull: 'base',
		rail: 'cream',
		main: [
			[-0.02, 0.17],
			[-0.42, 0.19],
			[-0.02, 1.02]
		],
		mainCloth: 'cream',
		jib: [
			[0.03, 0.17],
			[0.47, 0.13],
			[0.03, 0.88]
		],
		jibCloth: 'cream',
		cabin: true,
		mast: [0, 1.05],
		flag: true
	},
	{
		hull: 'cream',
		rail: 'base',
		main: [
			[-0.02, 0.17],
			[-0.43, 0.19],
			[-0.02, 0.98]
		],
		mainCloth: 'cream',
		jib: [
			[0.03, 0.17],
			[0.47, 0.13],
			[0.03, 0.8]
		],
		jibCloth: 'base',
		mast: [0, 1.05]
	},
	{
		hull: 'deep',
		rail: 'cream',
		main: [
			[-0.02, 0.17],
			[-0.46, 0.2],
			[-0.3, 0.98],
			[-0.02, 0.7]
		],
		mainCloth: 'wash',
		jib: [
			[0.03, 0.17],
			[0.48, 0.13],
			[0.03, 0.7]
		],
		jibCloth: 'cream',
		cabin: true,
		mast: [0, 0.86]
	},
	{
		hull: 'base',
		rail: 'pale',
		main: [
			[0.2, 0.17],
			[-0.42, 0.19],
			[0.2, 1.02]
		],
		mainCloth: 'cream',
		stripe: 'base',
		mast: [0.21, 1.05],
		flag: true
	},
	{
		hull: 'cream',
		rail: 'deep',
		main: [
			[-0.05, 0.17],
			[-0.44, 0.19],
			[-0.05, 0.94]
		],
		mainCloth: 'base',
		jib: [
			[0, 0.17],
			[0.47, 0.13],
			[0, 0.8]
		],
		jibCloth: 'cream',
		mast: [-0.04, 1.05]
	},
	{
		hull: 'lit',
		rail: 'cream',
		main: [
			[0.34, 0.2],
			[-0.4, 0.24],
			[-0.12, 1.02]
		],
		mainCloth: 'cream',
		mast: [0.04, 0.74],
		yard: true
	},
	{
		hull: 'deep',
		rail: 'pale',
		main: [
			[0.1, 0.17],
			[-0.24, 0.19],
			[0.1, 1]
		],
		mainCloth: 'cream',
		jib: [
			[0.15, 0.17],
			[0.48, 0.13],
			[0.15, 0.84]
		],
		jibCloth: 'pale',
		aft: [
			[-0.3, 0.2],
			[-0.52, 0.22],
			[-0.3, 0.68]
		],
		mast: [0.12, 1.05],
		flag: true
	},
	{
		hull: 'base',
		rail: 'cream',
		main: [
			[0.16, 0.18],
			[-0.36, 0.19],
			[-0.24, 0.96],
			[0.12, 0.82]
		],
		mainCloth: 'pale',
		stripe: 'cream',
		mast: [0.06, 0.92]
	}
];

/** How finely one is built: 3 fills the picture, 0 is one of a crowd. */
type Fine = 0 | 1 | 2 | 3;

interface Cut {
	belly: number;
	rows: number;
	columns: number;
	/** Only the part of it between two heights. */
	only?: Pair;
}

/** A sail full of wind: two skins a hair apart, bellied to one side, its back edge curving out a little. */
function sail(T: Three, corners: readonly Pair[], o: Cut): THREE.BufferGeometry {
	const solid = heap(T);
	const [fore, back, peak] = [nth(corners, 0), nth(corners, 1), nth(corners, 2)];
	const throat = corners[3] ?? peak;
	const aft = back[0] < fore[0];
	const round = 0.05 * (aft ? -1 : 1) * (Math.abs(back[0] - fore[0]) > 0.3 ? 1 : 0.4);
	const at = (u: number, v: number): Vec3 => {
		const [x0, y0] = [mix(fore[0], throat[0], v), mix(fore[1], throat[1], v)];
		const [x1, y1] = [mix(back[0], peak[0], v), mix(back[1], peak[1], v)];
		const full = 4 * u * (1.05 - u) * (0.35 + 0.65 * Math.sin((0.15 + v * 0.7) * PI));
		return [
			mix(x0, x1, u) + Math.sin(v * PI) * round * u,
			mix(y0, y1, u),
			o.belly * full * Math.abs(x1 - x0 || 0.0001) * 2
		];
	};
	const under = ([x, y, z]: Vec3): Vec3 => [x, y, z - 0.011];
	const [low, high] = o.only ?? [0, 1];
	for (let row = 0; row < o.rows; row++) {
		for (let column = 0; column < o.columns; column++) {
			const [v0, v1] = [mix(low, high, row / o.rows), mix(low, high, (row + 1) / o.rows)];
			const [u0, u1] = [column / o.columns, (column + 1) / o.columns];
			const [a, b, c, d] = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
			/* The skin on the full side, then the one on the hollow side, whichever way the sail runs. */
			if (aft) solid.quad(b, a, d, c).quad(under(a), under(b), under(c), under(d));
			else solid.quad(a, b, c, d).quad(under(b), under(a), under(d), under(c));
		}
	}
	return solid.done();
}

/** The colour of a cloth, and the paler one it turns into towards its top. */
function clothOf(s: Stuff, tone: IsleTone, cloth: Cloth): { col: THREE.Color; top: THREE.Color } {
	if (cloth === 'cream') return { col: s.paint('cream'), top: s.paint('cream') };
	return { col: tint(s, tone, cloth), top: tint(s, tone, cloth === 'base' ? 'lit' : cloth) };
}

/** How far the main sail and its boom swing out, so that she has a shape from ahead as well as from the side. */
const SWING = 0.24;

function boat(s: Stuff, tone: IsleTone, rig: Rig, fine: Fine, moored: boolean): Builder {
	const { T } = s;
	const b = s.build();
	const dark = s.paint(tone, 'dark');
	const deep = s.paint(tone, 'deep');
	const [mast, top] = rig.mast;
	const paint = (cloth: Cloth): THREE.Color => clothOf(s, tone, cloth).col;

	const shape = hull(T, fine > 0);
	const planks = paint(rig.hull);
	b.add(shape.planks, { col: planks.clone().lerp(dark, rig.hull === 'cream' ? 0.16 : 0.3), top: planks });
	b.add(shape.rail, { col: paint(rig.rail) });
	b.add(shape.deck, { col: s.paint('sand', 'lit') });
	/* The well she is steered from. */
	b.box(0.2, 0.012, 0.15, { at: [-0.31, 0.126, 0], col: dark });
	if (rig.cabin && fine) cabin();
	b.drum(0.012, 0.008, top - 0.1, { at: [mast, 0.1, 0], sides: 5, col: dark });
	sails();
	if (fine) spars();
	if (rig.flag || fine > 1) flag();
	if (moored) mooring();
	if (s.night) {
		/* Brighter than white, so that so small a lamp still reads as lit. */
		const lamp = s.paint('glass').multiplyScalar(4);
		b.add(new T.IcosahedronGeometry(0.021, 0), { at: [mast, top + 0.012, 0], col: lamp });
	}
	return b;

	function cabin(): void {
		b.box(0.24, 0.07, 0.17, { at: [0.09, 0.115, 0], col: s.paint('cream') });
		b.box(0.28, 0.014, 0.2, { at: [0.09, 0.183, 0], col: deep });
		if (fine < 2) return;
		for (const x of [0.02, 0.15]) b.box(0.045, 0.028, 0.178, { at: [x, 0.138, 0], col: s.paint('glass'), glow: true });
	}

	/** Where the main sail and what is lashed to it stand: swung out round the foot of its fore edge. */
	function swung(off = 0): { at: Vec3; turn: Vec3 } {
		const x = nth(rig.main, 0)[0];
		return {
			at: [x - x * Math.cos(SWING) + off * Math.sin(SWING), 0, x * Math.sin(SWING) + off * Math.cos(SWING)],
			turn: [0, SWING, 0]
		};
	}

	function sails(): void {
		const rows = [2, 3, 4, 7][fine] ?? 2;
		const columns = [2, 2, 3, 4][fine] ?? 2;
		b.add(sail(T, rig.main, { belly: 0.1, rows, columns }), { ...swung(), ...clothOf(s, tone, rig.mainCloth) });
		if (rig.stripe && fine) {
			const stripe = sail(T, rig.main, { belly: 0.1, rows: 1, columns, only: [0.4, 0.56] });
			for (const off of [-0.0035, 0.0035]) b.add(stripe, { ...swung(off), col: paint(rig.stripe) });
		}
		if (rig.jib) {
			const jib = sail(T, rig.jib, { belly: 0.085, rows, columns: fine === 3 ? 3 : 2 });
			b.add(jib, clothOf(s, tone, rig.jibCloth ?? 'cream'));
		}
		if (rig.aft) {
			b.add(sail(T, rig.aft, { belly: 0.1, rows: 2, columns: 2 }), { col: paint(rig.mainCloth) });
			b.drum(0.009, 0.006, 0.6, { at: [-0.29, 0.1, 0], sides: 4, col: dark });
		}
	}

	/** The boom under the main sail, and the yard a lug sail hangs from. */
	function spars(): void {
		const spar = (from: Pair, to: Pair, past: number, thick: number, drop: number): void => {
			const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
			const pole = new T.BoxGeometry(Math.hypot(dx, dy) + past, thick, 0.016)
				.rotateZ(Math.atan2(dy, dx))
				.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - drop, 0);
			b.add(pole, { ...swung(), col: dark });
		};
		const [fore, back, peak] = [nth(rig.main, 0), nth(rig.main, 1), nth(rig.main, 2)];
		spar(back, fore, 0.03, 0.013, 0.014);
		if (rig.yard) spar(fore, peak, 0.1, 0.014, 0);
	}

	function flag(): void {
		const tip: Vec3 = [mast - 0.15, top - 0.045, 0.003];
		const cloth = heap(T)
			.tri([mast, top - 0.01, 0.004], tip, [mast, top - 0.08, 0.004])
			.tri(tip, [mast, top - 0.01, 0.002], [mast, top - 0.08, 0.002]);
		b.drum(0.006, 0.004, 0.1, { at: [mast, top - 0.1, 0], sides: 4, col: dark });
		b.add(cloth.done(), { col: tint(s, tone, rig.flag ? 'base' : 'lit') });
	}

	/** Her line to the buoy she lies to. */
	function mooring(): void {
		b.add(new T.IcosahedronGeometry(0.036, 0), { at: [0.72, 0.016, 0.02], col: s.paint('cream') });
		const bow: Vec3 = [0.5, 0.176, -0.004];
		const bow2: Vec3 = [0.5, 0.183, 0.004];
		const buoy: Vec3 = [0.72, 0.03, 0.016];
		const buoy2: Vec3 = [0.72, 0.036, 0.024];
		b.add(heap(T).quad(bow, buoy, buoy2, bow2).quad(buoy, bow, bow2, buoy2).done(), { col: dark });
	}
}

/** One of the many small ones: a hull of nine faces and one sail, poured straight into the bed they share. */
function lowBoat(s: Stuff, bed: Builder, tone: IsleTone, rig: Rig, lies: PartOptions): void {
	const bow: Vec3 = [0.52, 0.17, 0];
	const keel: Vec3 = [0.4, 0, 0];
	const left: Vec3 = [-0.1, 0.13, 0.15];
	const right: Vec3 = [-0.1, 0.13, -0.15];
	const leftAft: Vec3 = [-0.5, 0.14, 0.105];
	const rightAft: Vec3 = [-0.5, 0.14, -0.105];
	const leftFoot: Vec3 = [-0.46, 0, 0.05];
	const rightFoot: Vec3 = [-0.46, 0, -0.05];
	const planks = heap(s.T)
		.quad(leftFoot, keel, bow, left)
		.tri(leftFoot, left, leftAft)
		.quad(keel, rightFoot, right, bow)
		.tri(rightFoot, rightAft, right)
		.quad(rightFoot, leftFoot, leftAft, rightAft);
	const deck = heap(s.T).tri(left, bow, right).quad(leftAft, left, right, rightAft);
	const plain: Pair[] = [
		[0.12, 0.16],
		[-0.4, 0.18],
		[0.02, 1]
	];
	const cloth = sail(s.T, rig.main.length > 3 ? rig.main : plain, { belly: 0.1, rows: 1, columns: 1 });
	bed.add(planks.done(), { ...lies, col: clothOf(s, tone, rig.hull).col });
	bed.add(deck.done(), { ...lies, col: s.paint('sand', 'lit') });
	bed.add(cloth, { ...lies, col: clothOf(s, tone, rig.mainCloth).col });
}

/* ---------- the lagoon ---------- */

/** Where the water leaves, and half how wide its way out is, as angles from the front. */
const MOUTH = -0.5;
const GAPE = 0.17;
/** Which way every boat lies: all one way, to the wind, which is what makes it a harbour. */
const WIND = -0.34;
/** How high the water stands. */
const WATER = 0.1;
const JETTY = 1.62;
const BOATHOUSE = 2.42;
/** The channel buoy. */
const BUOY: Pair = [1.5, 6.9];

/** Everything about the lagoon that a boat must keep clear of, or that is asked for twice. */
interface Lagoon {
	reach: (angle: number) => number;
	shore: (angle: number) => number;
	/** The end of the jetty, and how long it is. */
	jetty: { x: number; z: number; long: number };
	house: { x: number; z: number };
	/** The line of floats before the fall, from the middle. */
	floats: number;
}

function lagoonOf(reach: (angle: number) => number, count: number): Lagoon {
	const shore = (a: number): number => reach(a) * (0.835 + 0.02 * Math.sin(a * 3 + 1.2) + 0.012 * Math.sin(a * 7));
	const long = count > 26 ? 2.6 : 3.7;
	return {
		reach,
		shore,
		jetty: { x: Math.sin(JETTY) * (shore(JETTY) + 0.35) - long, z: Math.cos(JETTY) * shore(JETTY), long },
		house: { x: Math.sin(BOATHOUSE) * (shore(BOATHOUSE) + 0.1), z: Math.cos(BOATHOUSE) * (shore(BOATHOUSE) + 0.1) },
		floats: shore(MOUTH) * 0.86
	};
}

const round = (angle: number, far: number, y: number): Vec3 => [Math.sin(angle) * far, y, Math.cos(angle) * far];

/** Water as it is seen falling: from the lagoon's own colour to foam. */
const foam = (s: Stuff, much: number): THREE.Color => s.paint('water').lerp(s.paint('cream', 'wash'), much);

/** Still water in three depths, the shallows palest, their edges not quite even. */
function water(s: Stuff, b: Builder, { shore }: Lagoon): void {
	const sides = 48;
	const depths = [
		{ from: 1.02, to: 0.9, col: s.paint('water', 'pale') },
		{ from: 0.9, to: 0.7, col: s.paint('water', 'lit') },
		{ from: 0.7, to: 0, col: s.paint('water') }
	];
	depths.forEach(({ from, to, col }, depth) => {
		const solid = heap(s.T);
		const outer = (a: number): Vec3 =>
			round(a, shore(a) * from * (depth ? 1 + 0.03 * Math.sin(a * 4 + depth * 2) : 1), WATER);
		const inner = (a: number): Vec3 => round(a, shore(a) * to * (1 + 0.03 * Math.sin(a * 4 + depth * 2 + 2)), WATER);
		for (let i = 0; i < sides; i++) {
			const [a, a2] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
			if (to) solid.quad(outer(a), outer(a2), inner(a2), inner(a));
			else solid.tri(outer(a), outer(a2), [0, WATER, 0]);
		}
		b.add(solid.done(), { col });
	});
}

/** The ring of land: a strip of sand and a soft bank, higher at the back, open where the water leaves. */
function banks(s: Stuff, b: Builder, tone: IsleTone, { shore, reach }: Lagoon): void {
	const parts = 44;
	const [from, to] = [MOUTH + GAPE, MOUTH + TAU - GAPE];
	const die = s.dice('bank');
	const [sand, bank, over] = [heap(s.T), heap(s.T), heap(s.T)];
	const rows = Array.from({ length: parts + 1 }, (_, i) => {
		const angle = mix(from, to, i / parts);
		const bump = 0.8 + die() * 0.4;
		/* It comes down to nothing on either side of the mouth. */
		const end = Math.min(1, Math.min(i, parts - i) / 3);
		const high = 0.13 + 0.2 * end * bump + 0.34 * end * Math.max(0, -Math.cos(angle));
		const [near, far] = [shore(angle), reach(angle)];
		return {
			wet: round(angle, near * 0.955, 0.06),
			dry: round(angle, near * 1.03, 0.16),
			crest: round(angle, mix(near * 1.03, far, 0.3 + 0.1 * bump), high),
			back: round(angle, mix(near, far, 0.78), high * 0.9),
			rim: round(angle, far * 0.985, 0)
		};
	});
	for (let i = 0; i < parts; i++) {
		const [a, c] = [nth(rows, i), nth(rows, i + 1)];
		sand.quad(a.wet, a.dry, c.dry, c.wet);
		bank.quad(a.dry, a.crest, c.crest, c.dry).quad(a.crest, a.back, c.back, c.crest);
		over.quad(a.back, a.rim, c.rim, c.back);
	}
	const grass = tint(s, tone, 'pale');
	b.add(sand.done(), { col: s.paint('sand', 'pale') });
	b.add(bank.done(), { col: grass, rough: 0.035 });
	b.add(over.done(), { col: grass.clone().lerp(tint(s, tone, 'wash'), 0.45), rough: 0.03 });
}

/** The water going over: one sheet in seven folds that bends over the lip, opens a little as it falls, and is gone into
 * a small cloud of its own mist. */
function fall(s: Stuff, b: Builder, { shore, reach }: Lagoon): void {
	const [dx, dz] = [Math.sin(MOUTH), Math.cos(MOUTH)];
	const [near, far] = [shore(MOUTH), reach(MOUTH)];
	/* Each fold's length against the longest, and how much foam is in it. */
	const folds: Pair[] = [
		[0.5, 0.5],
		[0.78, 0.24],
		[0.92, 0.8],
		[1, 0.24],
		[0.9, 0.5],
		[0.8, 0],
		[0.44, 0.5]
	];
	const [parts, drop, lip, wide, thick] = [10, 5.6, 0.24, 2.7, 0.2];

	/** A point of the sheet: `i` folds across, `t` of the way from the lagoon to the mist. */
	const at = (i: number, t: number, long: number): Vec3 => {
		const across = i / folds.length - 0.5;
		const gone = Math.max(0, (t - lip) / (1 - lip)) * long;
		const flat = t < lip;
		const spread = flat ? mix(1.5, 1, t / lip) : 1 - 0.2 * Math.sin(gone * PI * 0.8) + 0.16 * gone * gone;
		const out =
			(flat ? mix(near * 0.95, far + 0.02, t / lip) : far + 0.02 + 1.05 * Math.pow(gone, 0.55)) +
			0.3 * (1 - 4 * across * across) * Math.min(1, t * 3);
		const y = WATER + 0.015 - (flat ? 0 : drop * Math.pow(gone, 1.7));
		return [dx * out + dz * across * wide * spread, y, dz * out - dx * across * wide * spread];
	};
	const back = ([x, y, z]: Vec3, by: number): Vec3 => [x - dx * by, y, z - dz * by];
	/** Towards its end each fold narrows to a tongue. */
	const pinch = (t: number): number => (t > 0.8 ? Math.pow((t - 0.8) / 0.2, 1.6) * 0.42 : 0);

	folds.forEach(([tip, white], i) => {
		const sheet = heap(s.T);
		const long = 0.86 + 0.14 * tip;
		const fold = i % 2 ? 0.09 : 0;
		const left = (t: number): Vec3 => back(at(i + pinch(t), t, long), fold);
		const right = (t: number): Vec3 => back(at(i + 1 - pinch(t), t, long), fold);
		for (let part = 0; part < parts; part++) {
			const [t0, t1] = [part / parts, (part + 1) / parts];
			const [p, q, q2, p2] = [left(t0), right(t0), right(t1), left(t1)];
			sheet.quad(p2, q2, q, p);
			if (t1 <= lip) continue;
			const [bp, bq, bq2, bp2] = [back(p, thick), back(q, thick), back(q2, thick), back(p2, thick)];
			sheet.quad(bp, bq, bq2, bp2).quad(p2, p, bp, bp2).quad(q, q2, bq2, bq);
		}
		b.add(sheet.done(), { col: foam(s, 0.8), top: foam(s, white) });
	});

	const mist: Vec3[] = [
		[-0.95, 0, 0.78],
		[0.05, 0.16, 1.08],
		[1, -0.02, 0.84],
		[1.78, -0.16, 0.5],
		[-1.68, -0.12, 0.46]
	];
	for (const [across, up, r] of mist) {
		const out = far + 1.05 + up * 0.4;
		b.ball(r, {
			fine: r > 0.6 ? 2 : 1,
			soft: true,
			at: [dx * out + dz * across, WATER - drop * 0.97 + r * 0.26 + up, dz * out - dx * across],
			scale: [1, 0.72, 0.86],
			col: foam(s, 0.5),
			top: foam(s, 0.8).lerp(s.paint('water', 'wash'), 0.5)
		});
	}
}

/** The jetty from the right, with its lamp. */
function jetty(s: Stuff, b: Builder, tone: IsleTone, { jetty: { x, z, long } }: Lagoon): void {
	const white = s.paint('cream');
	const dark = s.paint(tone, 'dark');
	const planks = 9;
	for (let i = 0; i < planks; i++)
		b.box((long / planks) * 0.86, 0.09, 0.86, { at: [x + long - ((i + 0.5) * long) / planks, 0.42, z], col: white });
	b.box(1, 0.09, 1.7, { at: [x - 0.35, 0.425, z], col: white });
	const posts: Pair[] = [
		[0.1, 0.36],
		[1.5, 0.36],
		[2.6, 0.36],
		[-0.75, 0.75],
		[0.05, 0.75]
	];
	for (const [along, across] of posts) {
		if (along >= long) continue;
		for (const side of [across, -across])
			b.drum(0.075, 0.075, 0.62, { at: [x + along, 0, z + side], sides: 6, col: dark });
	}
	const lamp = (y: number): Vec3 => [x - 0.7, y, z - 0.62];
	b.drum(0.045, 0.035, 1.5, { at: lamp(0.5), sides: 5, col: dark });
	b.box(0.2, 0.24, 0.2, { at: lamp(2), col: s.paint('gold'), glow: true });
	b.drum(0.21, 0.03, 0.15, { at: lamp(2.23), sides: 6, col: s.paint(tone, 'deep') });
}

/** The boathouse at the back right, its doors on the water. */
function boathouse(s: Stuff, b: Builder, tone: IsleTone, { house }: Lagoon): void {
	const k = 1.12;
	const turn: Vec3 = [0, BOATHOUSE + PI, 0];
	const [cos, sin] = [Math.cos(turn[1]), Math.sin(turn[1])];
	const at = (a: number, y: number, d: number): Vec3 => [
		house.x + (a * cos + d * sin) * k,
		y * k,
		house.z + (d * cos - a * sin) * k
	];
	const white = s.paint('cream');
	const green = s.paint(tone);
	const glass = s.paint('glass');
	b.box(k * 1.9, k * 0.3, k * 2, { at: at(0, 0, 0), turn, col: s.paint(tone, 'deep') });
	b.box(k * 1.9, k * 1.05, k * 2, { at: at(0, 0.25, 0), turn, col: s.paint('cream', 'lit'), top: white });
	b.roof(k * 2.3, k * 0.95, k * 2.35, { at: at(0, 1.26, 0), turn, col: green, top: tint(s, tone, 'lit') });
	b.box(k * 1.1, k * 0.95, k * 0.06, { at: at(0, 0.16, 1), turn, col: s.paint(tone, 'dark') });
	b.box(k * 1.3, k * 0.1, k * 0.1, { at: at(0, 1.1, 1.02), turn, col: green });
	for (const side of [-0.6, 0.6]) b.box(k * 0.09, k * 0.95, k * 0.1, { at: at(side, 0.16, 1.02), turn, col: green });
	b.box(k * 0.26, k * 0.26, k * 0.06, { at: at(0, 1.45, 1), turn, col: glass, glow: true });
	for (const side of [-0.945, 0.945])
		for (const d of [-0.5, 0.45])
			b.box(k * 0.06, k * 0.36, k * 0.34, { at: at(side, 0.68, d), turn, col: glass, glow: true });
	b.box(k, k * 0.07, k * 1.1, { at: at(0, 0.1, 1.5), turn, col: white });
}

/** A line of floats before the fall, so that no boat drifts over, and a channel buoy. */
function buoys(s: Stuff, b: Builder, tone: IsleTone, { floats }: Lagoon): void {
	const white = s.paint('cream');
	const green = s.paint(tone);
	for (let i = -3; i <= 3; i++) {
		const at: Vec3 = [
			Math.sin(MOUTH) * floats + Math.cos(MOUTH) * i * 0.46,
			WATER + 0.04,
			Math.cos(MOUTH) * floats - Math.sin(MOUTH) * i * 0.46
		];
		b.add(new s.T.IcosahedronGeometry(0.14, 0), { at, col: i % 2 ? white : green });
	}
	const [x, z] = BUOY;
	const drums = [
		[0.36, 0.36, 0.17, -0.04, s.paint(tone, 'deep')],
		[0.3, 0.22, 0.3, 0.13, green],
		[0.22, 0.15, 0.26, 0.43, white],
		[0.15, 0.09, 0.24, 0.69, green]
	] as const;
	for (const [foot, top, h, y, col] of drums) b.drum(foot, top, h, { at: [x, WATER + y, z], sides: 9, col });
	b.ball(0.1, { at: [x, WATER + 1.02, z], col: s.paint('gold'), glow: true });
}

/** Trees at the back and rocks by the water: where round the lagoon, how large, and whether a tree is a tall one. */
function planting(s: Stuff, b: Builder, tone: IsleTone, { shore, reach }: Lagoon): void {
	const die = s.dice('lagoon');
	const trees: [number, number, boolean][] = [
		[2.95, 2.3, true],
		[3.2, 1.7, false],
		[-2.55, 2.1, false],
		[-2.3, 1.5, false],
		[-1.72, 1.8, true],
		[1.12, 1.35, false],
		[2.02, 1.6, false]
	];
	for (const [angle, h, tall] of trees) {
		const [x, , z] = round(angle, mix(shore(angle), reach(angle), 0.55), 0);
		shrub(s, b, die, { x, z, h, tone, tall, on: 0.26 + 0.3 * Math.max(0, -Math.cos(angle)) });
	}
	const stones: Pair[] = [
		[-0.2, 0.34],
		[-0.82, 0.42],
		[0.62, 0.34],
		[-1.4, 0.36]
	];
	for (const [angle, r] of stones) {
		const [x, , z] = round(angle, shore(angle) * 1.03, 0);
		rocks(s, b, die, { x, z, r, count: 3, tone, on: 0.14 });
	}
}

/** Light lying on still water, and at night each lamp's own on the water below it. */
function glints(s: Stuff, b: Builder, { jetty: { x, z }, house }: Lagoon): void {
	const pale = s.paint('water', 'pale');
	const lines: Vec3[] = [
		[-3.4, 5.1, 1.5],
		[3.6, 4.9, 1.1],
		[-5.2, -0.4, 1],
		[0.6, 3.4, 1.3],
		[3.9, -3.9, 1.2],
		[-2.4, -5.6, 1.6],
		[-0.6, 6.3, 0.8]
	];
	for (const [lx, lz, long] of lines) {
		b.box(long, 0.012, 0.055, { at: [lx, WATER, lz], col: pale });
		b.box(long * 0.5, 0.012, 0.05, { at: [lx + long * 0.4, WATER, lz + 0.22], col: pale });
	}
	if (!s.night) return;
	const lamps: Vec3[] = [
		[x - 0.7, z + 0.35, 1],
		[BUOY[0], BUOY[1] + 0.42, 0.7],
		[house.x - Math.sin(BOATHOUSE) * 2.3, house.z - Math.cos(BOATHOUSE) * 2.3, 1.1]
	];
	for (const [lx, lz, k] of lamps) {
		[0.5, 0.36, 0.42, 0.24, 0.16].forEach((long, i) => {
			const at: Vec3 = [lx + (i % 2 ? 0.05 : -0.04), WATER + 0.004, lz + i * 0.17];
			const col = s.paint('gold').lerp(s.paint('water'), 0.15 + i * 0.13);
			b.box(long * k, 0.012, 0.05, { at, col, glow: true });
		});
	}
}

/** What no boat may lie on: the jetty, the boathouse's doors, the floats before the fall and the buoy. */
function kept({ jetty: { x, z, long }, house, floats }: Lagoon): Vec3[] {
	return [
		[x - 0.1, z, 1.2],
		[x + 1.6, z, 0.8],
		[x + long - 0.4, z, 0.8],
		[house.x - Math.sin(BOATHOUSE) * 1.4, house.z - Math.cos(BOATHOUSE) * 1.4, 1.2],
		[Math.sin(MOUTH) * floats * 1.02, Math.cos(MOUTH) * floats * 1.02, 1.5],
		[BUOY[0], BUOY[1], 0.55]
	];
}

function fineOf(place: Placed, i: number, count: number): Fine {
	if (count < 24 && place.size > 3) return 3;
	if (count < 24 && place.size > 1.4) return 2;
	return place.size > 0.75 && (count < 24 || i < 10) ? 1 : 0;
}

export const cash: KindMaker = (s, { things: records, r, tone, seed = 'cash' }) => {
	const node = new s.T.Group();
	node.name = 'cash';
	const land = makeIsle(s, { tone, r, seed, bare: true });
	clearGround(s, land.node, tone);
	node.add(land.node);

	const unit = r / FIELD;
	const count = records.length;
	const lagoon = lagoonOf(reachOf(land, r), count);
	const b = s.build();
	water(s, b, lagoon);
	banks(s, b, tone, lagoon);
	fall(s, b, lagoon);
	jetty(s, b, tone, lagoon);
	boathouse(s, b, tone, lagoon);
	buoys(s, b, tone, lagoon);
	planting(s, b, tone, lagoon);
	glints(s, b, lagoon);
	const scene = b.done('lagoon');
	scene.scale.setScalar(unit);
	node.add(scene);

	const put = settle(
		records.map((record) => ({ size: Math.max(LEAST, lengthOf(record)), foot: 0.56, wide: 0.5, high: 1.05 })),
		{
			from: count < 2 ? 7.4 : count < 8 ? 6.6 : 5.6,
			squash: 1.75,
			turn: WIND,
			edge: (angle) => lagoon.shore(angle) * 0.95,
			blocks: kept(lagoon),
			slots: count < 2 ? [[-0.05, -0.05]] : [],
			room: count < 20 ? 0.07 : Math.min(0.42, 0.07 + (count - 17) * 0.009)
		}
	);
	const worn = looks(s, records, BOATS.length);
	/* Past forty the smallest are poured into one bed. */
	const own = count > 40 ? 28 : count;
	const things: Record<string, ThingModel> = {};
	const bed = s.build();
	records.forEach((record, i) => {
		const p = nth(put, i);
		const rig = nth(BOATS, nth(worn, i));
		const scale = p.size * unit;
		const at: Vec3 = [p.x * unit, WATER * unit, p.z * unit];
		const turn = WIND + (s.dice(`${record.id}lies`)() - 0.5) * 0.16;
		const model = { at, h: 1.05 * scale, r: 0.5 * scale };
		if (i >= own) {
			lowBoat(s, bed, tone, rig, { at, scale, turn: [0, turn, 0] });
			things[record.id] = { ...model, node: null };
			return;
		}
		const one = boat(s, tone, rig, fineOf(p, i, count), p.size > 1.1).done(record.id);
		const berth = stand(s, one, at, scale, turn);
		node.add(berth);
		things[record.id] = { ...model, node: berth };
	});
	if (count > own) node.add(bed.done('bed'));
	return { node, hooks: land.hooks, things };
};
