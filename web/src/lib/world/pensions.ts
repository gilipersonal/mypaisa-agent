/** Pensions (MA-497): a blue headland with a lighthouse for each. A tower's length is true to its amount; its lamp is lit
 * when the pension can be reached, and closed by its shutters while it is locked. three.js comes in through `Stuff`. */
import type * as THREE from 'three';
import { isle as makeIsle } from './land.ts';
import {
	FIELD,
	LEAST,
	TAU,
	clamp,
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
import type { Builder, IsleTone, KindMaker, Stuff, ThingModel, Three, Vec3 } from './types.ts';

const PI = Math.PI;

/* ---------- a lighthouse, one unit high ---------- */

/** Where the tower ends and its gallery begins. */
const BODY = 0.7;
const LAMP = 0.776;

type Paint = 'rings' | 'spiral' | 'crown' | 'blue' | 'halves' | 'belt';
type Cap = 'dome' | 'cone' | 'bell';

interface Look {
	foot: number;
	top: number;
	/** How the tower draws in on its way up: 1 is straight. */
	curve: number;
	sides: number;
	paint: Paint;
	/** How many rings of paint. */
	rings?: number;
	cap: Cap;
	/** A stout tower is a little lower, so that all cover the same from the front. */
	wide: number;
}

const TOWERS: readonly Look[] = [
	{ foot: 0.112, top: 0.07, curve: 1.35, sides: 16, paint: 'rings', rings: 5, cap: 'dome', wide: 1 },
	{ foot: 0.104, top: 0.066, curve: 1.1, sides: 16, paint: 'spiral', cap: 'cone', wide: 1 },
	{ foot: 0.118, top: 0.074, curve: 1, sides: 8, paint: 'crown', cap: 'bell', wide: 1.05 },
	{ foot: 0.108, top: 0.068, curve: 1.2, sides: 16, paint: 'blue', cap: 'dome', wide: 0.97 },
	{ foot: 0.116, top: 0.078, curve: 1.7, sides: 12, paint: 'halves', cap: 'cone', wide: 1.04 },
	{ foot: 0.11, top: 0.066, curve: 1.4, sides: 16, paint: 'rings', rings: 9, cap: 'bell', wide: 0.95 },
	{ foot: 0.12, top: 0.076, curve: 1, sides: 6, paint: 'belt', cap: 'cone', wide: 1.05 }
];

/** How finely one is carved: 2 is seen near, 1 stands among a dozen, 0 among a crowd. */
type Fine = 0 | 1 | 2;

/** Half the tower's width at a height. */
function sideAt(look: Look, y: number): number {
	const t = clamp(y / BODY, 0, 1);
	return 0.93 * (look.top + (look.foot - look.top) * Math.pow(1 - t, look.curve));
}

interface Band {
	/** From and to, round the tower. */
	from: number;
	to: number;
	low: (angle: number) => number;
	high: (angle: number) => number;
	rows: number;
	sides: number;
}

/** A band of paint round the tower between two heights that may climb, so that a ring, a spiral and a half are one
 * shape. */
function band(T: Three, look: Look, o: Band): THREE.BufferGeometry {
	const solid = heap(T);
	const count = Math.max(1, Math.round((o.sides * (o.to - o.from)) / TAU));
	const at = (i: number, row: number): Vec3 => {
		const angle = mix(o.from, o.to, i / count);
		const y = mix(clamp(o.low(angle), 0, BODY), clamp(o.high(angle), 0, BODY), row / o.rows);
		const r = sideAt(look, y);
		return [Math.sin(angle) * r, y, Math.cos(angle) * r];
	};
	for (let i = 0; i < count; i++) {
		for (let row = 0; row < o.rows; row++) {
			const [a, b, c, d] = [at(i, row), at(i + 1, row), at(i + 1, row + 1), at(i, row + 1)];
			/* Where a spiral has run off the tower there is nothing left to paint. */
			if (c[1] - b[1] < 1e-5 && d[1] - a[1] < 1e-5) continue;
			solid.quad(a, b, c, d);
		}
	}
	return solid.done();
}

/** The lighthouse of one record. */
function tower(s: Stuff, tone: IsleTone, look: Look, shut: boolean, fine: Fine): Builder {
	const b = s.build();
	const blue = s.paint(tone);
	const blueUp = tint(s, tone, 'lit');
	const deep = s.paint(tone, 'deep');
	const dark = s.paint(tone, 'dark');
	const white = s.paint('cream');
	const gold = s.paint('gold');
	const sides = fine === 2 ? look.sides : Math.min(look.sides, fine === 1 ? 10 : 7);
	/* A tower of few sides shows a flat face, not a corner, to the front. */
	const turn = look.sides < 12 ? PI / look.sides : 0;

	painted();
	b.drum(look.foot * 1.3, look.foot * 1.2, 0.026, { sides, turn: [0, turn, 0], col: deep, top: blue });
	if (fine) door();
	gallery();
	lantern();
	return b;

	function painted(): void {
		const rows = fine === 2 ? 2 : 1;
		const ring = (low: number, high: number, inBlue: boolean): void => {
			const shape = { from: turn, to: turn + TAU, low: () => low * BODY, high: () => high * BODY, rows, sides };
			b.add(band(s.T, look, shape), { col: inBlue ? blue : white, top: inBlue ? blueUp : white });
		};
		switch (look.paint) {
			case 'rings': {
				const count = look.rings ?? 5;
				for (let i = 0; i < count; i++) ring(i / count, (i + 1) / count, i % 2 === 1);
				break;
			}
			case 'crown':
				ring(0, 0.14, true);
				ring(0.14, 0.66, false);
				ring(0.66, 1, true);
				break;
			case 'blue':
				ring(0, 0.3, true);
				ring(0.3, 0.4, false);
				ring(0.4, 0.76, true);
				ring(0.76, 0.86, false);
				ring(0.86, 1, true);
				break;
			case 'belt':
				ring(0, 0.38, false);
				ring(0.38, 0.68, true);
				ring(0.68, 1, false);
				break;
			case 'halves':
				for (let i = 0; i < 6; i++) {
					const shape: Band = {
						from: (i / 6) * TAU + 0.5,
						to: ((i + 1) / 6) * TAU + 0.5,
						low: () => 0,
						high: () => BODY,
						rows: rows + 1,
						sides: sides * 1.5
					};
					b.add(band(s.T, look, shape), { col: i % 2 ? blue : white, top: i % 2 ? blueUp : white });
				}
				break;
			case 'spiral': {
				const pitch = BODY * 0.52;
				for (let i = -2; i < 5; i++) {
					const shape: Band = {
						from: 0,
						to: TAU,
						low: (angle) => pitch * (i / 2 + angle / TAU),
						high: (angle) => pitch * ((i + 1) / 2 + angle / TAU),
						rows,
						sides: sides * (fine === 2 ? 1.4 : 1)
					};
					b.add(band(s.T, look, shape), { col: i % 2 ? blue : white, top: i % 2 ? blueUp : white });
				}
			}
		}
	}

	/** A door in its porch, two steps, and windows that climb as the stair inside does. */
	function door(): void {
		const flat = sides < 9 ? Math.cos(PI / sides) : 1;
		const z = sideAt(look, 0.05) * flat;
		b.box(0.07, 0.098, 0.036, { at: [0, 0.02, z - 0.006], col: deep });
		b.roof(0.09, 0.034, 0.046, { at: [0, 0.117, z - 0.002], col: dark });
		b.box(0.042, 0.076, 0.012, {
			at: [0, 0.022, z + 0.008],
			col: s.paint(s.night ? 'glass' : 'gold'),
			glow: fine === 2
		});
		b.box(0.096, 0.017, 0.05, { at: [0, 0, z + 0.05], col: white });
		b.box(0.082, 0.033, 0.03, { at: [0, 0, z + 0.035], col: white });
		const windows: Pair[] = [
			[0.33, 0.27],
			[-0.45, 0.4],
			[0.12, 0.53],
			[2.2, 0.36],
			[3.5, 0.5],
			[4.6, 0.3]
		];
		for (const [round, y] of windows.slice(0, fine === 2 ? 6 : 3)) {
			const face = TAU / sides;
			/* On a tower of few sides a window sits in the middle of a face. */
			const angle = sides < 9 ? Math.round((round - turn) / face - 0.5) * face + turn + face / 2 : round;
			const r = sideAt(look, y) * flat;
			const at = (far: number, up: number): Vec3 => [Math.sin(angle) * far, up, Math.cos(angle) * far];
			if (fine === 2) b.box(0.036, 0.056, 0.02, { at: at(r - 0.004, y - 0.007), turn: [0, angle, 0], col: dark });
			b.box(0.023, 0.041, 0.02, { at: at(r, y), turn: [0, angle, 0], col: s.paint('glass'), glow: fine === 2 });
		}
	}

	/** A corbel, a deck and a white rail. */
	function gallery(): void {
		const r = look.top * 1.62;
		const deck: Pair[] = [
			[look.top * 0.98, BODY - 0.028],
			[r * 0.94, BODY - 0.002],
			[r, BODY],
			[r, BODY + 0.014],
			[0.001, BODY + 0.014]
		];
		b.turned(deck, { sides: fine === 2 ? 14 : fine ? 10 : 7, col: deep });
		const rail = (from: number, to: number, low: number, high: number, round: number): void => {
			const hoop: Pair[] = [
				[r * from, BODY + low],
				[r * to, BODY + low],
				[r * to, BODY + high],
				[r * from, BODY + high],
				[r * from, BODY + low]
			];
			b.turned(hoop, { sides: round, col: white });
		};
		if (fine < 2) {
			rail(0.9, 0.98, 0.012, 0.05, fine ? 10 : 7);
			return;
		}
		for (let i = 0; i < 12; i++) {
			const angle = (i / 12) * TAU;
			const at: Vec3 = [Math.sin(angle) * r * 0.94, BODY + 0.014, Math.cos(angle) * r * 0.94];
			b.box(0.006, 0.046, 0.006, { at, turn: [0, angle, 0], col: white });
		}
		for (const y of [0.036, 0.06]) rail(0.915, 0.965, y - 0.004, y + 0.004, 14);
	}

	/** The lantern: open to the sky round its lens, or closed by its shutters; its cap, and a gold ball on top. */
	function lantern(): void {
		const r = look.top * 0.84;
		const y = BODY + 0.014;
		const high = 0.108;
		const panes = fine === 2 ? 8 : 6;
		const face: Vec3 = [0, PI / panes, 0];
		if (fine) b.drum(r * 1.04, r * 1.04, 0.022, { at: [0, y, 0], sides: panes, col: white });
		if (shut) {
			b.drum(r, r, high, { at: [0, y, 0], sides: panes, turn: face, col: blueUp });
			const slats = fine === 2 ? [0.036, 0.054, 0.072, 0.09] : fine ? [0.036, 0.054] : [];
			for (const up of slats) {
				const slat: Pair[] = [
					[r, up - 0.0045],
					[r * 1.07, up - 0.004],
					[r, up + 0.004]
				];
				b.turned(slat, { at: [0, y, 0], sides: panes, turn: face, col: deep });
			}
		} else {
			const lens: Pair[] = [
				[0.012, 0.02],
				[r * 0.5, 0.034],
				[r * 0.66, 0.062],
				[r * 0.5, 0.09],
				[0.012, 0.104]
			];
			b.turned(lens, { at: [0, y, 0], sides: fine ? 8 : 5, col: gold, top: s.paint('gold', 'pale'), glow: true });
		}
		for (let i = 0; i < panes; i++) {
			if (!fine && i % 2 === 0) continue;
			const angle = ((i + 0.5) / panes) * TAU;
			const at: Vec3 = [Math.sin(angle) * r, y, Math.cos(angle) * r];
			b.box(fine ? 0.0085 : 0.013, high, 0.0085, { at, turn: [0, angle, 0], col: shut ? white : dark });
		}
		const eaves = y + high;
		const up = 1 - eaves - 0.034;
		const round = fine === 2 ? 12 : fine ? 9 : 7;
		b.turned(capOf(look.cap, r * 1.28, up, fine), { at: [0, eaves, 0], sides: round, col: blue, top: blueUp });
		if (fine) b.drum(r * 1.38, r * 1.38, 0.004, { at: [0, eaves - 0.003, 0], sides: round, col: dark });
		b.add(new s.T.IcosahedronGeometry(0.0125, 0), { at: [0, eaves + up + 0.006, 0], col: gold });
		if (fine) b.drum(0.0035, 0.002, 0.034, { at: [0, eaves + up, 0], sides: 4, col: dark });
	}
}

/** The outline of a cap `r` wide at its eaves and `h` high. */
function capOf(cap: Cap, r: number, h: number, fine: Fine): Pair[] {
	if (!fine) {
		return [
			[r * 1.06, 0],
			[r * (cap === 'cone' ? 0.66 : 0.86), h * 0.42],
			[0.001, h]
		];
	}
	switch (cap) {
		case 'dome':
			return [
				[r, 0],
				[r, 0.008],
				[r * 0.94, h * 0.26],
				[r * 0.72, h * 0.5],
				[r * 0.3, h * 0.66],
				[r * 0.24, h * 0.68],
				[r * 0.22, h * 0.84],
				[r * 0.1, h],
				[0.001, h]
			];
		case 'cone':
			return [
				[r * 1.08, 0],
				[r * 1.08, 0.008],
				[r * 0.12, h],
				[0.001, h]
			];
		case 'bell':
			return [
				[r * 1.12, 0],
				[r * 1.1, 0.01],
				[r * 0.72, h * 0.36],
				[r * 0.56, h * 0.66],
				[r * 0.12, h],
				[0.001, h]
			];
	}
}

/** One of the many small ones, four plain shapes, poured straight into the bed they share. */
function lowTower(s: Stuff, bed: Builder, tone: IsleTone, shut: boolean, at: Vec3, scale: Vec3, turn: number): void {
	const shapes = [
		[0.1, 0.09, 0, 0.36, s.paint('cream')],
		[0.09, 0.075, 0.36, 0.7, s.paint(tone)],
		[0.055, 0.055, 0.7, 0.82, shut ? s.paint(tone, 'deep') : s.paint('gold')],
		[0.09, 0.001, 0.8, 1, s.paint(tone)]
	] as const;
	for (const [r0, r1, y0, y1, col] of shapes) {
		const outline: Pair[] = [
			[r0, y0],
			[r1, y1]
		];
		bed.turned(outline, { at, scale, turn: [0, turn, 0], sides: 5, col });
	}
}

/** The beam of the largest that is lit: a soft wedge that fades to nothing. It is light and not a thing, so it takes no
 * part in picking or measuring, and it has one skin of its own: given another, as when a filter fades its tower, it
 * goes out. */
function beamOf(s: Stuff, long: number): THREE.Mesh {
	const { T } = s;
	const skin = new T.MeshBasicMaterial({
		vertexColors: true,
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide
	});
	const light = s.paint('gold', 'lit');
	const corners: number[] = [];
	const colours: number[] = [];
	const rounds = 10;
	const parts = 4;
	const put = (i: number, part: number): void => {
		const [angle, t] = [(i / rounds) * TAU, part / parts];
		const r = mix(0.03, 0.16, t);
		corners.push(mix(0.03, long, t), Math.sin(angle) * r, Math.cos(angle) * r);
		colours.push(light.r, light.g, light.b, 0.17 * Math.pow(1 - t, 1.5));
	};
	for (let i = 0; i < rounds; i++) {
		for (let part = 0; part < parts; part++) {
			put(i, part);
			put(i + 1, part);
			put(i + 1, part + 1);
			put(i, part);
			put(i + 1, part + 1);
			put(i, part + 1);
		}
	}
	const wedge = new T.BufferGeometry();
	wedge.setAttribute('position', new T.BufferAttribute(new Float32Array(corners), 3));
	wedge.setAttribute('color', new T.BufferAttribute(new Float32Array(colours), 4));
	/* No size, so that a camera framing the island does not make room for its light. */
	wedge.boundingBox = new T.Box3(new T.Vector3(), new T.Vector3());
	const beam = new T.Mesh(wedge, skin);
	beam.name = 'beam';
	beam.frustumCulled = false;
	beam.raycast = () => undefined;
	Object.defineProperty(beam, 'material', {
		get: () => skin,
		set: (given: THREE.Material) => {
			beam.visible = given === skin || s.skins.includes(given);
		}
	});
	return beam;
}

/* ---------- the headland ---------- */

/** The keeper's cottage, its foot at `x`, `z`, about twice `k` long. */
function cottage(s: Stuff, b: Builder, tone: IsleTone, x: number, z: number, k: number, turn: number): void {
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const at = (a: number, y: number, d: number): Vec3 => [
		x + (a * cos + d * sin) * k,
		y * k,
		z + (d * cos - a * sin) * k
	];
	const facing: Vec3 = [0, turn, 0];
	const white = s.paint('cream');
	const blue = s.paint(tone);
	const deep = s.paint(tone, 'deep');
	const glass = s.paint('glass');
	b.box(k * 1.7, k * 0.72, k * 0.95, { at: at(0, 0, 0), turn: facing, col: s.paint('cream', 'lit'), top: white });
	b.roof(k * 1.16, k * 0.62, k * 1.9, {
		at: at(0, 0.7, 0),
		turn: [0, turn + PI / 2, 0],
		col: blue,
		top: tint(s, tone, 'lit')
	});
	b.box(k * 0.24, k * 0.62, k * 0.24, { at: at(0.5, 0.92, -0.12), turn: facing, col: white });
	b.box(k * 0.3, k * 0.07, k * 0.3, { at: at(0.5, 1.52, -0.12), turn: facing, col: deep });
	b.box(k * 0.3, k * 0.5, k * 0.06, { at: at(-0.08, 0, 0.475), turn: facing, col: s.night ? glass : blue, glow: true });
	b.box(k * 0.5, k * 0.06, k * 0.3, { at: at(-0.08, 0.54, 0.58), turn: facing, col: deep });
	for (const a of [-0.55, 0.42]) {
		b.box(k * 0.3, k * 0.3, k * 0.05, { at: at(a, 0.24, 0.46), turn: facing, col: deep });
		b.box(k * 0.22, k * 0.22, k * 0.05, { at: at(a, 0.28, 0.485), turn: facing, col: glass, glow: true });
	}
	b.box(k * 0.05, k * 0.26, k * 0.26, { at: at(0.845, 0.26, 0), turn: facing, col: glass, glow: true });
}

/** Light falling out of an open door: a wedge of warm ground, `wide` at the sill, going out along `turn`. */
function spill(s: Stuff, b: Builder, tone: IsleTone, [x, y, z]: Vec3, wide: number, turn: number): void {
	const wedge = [
		[-0.5, 0],
		[-1.15, 2.3],
		[-0.5, 2.7],
		[0.5, 2.7],
		[1.15, 2.3],
		[0.5, 0]
	].map(([a = 0, d = 0]) => new s.T.Vector2(a * wide, -d * wide));
	b.add(new s.T.ShapeGeometry(new s.T.Shape(wedge)).rotateX(-PI / 2), {
		at: [x, y + 0.03, z],
		turn: [0, turn, 0],
		col: s.paint('gold', 'lit').lerp(tint(s, tone, 'pale'), 0.42),
		glow: true
	});
}

/** How high the shelf of rock under the largest is. */
const SHELF = 0.34;

/** A low shelf of rock round a point, no two of its corners as far out. */
function shelf(s: Stuff, b: Builder, tone: IsleTone, x: number, z: number, wide: number, deep: number): void {
	const die = s.dice('shelf');
	const count = 13;
	const outline = Array.from({ length: count }, (_, i): Pair => {
		const angle = (i / count) * TAU;
		const k = 0.86 + die() * 0.28;
		return [x + Math.sin(angle) * wide * k, z - Math.cos(angle) * deep * k];
	});
	b.slab(outline, SHELF, { col: tint(s, tone, 'lit'), top: tint(s, tone, 'wash'), rough: 0.03 });
}

/** The cove at the front right: sand, still water in two depths, rocks, and a rowing boat pulled in. */
function coveAt(
	s: Stuff,
	b: Builder,
	tone: IsleTone,
	die: () => number,
	reach: (a: number) => number,
	x: number,
	z: number
) {
	const count = 16;
	const shore = (wide: number, deep: number): Pair[] =>
		Array.from({ length: count }, (_, i): Pair => {
			const angle = (i / count) * TAU;
			const k = 1 + 0.13 * Math.sin(angle * 2 + 0.7) + 0.06 * Math.sin(angle * 5);
			const [dx, dz] = [Math.sin(angle) * k, -Math.cos(angle) * k];
			/* Never over the edge of the land. */
			const [wx, wz] = [x + dx * 2.6, z + dz * 2];
			const keep = Math.min(1, (reach(Math.atan2(wx, wz)) * 0.93) / Math.hypot(wx, wz));
			return [(x + dx * wide) * keep, (z + dz * deep) * keep];
		});
	const water = shore(2.6, 2);
	b.slab(shore(3.05, 2.45), 0.07, { col: s.paint('sand', 'pale') });
	b.slab(water, 0.1, { col: s.paint('water', 'lit') });
	b.slab(
		water.map(([wx, wz]): Pair => [mix(wx, x, 0.28), mix(wz, z, 0.28)]),
		0.125,
		{ col: s.paint('water') }
	);
	rocks(s, b, die, { x: x + 2.5, z: z - 1.1, r: 0.62, count: 4, tone });
	rocks(s, b, die, { x: x - 1.6, z: z + 1.5, r: 0.42, count: 3, tone });
	rocks(s, b, die, { x: x + 1.5, z: z + 1, r: 0.3, count: 2, tone });
	const boat = hull(s.T, true);
	const lies = { at: [x + 0.55, 0.14, z + 0.55], turn: [0, -0.5, 0], scale: [1.7, 1.9, 1.9] } as const;
	b.add(boat.planks, { ...lies, col: s.paint(tone) });
	b.add(boat.rail, { ...lies, col: s.paint('cream') });
	b.add(boat.deck, { ...lies, col: s.paint('sand', 'lit') });
}

/** Where the largest like to stand when they are few: the great one left of the middle, the rest round it. */
const FEW: readonly Pair[] = [
	[-0.26, -0.14],
	[0.3, -0.5],
	[0.68, -0.1],
	[-0.72, 0.06],
	[-0.36, 0.62],
	[0.06, 0.64],
	[-0.62, -0.5]
];

/** Which way a tower turns its door: always to the front, a little towards the middle from the side it stands on. */
const facingOf = (p: Placed): number => clamp((p.x / FIELD) * 0.5, -0.4, 0.4);

interface Plan {
	put: readonly Placed[];
	cove: Vec3 | null;
	hut: Vec3 | null;
	hutTurn: number;
	/** How many have a lighthouse of their own; the rest share one bed. */
	own: number;
}

function planOf(sizes: readonly number[], reach: (angle: number) => number): Plan {
	const count = sizes.length;
	const cove: Vec3 | null = count < 12 ? [4.7, 5.6, 2.5] : null;
	const hut: Vec3 | null =
		count < 2 ? [4.3, -0.9, 1.5] : count < 8 ? [1.3, 0.7, 1.5] : count < 26 ? [-6.6, 1.8, 1.2] : null;
	const put = settle(
		sizes.map((size) => ({ size, foot: 0.16, wide: 0.125, high: 1 })),
		{
			from: count < 2 ? 14.5 : count < 8 ? 13.4 : 12.4,
			edge: (angle) => reach(angle) * 0.93,
			blocks: [cove, hut].filter((block) => block !== null),
			slots: count < 2 ? [[-0.12, -0.12]] : count < 8 ? FEW : [],
			room: count < 20 ? 0.05 : Math.min(1.15, 0.05 + (count - 17) * 0.026)
		}
	);
	return {
		put,
		cove,
		hut,
		hutTurn: count < 2 ? -0.2 : count < 8 ? 0.3 : 0.5,
		own: count > 100 ? 14 : count > 32 ? 28 : count
	};
}

/** Everything on the headland but the lighthouses, in the field's units. */
function headland(s: Stuff, tone: IsleTone, plan: Plan, reach: (angle: number) => number): THREE.Group {
	const b = s.build();
	const die = s.dice('headland');
	const { put, cove, hut } = plan;
	const few = put.length < 12;
	const first = put[0];

	if (few && first) shelf(s, b, tone, first.x - 0.3, first.z + 0.1, first.foot * 1.4 + 0.4, first.foot * 1.62 + 0.6);
	if (cove) {
		coveAt(s, b, tone, die, reach, cove[0], cove[1]);
		if (first) path(first, cove);
	}
	if (hut) cottage(s, b, tone, hut[0], hut[1], hut[2] * 0.92, plan.hutTurn);
	edges();
	if (s.night) doorLight();
	return b.done('headland');

	/** Flat stones from the largest's door, and steps down to the water. */
	function path(from: Placed, [cx, cz]: Vec3): void {
		const cream = s.paint('cream');
		const [x0, z0, x1, z1] = [from.x, from.z + from.foot * 1.8 + 1.2, cx - 1.5, cz - 1.7];
		const count = 7;
		for (let i = 0; i < count; i++) {
			const t = i / (count - 1);
			const x = mix(x0, x1, t) - Math.sin(t * PI) * 0.5;
			const z = mix(z0, z1, t) + Math.sin(t * PI) * 0.9;
			const under = put.some((p) => p !== from && Math.hypot(x - p.x, z - p.z) < p.foot + 0.4);
			if (under || (hut && Math.hypot(x - hut[0], z - hut[1]) < hut[2])) continue;
			const flat = { scale: [1.25, 1, 0.85], turn: [0, i, 0], sides: 7, col: cream } as const;
			b.drum(0.36, 0.32, 0.07, { at: [x, i ? 0 : 0.02, z], ...flat });
		}
		for (let i = 0; i < 4; i++) {
			const at: Vec3 = [cx - 1.15 + i * 0.2, 0, cz - 1.75 + i * 0.27];
			b.box(1.05, 0.36 - i * 0.075, 0.3, { at, turn: [0, 0.62, 0], col: cream });
		}
	}

	/** Rocks at the sea's edge and low bushes, never before a door. */
	function edges(): void {
		const clear = (x: number, z: number, room: number): boolean =>
			put.every((p) => {
				const before = z > p.z && z - p.z < 3 && Math.abs(x - p.x) < p.foot + 0.4;
				return !before && Math.hypot(x - p.x, z - p.z) > p.foot + room;
			}) && [cove, hut].every((block) => !block || Math.hypot(x - block[0], z - block[1]) > block[2] + room);
		let laid = 0;
		for (let tries = 0; tries < 40 && laid < (few ? 7 : 5); tries++) {
			const angle = die() * TAU;
			const far = reach(angle) * (0.8 + die() * 0.09);
			const [x, z] = [Math.sin(angle) * far, Math.cos(angle) * far];
			if (!clear(x, z, 0.7)) continue;
			laid++;
			if (laid % 3) rocks(s, b, die, { x, z, r: 0.38 + die() * 0.3, count: 3, tone });
			else shrub(s, b, die, { x, z, h: 1.5 + die() * 0.6, tone });
		}
	}

	function doorLight(): void {
		if (put.length <= 12) {
			for (const [i, p] of put.entries()) {
				if (p.size < 3) continue;
				const turn = facingOf(p);
				const far = p.size * 0.2;
				const y = few && i === 0 ? SHELF : 0;
				spill(s, b, tone, [p.x + Math.sin(turn) * far, y, p.z + Math.cos(turn) * far], p.size * 0.055, turn);
			}
		}
		if (!hut) return;
		const [turn, k] = [plan.hutTurn, hut[2] * 0.92];
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		const at: Vec3 = [hut[0] + (0.5 * sin - 0.08 * cos) * k, 0, hut[1] + (0.5 * cos + 0.08 * sin) * k];
		spill(s, b, tone, at, k * 0.3, turn);
	}
}

export const pensions: KindMaker = (s, { things: records, r, tone, seed = 'pensions' }) => {
	const node = new s.T.Group();
	node.name = 'pensions';
	const land = makeIsle(s, { tone, r, seed });
	clearGround(s, land.node, tone);
	node.add(land.node);

	const unit = r / FIELD;
	const reach = reachOf(land, r);
	const plan = planOf(
		records.map((record) => Math.max(LEAST, lengthOf(record))),
		reach
	);
	const scene = headland(s, tone, plan, reach);
	scene.scale.setScalar(unit);
	node.add(scene);

	const count = records.length;
	const worn = looks(s, records, TOWERS.length);
	const things: Record<string, ThingModel> = {};
	const bed = s.build();
	let beam: THREE.Mesh | null = null;
	records.forEach((record, i) => {
		const p = nth(plan.put, i);
		const look = nth(TOWERS, nth(worn, i));
		const wide = p.size * look.wide * unit;
		const high = (p.size / look.wide) * unit;
		const at: Vec3 = [p.x * unit, count < 12 && i === 0 ? SHELF * unit : 0, p.z * unit];
		const model = { at, h: high, r: p.foot * unit };
		const turn = facingOf(p);
		if (i >= plan.own) {
			lowTower(s, bed, tone, record.locked === true, at, [wide, high, wide], turn);
			things[record.id] = { ...model, node: null };
			return;
		}
		const fine: Fine = count < 8 ? 2 : count < 20 && i < 9 ? 1 : 0;
		const one = tower(s, tone, look, record.locked === true, fine).done(record.id);
		const own = stand(s, one, at, [wide, high, wide], turn);
		node.add(own);
		things[record.id] = { ...model, node: own };
		if (s.night && !record.locked && !beam) {
			beam = beamOf(s, 7.5 / p.size);
			beam.position.set(0, LAMP * high, 0);
			beam.scale.setScalar(high);
			/* Out over the sea, on the side where there is more of it to see. */
			beam.rotation.y = p.x < 1 ? PI + 0.25 : -0.25;
			own.add(beam);
		}
	});
	if (count > plan.own) node.add(bed.done('bed'));
	return { node, hooks: land.hooks, things };
};
