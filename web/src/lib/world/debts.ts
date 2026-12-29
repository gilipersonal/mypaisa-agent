/** What each debt bought, on its own small island (MA-496, 1d): a house, two flats, one still in its scaffolding, two cars,
 * a front door, a letter, a phone, a parcel, and the credit card on its raft. The ground is the islands' own (`isle` in
 * `land.ts`) and the homes are Property's (`homes.ts`); the rest is built here with the same solids and the same paint.
 * They are all of one size: they say what a debt is, never how much. An island is 6 across, its turf at y = 0, its front
 * to +z. three.js is handed in with the paint, never imported. */
import type * as THREE from 'three';
import type { DebtLook, DebtWhat } from '#lib/components/debts/parts.ts';
import type { PartTone } from '#lib/wealth/records.ts';
import { coatOf, drawHome, siteOf } from './homes.ts';
import type { Form } from './homes.ts';
import { isle } from './land.ts';
import type { Ground } from './land.ts';
import { PI } from './shapes.ts';
import type { Builder, IsleTone, PaintStep, PaintTone, PartOptions, Stuff, Vec3 } from './types.ts';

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

type Corner2 = readonly [number, number];
/** An outline as it reads on paper: "x y, x y, ...". */
const outline = (said: string): Corner2[] =>
	said.split(',').map((corner): Corner2 => {
		const [x = NaN, y = NaN] = corner.trim().split(' ').map(Number);
		return [x, y];
	});

/* ---------- the colours ---------- */

/** Colours that are no kind's. The card's navy is the app's own hero, a step lighter by night so that it stands clear. */
const OWN = {
	day: { navy: '#1C2E4D', white: '#FFFAF3', tyre: '#22283A', sky: '#7FA3F0', dawn: '#FFE3CC', wave: '#5F86D8' },
	night: { navy: '#40598C', white: '#EFE7E4', tyre: '#141B33', sky: '#6E93F2', dawn: '#FFD9B8', wave: '#5F86D8' }
};
/** The steps of `stuff.ts`, for a colour that is not one of its own; a test holds the two equal. */
const STEPS: Record<PaintStep, readonly [string, number]> = {
	dark: ['#0B1224', 0.42],
	deep: ['#0F1A33', 0.2],
	base: ['#FFFFFF', 0],
	lit: ['#FFE9D2', 0.2],
	pale: ['#FFF4E8', 0.48],
	wash: ['#FFF8F0', 0.74]
};
/** How much deeper the second, the third and the fourth of a kind are: the shades of their sheets of paper. */
const DEEPER = [0, 0.22, 0.4, 0.12];
/** The tone a thing's own colour is handed to `isle` and the homes under. */
const SLOT: IsleTone = 'c2';

/** Two colours mixed as the page mixes them, not as light does: a pale shade stays clean. */
function blend(from: THREE.Color, to: THREE.Color, much: number): THREE.Color {
	const [a, b] = [from.clone().convertLinearToSRGB(), to.clone().convertLinearToSRGB()];
	return a.lerp(b, much).convertSRGBToLinear();
}

/** The same stuff, with this debt's own colour in `SLOT`. */
export function inShade(s: Stuff, tone: PartTone, nth = 0, pale = false): Stuff {
	const { T, night } = s;
	const own = night ? OWN.night : OWN.day;
	const kind = tone === 'owed' ? (pale ? 'c2' : null) : tone;
	let base = kind ? s.paint(kind) : new T.Color(own.navy);
	const deeper = DEEPER[nth % DEEPER.length] ?? 0;
	// brown only goes grey when it is darkened, so the second of the amber ones turns to rust
	if (tone === 'c4' && nth % DEEPER.length === 1) base = blend(base, s.paint('c1'), 0.42);
	else if (deeper) base = blend(base, new T.Color(STEPS.dark[0]), night ? deeper * 0.8 : deeper);
	if (pale) base = blend(base, new T.Color('#FFFFFF'), 0.56);
	return {
		...s,
		paint(of: PaintTone, step: PaintStep = 'base') {
			if (of !== SLOT) return s.paint(of, step);
			const [into, much] = STEPS[step];
			return base.clone().lerp(new T.Color(into), much);
		}
	};
}

function coloursOf(s: Stuff, own: Stuff, tone: PartTone, pale: boolean) {
	const { T, night } = s;
	const hex = night ? OWN.night : OWN.day;
	const of = (step?: PaintStep) => own.paint(SLOT, step);
	const [base, line, lit] = [of(), of('dark'), of('lit')];
	const [wall, glass, gold] = [s.paint('cream'), s.paint('glass'), s.paint('gold')];
	const white = new T.Color(hex.white);
	return {
		tone: base,
		deep: base.clone().lerp(line, 0.45),
		line,
		lit,
		pale: of('pale'),
		wash: of('wash'),
		wall,
		shade: wall.clone().lerp(lit, 0.4),
		white,
		glass,
		/** Seen into at night, a cabin is warmer than a room. */
		cabin: night ? glass.clone().lerp(new T.Color('#C9783A'), 0.3) : glass,
		ink: s.paint('ink'),
		gold,
		sun: gold.clone().lerp(white, 0.35),
		coral: s.paint('c1'),
		tyre: new T.Color(hex.tyre),
		/** Amber paint is brighter than the amber a figure is written in; the other kinds' own colours are bright enough. */
		body: tone === 'c4' && !pale ? base.clone().lerp(gold, night ? 0.8 : 0.62) : base.clone(),
		/** Another morning: what the door opens on, and what the phone shows. */
		sky: new T.Color(hex.sky),
		dawn: new T.Color(hex.dawn),
		wave: new T.Color(hex.wave)
	};
}
type Colours = ReturnType<typeof coloursOf>;

/* ---------- a place to build in ---------- */

type BenchOptions = PartOptions & {
	col: THREE.Color;
	/** Lit by itself by day too: a sky seen through a door, a screen. */
	always?: boolean;
	/** Bends the solid before it is laid. */
	warp?: (corner: THREE.Vector3) => void;
	/** Takes the corner off an outline all round. */
	bevel?: number;
	/** Another width at its back, for a disc. */
	back?: number;
};

/** Every solid is laid with its own `at` and `turn` inside the place, and `sub` is a place inside it. */
interface Bench {
	sub(at: Vec3, turn?: number | Vec3, scale?: number | Vec3): Bench;
	add(geometry: THREE.BufferGeometry, o: BenchOptions): Bench;
	box(w: number, h: number, d: number, o: BenchOptions): Bench;
	drum(foot: number, top: number, h: number, o: BenchOptions): Bench;
	/** A drum lying along z, its middle at 0: wheels, seals, knobs. */
	disc(r: number, d: number, o: BenchOptions): Bench;
	ball(r: number, o: BenchOptions): Bench;
	/** An outline of [x, y] corners seen from the front, `d` deep, its middle at z = 0. */
	cut(corners: readonly Corner2[], d: number, o: BenchOptions): Bench;
	/** An outline of [x, z] corners lying down, `h` thick from its foot. */
	lay(corners: readonly Corner2[], h: number, o: BenchOptions): Bench;
	bar(from: Vec3, to: Vec3, thick: number, o: BenchOptions): Bench;
	ring(r: number, thick: number, o: BenchOptions): Bench;
}

function benchOf(s: Stuff, poured: Builder, lit: Builder, matrix: THREE.Matrix4): Bench {
	const { T } = s;
	const placed = (at: Vec3, turn: Vec3, scale: number | Vec3): THREE.Matrix4 =>
		new T.Matrix4().compose(
			new T.Vector3(...at),
			new T.Quaternion().setFromEuler(new T.Euler(...turn)),
			typeof scale === 'object' ? new T.Vector3(...scale) : new T.Vector3(scale, scale, scale)
		);
	const shapeOf = (corners: readonly Corner2[], way: 1 | -1) =>
		new T.Shape(corners.map(([x, y]) => new T.Vector2(x, y * way)));
	const bench: Bench = {
		sub: (at, turn = 0, scale = 1) =>
			benchOf(
				s,
				poured,
				lit,
				matrix.clone().multiply(placed(at, typeof turn === 'object' ? turn : [0, turn, 0], scale))
			),
		add(geometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, always, warp, bevel: _, back: __, ...look }) {
			if (warp) {
				const corners = geometry.getAttribute('position');
				const corner = new T.Vector3();
				for (let i = 0; i < corners.count; i++) {
					corner.fromBufferAttribute(corners, i);
					warp(corner);
					corners.setXYZ(i, corner.x, corner.y, corner.z);
				}
			}
			geometry.applyMatrix4(matrix.clone().multiply(placed(at, turn, scale)));
			(always ? lit : poured).add(geometry, look);
			return bench;
		},
		box: (w, h, d, o) => bench.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o),
		drum: (foot, top, h, o) => bench.add(new T.CylinderGeometry(top, foot, h, o.sides ?? 8).translate(0, h / 2, 0), o),
		disc: (r, d, o) => bench.add(new T.CylinderGeometry(r, o.back ?? r, d, o.sides ?? 14).rotateX(PI / 2), o),
		ball: (r, o) => bench.add(new T.IcosahedronGeometry(r, o.fine ?? 1), o),
		cut(corners, d, o) {
			const e = o.bevel ?? 0;
			const solid = new T.ExtrudeGeometry(shapeOf(corners, 1), {
				depth: d - e * 2,
				bevelEnabled: e > 0,
				bevelSize: e,
				bevelThickness: e,
				bevelOffset: -e,
				bevelSegments: 1
			});
			return bench.add(solid.translate(0, 0, e - d / 2), o);
		},
		lay: (corners, h, o) =>
			bench.add(new T.ExtrudeGeometry(shapeOf(corners, -1), { depth: h, bevelEnabled: false }).rotateX(-PI / 2), o),
		bar(from, to, thick, o) {
			const way = new T.Vector3(...to).sub(new T.Vector3(...from));
			const long = way.length();
			const turn = new T.Euler().setFromQuaternion(
				new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize())
			);
			return bench.drum(thick / 2, thick / 2, long, {
				sides: 5,
				...o,
				at: from,
				turn: [turn.x, turn.y, turn.z]
			});
		},
		ring: (r, thick, o) => bench.add(new T.TorusGeometry(r, thick, 5, 10), o)
	};
	return bench;
}

/** A piece of a circle, `n` straight pieces long. */
function arc(x: number, y: number, r: number, from: number, to: number, n: number): Corner2[] {
	return Array.from({ length: n + 1 }, (_, i): Corner2 => {
		const a = from + ((to - from) * i) / n;
		return [x + Math.cos(a) * r, y + Math.sin(a) * r];
	});
}
/** A box with round corners, its foot in the middle of y = 0. */
function rounded(w: number, h: number, r: number, n: number): Corner2[] {
	const [x, y] = [w / 2 - r, h - r];
	return [
		...arc(x, r, r, -PI / 2, 0, n),
		...arc(x, y, r, 0, PI / 2, n),
		...arc(-x, y, r, PI / 2, PI, n),
		...arc(-x, r, r, PI, PI * 1.5, n)
	];
}
/** A strip `thick` deep that lies on a line of corners: a windscreen, a slope of a roof. */
function strip(line: readonly Corner2[], thick: number): Corner2[] {
	const over = line.map(([x, y], i): Corner2 => {
		const [ax, ay] = line[Math.max(0, i - 1)] ?? [x, y];
		const [bx, by] = line[Math.min(line.length - 1, i + 1)] ?? [x, y];
		const long = Math.hypot(bx - ax, by - ay);
		return [x - ((by - ay) / long) * thick, y + ((bx - ax) / long) * thick];
	});
	return [...line, ...over.reverse()];
}

/* ---------- what grows and stands round a thing ---------- */

/** What a thing is built with: where, in which colours, its own scatter, and the land it stands on. */
interface Job {
	p: Bench;
	c: Colours;
	s: Stuff;
	die: () => number;
	/** The land goes to here, on this side of z. */
	land: Ground | null;
}

function tree({ p, c, die }: Job, at: Vec3, h: number, tint: number): void {
	const q = p.sub(at).sub([0, 0, 0], die() * 6, h / 3);
	const foot = c.deep.clone().lerp(c.tone, tint);
	const head = c.tone.clone().lerp(c.lit, 0.5 + tint * 0.5);
	q.drum(0.17, 0.09, 1.6, { col: c.line, sides: 5 });
	const clouds: [number, number, number, number][] = [
		[0, 2.12, 0, 0.86],
		[0.6, 1.72, 0.14, 0.56],
		[-0.56, 1.66, 0.02, 0.6]
	];
	for (const [x, y, z, r] of clouds)
		q.ball(r, {
			at: [x, y, z],
			turn: [die() * 3, die() * 3, 0],
			scale: [1, 0.9, 1],
			col: foot,
			top: head,
			rough: 0.04
		});
}
/** Bushes, each [x, z, how large]. */
function bushes({ p, c, die }: Job, ...all: readonly Vec3[]): void {
	for (const [x, z, r] of all)
		p.ball(r, {
			at: [x, r * 0.42, z],
			turn: [0, die() * 6, 0],
			scale: [1.2, 0.82, 1],
			fine: r > 0.27 ? 1 : 0,
			col: c.tone,
			top: c.lit,
			rough: 0.05
		});
}
function streetLamp({ p, c }: Job, x: number, z: number, h: number, turn: number): void {
	const iron = { col: c.line };
	p.sub([x, 0, z], turn)
		.drum(0.13, 0.09, 0.22, { ...iron, sides: 6 })
		.drum(0.05, 0.04, h, { ...iron, sides: 5 })
		.bar([0, h - 0.04, 0], [0.5, h + 0.12, 0], 0.07, iron)
		.drum(0.21, 0.07, 0.17, { ...iron, at: [0.5, h, 0], sides: 7 })
		.ball(0.12, { at: [0.5, h - 0.02, 0], fine: 0, col: c.gold, glow: true });
}
/** A road from edge to edge, with a pale kerb and a broken line. */
function road({ p, c, land }: Job): void {
	/** How far the land goes to one side at z, `gap` short of its edge. */
	const reach = (z: number, side: 1 | -1, gap: number): number => {
		let x = R * 1.2;
		while (x > 0 && land && !land.inside(x * side, z, gap)) x -= 0.03;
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
		if (land?.inside(x, 1.26, 0.5)) p.box(0.4, 0.012, 0.07, { at: [x, 0.045, 1.26], col: c.white });
}
/** A cloud in the sky that a door opens on, or that a screen shows. */
function cloud({ p, c }: Job, at: Vec3, size: number): void {
	const q = p.sub(at, 0, size);
	const puffs: [number, number, number][] = [
		[0, 0, 0.42],
		[0.46, -0.06, 0.31],
		[-0.45, -0.08, 0.3]
	];
	for (const [x, y, r] of puffs)
		q.ball(r, {
			at: [x, y, 0],
			scale: [1.1, 0.86, 0.5],
			col: c.sky.clone().lerp(c.white, 0.72),
			top: c.white,
			always: true
		});
}

/* ---------- the things ---------- */

const BOTH = [-1, 1] as const;

/** What the two cars share: a body with its arches cut out, wheels, lights, bumpers, handles. */
interface Chassis {
	c: Bench;
	/** Half of its width. */
	half: number;
	axles: readonly [number, number];
}
/** The line of a body from its tail to its nose, over both wheels. */
const overWheels = (axles: readonly [number, number], tail: string, nose: string): Corner2[] => [
	...outline(tail),
	...axles.flatMap((x) => arc(x, 0.46, 0.6, PI, 0, 7)),
	...outline(nose)
];
function wheels({ c: colours }: Job, { c, half, axles }: Chassis): void {
	const r = 0.5;
	for (const x of axles) {
		/* The ring of the arch goes right through the body. */
		c.cut([...arc(x, 0.46, 0.675, 0.12, PI - 0.12, 8), ...arc(x, 0.46, 0.58, PI - 0.12, 0.12, 8)], half * 2 + 0.06, {
			col: colours.line
		});
		for (const side of BOTH)
			c.sub([x, r, side * (half - 0.13)])
				.disc(r, 0.32, { col: colours.tyre, sides: 16 })
				.disc(r * 0.62, 0.05, { at: [0, 0, side * 0.165], col: colours.white, sides: 12 })
				.disc(r * 0.24, 0.05, { at: [0, 0, side * 0.2], col: colours.body, sides: 8 });
	}
}
function headlight({ c: colours, s: { T } }: Job, { c }: Chassis, at: Vec3): void {
	c.add(new T.CylinderGeometry(0.17, 0.2, 0.12, 10).rotateZ(-PI / 2), {
		at,
		col: colours.gold.clone().lerp(colours.white, 0.45),
		glow: true
	});
}

/** A small round car: a roof that is one long curve, a short nose, big eyes. */
function car(job: Job): void {
	const { p, c: colours } = job;
	road(job);
	const half = 1.01;
	const chassis: Chassis = { c: p.sub([-0.02, 0.04, 0.02]), half, axles: [-1.36, 1.42] };
	const { c, axles } = chassis;
	const { body, cabin, white, line, deep } = colours;
	const lean = (v: THREE.Vector3): void => {
		v.z *= 1 - 0.22 * Math.max(0, v.y - 1.2);
	};
	const nose = '2.22 0.42, 2.34 0.62, 2.32 0.98, 2.14 1.2, 1.78 1.33, 1.02 1.44, -2.02 1.44, -2.24 1.2, -2.3 0.74';
	c.cut(overWheels(axles, '-2.12 0.42', nose), half * 2, { bevel: 0.09, col: body, warp: lean });
	const roof = '-2.06 1.36, -1.96 1.72, -1.68 2.08, -1.18 2.32, -0.5 2.4, 0.02 2.33, 0.44 2.14, 1.2 1.36';
	c.cut(outline(roof), half * 1.92, { bevel: 0.08, col: body, top: body.clone().lerp(white, 0.14), warp: lean });
	/* The windows go right through, so both sides match. */
	const glass = { col: cabin, glow: true, warp: lean };
	for (const side of [
		'-1.8 1.48, -1.74 1.7, -1.5 1.98, -1.1 2.17, -0.62 2.22, -0.62 1.48',
		'-0.46 1.48, -0.46 2.22, -0.06 2.17, 0.3 1.99, 0.8 1.48'
	])
		c.cut(outline(side), half * 1.92 + 0.035, glass);
	c.cut(strip(outline('0.43 2.17, 1.13 1.46'), 0.03), half * 1.56, glass);
	c.cut(strip(outline('-2.02 1.56, -1.8 1.92, -1.62 2.08'), 0.03), half * 1.44, glass);
	/* A pale waist and sills, the doors' lines, a handle. */
	c.cut(outline('-2.24 1.04, 2.3 1, 2.3 1.07, -2.24 1.11'), half * 2 + 0.03, { col: white });
	c.box(1.5, 0.12, half * 2 + 0.02, { at: [0.03, 0.42, 0], col: line });
	c.box(0.03, 0.9, half * 2 + 0.012, { at: [-0.54, 0.54, 0], col: deep });
	c.box(0.03, 0.78, half * 2 + 0.012, { at: [0.82, 0.62, 0], turn: [0, 0, 0.05], col: deep });
	c.box(0.24, 0.05, half * 2 + 0.07, { at: [-0.3, 1.2, 0], col: white });
	wheels(job, chassis);
	for (const side of BOTH) {
		headlight(job, chassis, [2.27, 0.92, side * 0.66]);
		c.box(0.06, 0.24, 0.2, { at: [-2.28, 0.84, side * 0.74], col: colours.coral, glow: true });
		c.box(0.16, 0.13, 0.17, { at: [0.72, 1.5, side * (half + 0.05)], col: body });
	}
	c.box(0.16, 0.16, half * 1.88, { at: [2.33, 0.44, 0], col: white });
	c.box(0.16, 0.16, half * 1.88, { at: [-2.28, 0.44, 0], col: white });
	c.box(0.05, 0.16, 0.6, { at: [2.36, 0.72, 0], col: line });

	streetLamp(job, -2.12, -1.62, 3.05, -0.35);
	tree(job, [1.75, 0, -1.72], 2.5, 0.4);
	bushes(job, [0.75, -2.15, 0.34], [-0.4, 2.3, 0.22], [0.05, 2.38, 0.17]);
}

/** The second one: tall, square, two colours, packed for somewhere. */
function van(job: Job): void {
	const { p, c: colours } = job;
	road(job);
	const half = 1.03;
	const chassis: Chassis = { c: p.sub([-0.05, 0.04, 0.02]), half, axles: [-1.42, 1.5] };
	const { c, axles } = chassis;
	const { body, cabin, white, line, deep, wall } = colours;
	const lean = (v: THREE.Vector3): void => {
		v.z *= 1 - 0.1 * Math.max(0, v.y - 1.3);
	};
	const nose = '2.36 0.44, 2.44 0.66, 2.42 1.2, 2.3 1.38, -2.38 1.42, -2.42 0.7';
	c.cut(overWheels(axles, '-2.34 0.44', nose), half * 2, { bevel: 0.07, col: body });
	const roof = '-2.36 1.38, -2.3 2.42, -2.16 2.54, 0.72 2.54, 0.96 2.44, 1.5 1.52, 2.24 1.42, 2.34 1.34';
	c.cut(outline(roof), half * 1.94, { bevel: 0.07, col: wall, warp: lean });
	const glass = { col: cabin, glow: true, warp: lean };
	for (const side of [
		'-2.12 1.6, -2.1 2.3, -1.28 2.3, -1.28 1.6',
		'-1.12 1.6, -1.12 2.3, -0.24 2.3, -0.24 1.6',
		'-0.08 1.6, -0.08 2.3, 0.78 2.3, 1.16 1.6'
	])
		c.cut(outline(side), half * 1.94 + 0.035, glass);
	c.cut(strip(outline('0.98 2.36, 1.4 1.64'), 0.03), half * 1.64, glass);
	c.box(4.72, 0.07, half * 2 + 0.035, { at: [0, 1.36, 0], col: line });
	c.box(1.62, 0.13, half * 2 + 0.02, { at: [0.04, 0.42, 0], col: line });
	for (const x of [-1.2, -0.16, 1.08]) c.box(0.03, 0.86, half * 2 + 0.012, { at: [x, 0.54, 0], col: deep });
	for (const x of [-0.96, 0.08]) c.box(0.24, 0.05, half * 2 + 0.07, { at: [x, 1.18, 0], col: white });
	wheels(job, chassis);
	for (const side of BOTH) {
		headlight(job, chassis, [2.43, 1, side * 0.7]);
		c.box(0.06, 0.36, 0.16, { at: [-2.42, 0.86, side * 0.86], col: colours.coral, glow: true });
		c.box(0.16, 0.2, 0.17, { at: [1.24, 1.62, side * (half + 0.05)], col: body });
	}
	c.box(0.16, 0.18, half * 1.92, { at: [2.44, 0.46, 0], col: white });
	c.box(0.16, 0.18, half * 1.92, { at: [-2.42, 0.46, 0], col: white });
	c.box(0.05, 0.22, 0.86, { at: [2.44, 0.89, 0], col: line });

	/* On the roof: a rack, two cases, a rolled rug. */
	for (const z of [-0.78, 0.78]) c.bar([-2.1, 2.66, z], [0.5, 2.66, z], 0.07, { col: line });
	for (const x of [-1.9, -0.7, 0.3]) c.box(0.06, 0.12, 1.62, { at: [x, 2.53, 0], col: line });
	c.cut(rounded(1.5, 0.62, 0.12, 2), 1.3, { at: [-1.2, 2.67, 0], bevel: 0.05, col: deep });
	for (const x of [-1.6, -0.8]) c.box(0.1, 0.64, 1.34, { at: [x, 2.67, 0], col: wall });
	c.cut(rounded(0.86, 0.4, 0.1, 2), 1.1, { at: [0.08, 2.67, 0], bevel: 0.05, col: body });
	c.bar([-1.95, 3.45, -0.05], [-0.5, 3.45, -0.05], 0.34, { col: colours.lit, sides: 8 });

	/* A post that points the way. */
	p.sub([2.25, 0, -1.5], -0.3)
		.drum(0.06, 0.05, 2.3, { col: line, sides: 5 })
		.cut(outline('-0.55 0, 0.4 0, 0.66 0.2, 0.4 0.4, -0.55 0.4'), 0.1, { at: [0.05, 1.72, 0.06], col: white })
		.box(0.62, 0.07, 0.03, { at: [-0.02, 1.89, 0.12], col: colours.tone });
	tree(job, [-1.9, 0, -1.72], 2.7, 0.2);
	bushes(job, [-0.95, -2.2, 0.36], [0.5, 2.36, 0.22], [0.9, 2.3, 0.16]);
}

/** A front door with no house: it opens on another morning. */
function door(job: Job): void {
	const { p, c, die } = job;
	const [w, h, post, foot] = [1.8, 2.72, 0.27, 0.28];
	const head = foot + h;
	const d = p.sub([-0.05, 0, -0.72]);
	d.box(3.5, 0.15, 2.7, { at: [0, 0, 0.82], col: c.wash }).box(2.9, 0.13, 2.05, { at: [0, 0.15, 0.66], col: c.white });
	/* Posts with their feet and heads, a lintel, a low gable with a lamp in it. */
	for (const side of BOTH) {
		const x = (side * (w + post)) / 2;
		d.box(post, h, 0.44, { at: [x, foot, 0], col: c.wall });
		d.box(post + 0.12, 0.26, 0.56, { at: [x, foot, 0], col: c.white });
		d.box(post + 0.12, 0.14, 0.56, { at: [x, head - 0.14, 0], col: c.white });
	}
	d.box(w + post * 2 + 0.24, 0.28, 0.54, { at: [0, head, 0], col: c.wall });
	d.box(w + post * 2 + 0.5, 0.11, 0.74, { at: [0, head + 0.28, 0], col: c.tone });
	d.cut(outline('-1.32 0, 1.32 0, 0 0.6'), 0.5, { at: [0, head + 0.39, 0], col: c.wall });
	for (const slope of ['0 0.62, 1.46 -0.05', '-1.46 -0.05, 0 0.62'])
		d.cut(strip(outline(slope), 0.15), 0.74, { at: [0, head + 0.39, 0], col: c.tone });
	d.disc(0.16, 0.56, { at: [0, head + 0.61, 0], col: c.gold, sides: 10, glow: true });

	/* The way through: a sky, a sun coming up, two hills, a cloud that has started to come out. */
	const far = { always: true };
	d.box(w, h, 0.05, { ...far, at: [0, foot, -0.08], col: c.dawn, top: c.sky });
	d.disc(0.34, 0.07, { ...far, at: [-0.3, foot + 0.98, -0.08], col: c.sun });
	const hills = '-0.9 0, 0.9 0, 0.9 0.98, 0.42 0.72, -0.12 1.02, -0.5 0.7, -0.9 0.86';
	d.cut(outline(hills), 0.08, { ...far, at: [0, foot, -0.08], col: c.lit });
	const near = '-0.9 0, 0.9 0, 0.9 0.46, 0.3 0.6, -0.3 0.4, -0.9 0.56';
	d.cut(outline(near), 0.11, { ...far, at: [0, foot, -0.08], col: c.tone });
	cloud({ ...job, p: d }, [-0.46, foot + 2.02, 0.06], 0.74);

	/* The leaf, hung on the right and open to the sun: four panels, a slot, a knob, small panes at the top. */
	const leaf = d.sub([w / 2, foot, 0.14], 1.2).sub([-w / 2, 0, 0]);
	leaf.cut(rounded(w, h, 0.02, 1), 0.14, { bevel: 0.02, col: c.tone });
	for (const side of BOTH) {
		const e = leaf.sub([0, 0, side * 0.075], side < 0 ? PI : 0);
		for (const x of [-0.4, 0.4]) {
			e.box(0.6, 0.86, 0.05, { at: [x, 0.22, 0], col: c.lit }).box(0.47, 0.73, 0.07, {
				at: [x, 0.285, 0],
				col: c.tone
			});
			e.box(0.6, 0.82, 0.05, { at: [x, 1.32, 0], col: c.lit }).box(0.47, 0.69, 0.07, {
				at: [x, 1.385, 0],
				col: c.tone
			});
			e.box(0.6, 0.29, 0.05, { at: [x, 2.27, 0], col: c.glass, glow: true });
		}
		e.box(0.42, 0.1, 0.07, { at: [0, 1.15, 0], col: c.gold }).ball(0.1, { at: [-0.74 * side, 1.2, 0.1], col: c.gold });
	}

	/* The mat, two clipped trees in pots, a path. */
	d.box(1.2, 0.05, 0.62, { at: [-0.32, 0.28, 0.86], turn: [0, 0.05, 0], col: c.line });
	for (const z of [0.76, 0.97]) d.box(1, 0.065, 0.09, { at: [-0.32, 0.28, z], turn: [0, 0.05, 0], col: c.lit });
	const pots: Vec3[] = [
		[-2.2, 0.3, 1],
		[2.25, 0.1, 0.94]
	];
	for (const [x, z, size] of pots) {
		const pot = p.sub([x, 0, z], die() * 3, size);
		pot.drum(0.27, 0.38, 0.5, { col: c.wall }).drum(0.42, 0.42, 0.1, { at: [0, 0.48, 0], col: c.white });
		pot.drum(0.055, 0.045, 1.4, { at: [0, 0.5, 0], col: c.line, sides: 5 });
		pot.ball(0.5, { at: [0, 1.12, 0], col: c.deep, top: c.tone.clone().lerp(c.lit, 0.55), rough: 0.05 });
		pot.ball(0.33, { at: [0, 1.84, 0], col: c.deep, top: c.tone.clone().lerp(c.lit, 0.8), rough: 0.05 });
	}
	p.lay(outline('-0.78 1.46, 0.5 1.46, 0.75 2.05, 0.55 2.68, -0.6 2.7, -0.6 2.05'), 0.05, { col: c.wash });
	bushes(job, [-1.75, 1.45, 0.26], [1.8, 1.3, 0.28], [1.42, 1.82, 0.17], [0.9, -2.1, 0.34]);
}

/** A signed letter as big as a house, half out of its envelope, and the pen that signed it. */
function letter(job: Job): void {
	const { p, c } = job;
	const [w, h] = [1.85, 2.2];
	const e = p.sub([-0.22, 0.02, -0.25], [-0.09, 0, 0]);
	e.cut(
		[
			[-w, 0],
			[w, 0],
			[w, h],
			[0, h + 1.35],
			[-w, h]
		],
		0.1,
		{ at: [0, 0, -0.3], col: c.deep }
	);

	/* The sheet, one corner turned down: a head, three lines, a name with a flourish. */
	const sheet = e.sub([0, 0.75, 0]);
	sheet.cut(outline('-1.5 0, 1.5 0, 1.5 2.72, 1.06 3.16, -1.5 3.16'), 0.1, { col: c.white });
	sheet.cut(outline('1.06 2.72, 1.5 2.72, 1.06 3.16'), 0.13, { col: c.shade });
	sheet.box(1.05, 0.16, 0.13, { at: [-0.74, 2.72, 0], col: c.tone });
	const words = c.lit.clone().lerp(c.pale, 0.3);
	for (const [y, long] of outline('2.42 2.4, 2.2 2.25, 1.98 1.5'))
		sheet.box(long, 0.065, 0.13, { at: [-1.27 + long / 2, y, 0], col: words });
	const name = outline('-0.1 1.5, 0.1 1.82, 0.2 1.52, 0.42 1.74, 0.52 1.55, 0.76 1.68, 1.2 1.58');
	name.slice(1).forEach(([x, y], i) => {
		const [fx, fy] = name[i] ?? [x, y];
		sheet.bar([fx, fy, 0.06], [x, y, 0.06], 0.055, { col: c.tone, sides: 4 });
	});

	/* The pocket: three flaps folded over each other, and the wax that holds them. */
	e.cut(
		[
			[-w, 0],
			[w, 0],
			[w, h],
			[0, h * 0.44],
			[-w, h]
		],
		0.12,
		{ at: [0, 0, 0.26], col: c.tone }
	);
	for (const side of BOTH) {
		const flap: Corner2[] = [
			[side * w, 0],
			[side * w, h],
			[side * 0.05, h * 0.46]
		];
		e.cut(flap, 0.1, { at: [0, 0, 0.36], col: c.tone });
		e.bar([side * w, 0.03, 0.5], [side * 0.16, h * 0.56, 0.5], 0.055, { col: c.deep });
		e.bar([side * w, h, 0.4], [side * 0.2, h * 0.52, 0.42], 0.05, { col: c.deep });
		e.box(0.16, 0.62, 0.05, { at: [side * 0.12, h * 0.56 - 0.72, 0.52], turn: [0, 0, side * 0.26], col: c.coral });
	}
	const front: Corner2[] = [
		[-w, 0],
		[w, 0],
		[0.16, h * 0.56],
		[-0.16, h * 0.56]
	];
	e.cut(front, 0.1, { at: [0, 0, 0.44], col: c.tone.clone().lerp(c.lit, 0.55) });
	const seal = e.sub([0, h * 0.54, 0]);
	seal.disc(0.41, 0.15, { at: [0, 0, 0.56], col: c.coral, sides: 11, rough: 0.08 });
	seal.disc(0.29, 0.06, { at: [0, 0, 0.65], col: c.coral.clone().lerp(c.white, 0.2), sides: 11 });
	seal.disc(0.1, 0.05, { at: [0, 0.05, 0.69], col: c.coral, sides: 8 });
	seal.cut(outline('-0.05 0, 0.05 0, 0.09 -0.16, -0.09 -0.16'), 0.05, { at: [0, 0.02, 0.69], col: c.coral });

	/* The pen, planted like a mast. */
	p.sub([2.32, 0, 0.15], [0.08, 0, -0.16])
		.drum(0.02, 0.17, 0.62, { at: [0, -0.05, 0], col: c.gold, sides: 6 })
		.drum(0.19, 0.19, 0.14, { at: [0, 0.56, 0], col: c.white, sides: 9 })
		.drum(0.19, 0.23, 1.35, { at: [0, 0.7, 0], col: c.line, sides: 9 })
		.drum(0.25, 0.25, 0.1, { at: [0, 2.05, 0], col: c.gold, sides: 9 })
		.drum(0.25, 0.2, 1.3, { at: [0, 2.15, 0], col: c.tone, sides: 9 })
		.drum(0.2, 0.09, 0.14, { at: [0, 3.45, 0], col: c.gold, sides: 9 })
		.box(0.07, 1, 0.07, { at: [0, 2.4, 0.25], col: c.gold });
	bushes(job, [-2.35, 0.5, 0.34], [-2.05, 1.05, 0.22], [1.55, 1.75, 0.26], [0.6, -1.7, 0.4]);
	tree(job, [-1.95, 0, -1.55], 2.1, 0.4);
}

/** A phone that stands like a house; its screen is a window on another evening. */
function phone(job: Job): void {
	const { p, c } = job;
	const [w, h] = [2.25, 4.15];
	const slab = '-1.6 -0.95, 1.4 -0.95, 1.65 -0.6, 1.65 0.55, 1.4 0.85, -1.6 0.85, -1.85 0.55, -1.85 -0.6';
	p.lay(outline(slab), 0.17, { col: c.wash });
	const f = p.sub([-0.1, 0.16, -0.25], [-0.05, 0, 0]);
	f.cut(rounded(w, h, 0.36, 4), 0.44, { bevel: 0.05, col: c.tone });
	f.cut(rounded(w - 0.14, h - 0.14, 0.3, 4), 0.06, { at: [0, 0.07, 0.215], col: c.ink });

	const [wide, tall] = [w - 0.34, h - 0.34];
	const far = { always: true };
	const screen = f.sub([0, 0.17, 0.25]);
	screen.cut(rounded(wide, tall, 0.22, 3), 0.03, { ...far, col: c.dawn, top: c.sky });
	screen.disc(0.37, 0.04, { ...far, at: [0.28, 1.72, 0.02], col: c.sun, sides: 16 });
	const x = wide / 2;
	const hills: Corner2[] = [[-x, 0.3], [x, 0.3], [x, 1.55], ...outline('0.5 1.28, 0.05 1.52, -0.45 1.84'), [-x, 1.5]];
	screen.cut(hills, 0.04, { ...far, at: [0, 0, 0.04], col: c.lit });
	const meadow: Corner2[] = [
		[-x, 0.2],
		[0.2 - x, 0],
		[x - 0.2, 0],
		[x, 0.2],
		[x, 1.12],
		...outline('0.52 1.2, -0.05 0.86, -0.55 0.78'),
		[-x, 0.94]
	];
	screen.cut(meadow, 0.05, { ...far, at: [0, 0, 0.06], col: c.tone });
	screen.box(0.3, 0.26, 0.07, { ...far, at: [0.5, 1.12, 0.08], col: c.white });
	screen.cut(outline('-0.22 0, 0.22 0, 0 0.2'), 0.09, { ...far, at: [0.5, 1.38, 0.08], col: c.line });
	cloud({ ...job, p: screen }, [-0.32, 2.72, 0.06], 0.66);
	screen.cut(rounded(0.66, 0.17, 0.08, 3), 0.05, { at: [0, tall - 0.3, 0.03], col: c.ink });
	screen.cut(rounded(0.72, 0.065, 0.03, 1), 0.04, { ...far, at: [0, 0.12, 0.1], col: c.white });

	/* Keys on its sides, the lenses behind. */
	f.box(0.07, 0.62, 0.15, { at: [w / 2 + 0.02, 2.6, 0], col: c.deep });
	for (const y of [3, 2.5]) f.box(0.07, 0.36, 0.15, { at: [-w / 2 - 0.02, y, 0], col: c.deep });
	const lenses = f.sub([0.52, 2.95, -0.24], PI);
	lenses.cut(rounded(0.86, 0.86, 0.2, 3), 0.1, { col: c.deep });
	for (const [lx, ly] of outline('-0.2 0.62, 0.2 0.24'))
		lenses
			.disc(0.17, 0.1, { at: [lx, ly, 0.07], col: c.ink, sides: 10 })
			.disc(0.08, 0.02, { at: [lx, ly, 0.13], col: c.sky, sides: 8 });
	lenses.disc(0.07, 0.04, { at: [0.2, 0.62, 0.06], col: c.gold, sides: 7 });

	tree(job, [2, 0, -0.75], 2.35, 0.45);
	bushes(job, [-2.3, 0.05, 0.36], [-2.02, 0.75, 0.22], [1.98, 0.95, 0.26], [1.55, 1.5, 0.17]);
	p.lay(outline('-0.62 0.8, 0.42 0.8, 0.62 1.6, 0.5 2.6, -0.55 2.62, -0.75 1.6'), 0.05, { col: c.wash });
}

/** Anything else: two parcels, corded, the upper one with a bow. */
function parcel(job: Job): void {
	const { p, c } = job;
	const under = p.sub([-0.25, 0, -0.2], 0.12);
	under.cut(rounded(3, 2.2, 0.05, 1), 2.4, { bevel: 0.04, col: c.wash.clone().lerp(c.lit, 0.35) });
	under.box(0.44, 2.23, 2.44, { at: [0, -0.01, 0], col: c.tone });
	under.box(3.04, 2.22, 0.3, { at: [0, -0.005, 0], col: c.tone });
	under.box(1, 0.62, 0.04, { at: [0.86, 0.32, 1.21], col: c.white });
	under.box(0.66, 0.07, 0.05, { at: [0.8, 0.7, 1.22], col: c.deep });
	under.box(0.5, 0.07, 0.05, { at: [0.72, 0.5, 1.22], col: c.lit });

	const over = p.sub([-0.55, 2.22, -0.3], -0.3);
	over.cut(rounded(1.8, 1.05, 0.04, 1), 1.5, { bevel: 0.03, col: c.tone });
	over.box(0.22, 1.08, 1.53, { at: [0, -0.01, 0], col: c.white }).box(1.83, 1.07, 0.22, { col: c.white });
	for (const side of BOTH)
		over.ring(0.24, 0.075, {
			at: [side * 0.24, 1.24, 0],
			turn: [0, 0.4, side * 0.5],
			scale: [1.15, 0.8, 1],
			col: c.white
		});
	over.ball(0.11, { at: [0, 1.16, 0], fine: 0, col: c.white });
	tree(job, [1.95, 0, -1.2], 2.4, 0.4);
	bushes(job, [-2.3, 0.6, 0.34], [1.9, 1, 0.28], [1.5, 1.55, 0.18]);
}

/** The credit card: a sail on a raft, tied to its post. No name on it, and no number. */
function raft(job: Job): void {
	const { p, c, s, die } = job;
	const { T, night } = s;
	const wood = night ? new T.Color('#A98F78') : s.paint('sand').lerp(s.paint('c4'), 0.36);
	const wet = wood.clone().lerp(c.ink, night ? 0.25 : 0.35);
	const log = (r: number, long: number) => new T.CylinderGeometry(r, r, long, 8).rotateZ(PI / 2);
	for (let i = 0; i < 6; i++) {
		const long = 2.55 + (die() - 0.5) * 0.4;
		const z = -1.3 + i * 0.52;
		const top = wood.clone().lerp(c.white, i % 2 ? 0.08 : 0.22);
		p.add(log(0.27, long * 2), { at: [(die() - 0.5) * 0.12, -0.27, z], col: wet, top });
		for (const side of BOTH) p.add(log(0.19, 0.03), { at: [side * (long + 0.03), -0.27, z], col: c.wall });
	}
	for (const x of [-1.75, 1.75]) {
		p.box(0.3, 0.13, 3.3, { at: [x, -0.02, 0], col: wood });
		for (const z of [-1.04, -0.52, 0, 0.52, 1.04]) p.box(0.36, 0.05, 0.12, { at: [x, 0.1, z], col: c.white });
	}

	const [w, h] = [4.3, 2.71];
	const card = p.sub([0.14, 0.2, -0.1], [-0.12, 0, 0.055]);
	card.cut(rounded(w, h, 0.24, 4), 0.13, { bevel: 0.02, col: c.tone });
	const l = w / 2 - 0.02;
	const hills = outline('-1.5 1.42, -0.7 1.3, 0.2 0.98, 1.1 1.12');
	for (const side of BOTH) {
		const f = card.sub([0, 0, side * 0.07], side < 0 ? PI : 0);
		f.cut([[-l, 1.16], ...hills, [l, 1.5], [l, 0.4], [-l, 0.4]], 0.02, { col: c.tone.clone().lerp(c.wave, 0.34) });
		const sea: Corner2[] = [
			...arc(0.22 - l, 0.24, 0.22, PI, PI * 1.5, 4),
			...arc(l - 0.22, 0.24, 0.22, -PI / 2, 0, 4),
			[l, 0.86],
			...outline('1.3 0.62, 0.4 0.5, -0.5 0.74, -1.3 0.86'),
			[-l, 0.68]
		];
		f.cut(sea, 0.03, { at: [0, 0, 0.012], col: c.coral });
		if (side < 0) {
			f.box(w - 0.04, 0.46, 0.03, { at: [0, 1.86, 0], col: c.ink });
			continue;
		}
		/* A chip, and the sign that it only needs to be near. */
		const chip = f.sub([-1.38, 1.62, 0.02]);
		chip.cut(rounded(0.66, 0.5, 0.09, 2), 0.05, { col: c.gold });
		for (const y of [0.16, 0.32]) chip.box(0.66, 0.025, 0.06, { at: [0, y, 0], col: c.line });
		chip.box(0.025, 0.5, 0.06, { col: c.line });
		for (const r of [0.16, 0.3, 0.44])
			f.cut([...arc(-0.86, 1.87, r, -0.8, 0.8, 5), ...arc(-0.86, 1.87, r - 0.055, 0.8, -0.8, 5)], 0.03, {
				col: c.white
			});
	}

	/* Two feet that hold it up, the post with its lantern, and its rope. */
	for (const x of [-1.35, 1.55]) {
		p.box(0.3, 0.34, 0.6, { at: [x, 0.05, 0], col: wood });
		p.bar([x, 0.1, -0.95], [x, 1.5, -0.4], 0.1, { col: wet });
	}
	const post = p.sub([-2.28, -0.55, 0.72], [0.03, 0, 0.05]);
	post.drum(0.2, 0.18, 2.3, { col: wet, top: wood });
	post.drum(0.15, 0.15, 0.26, { at: [0, 2.3, 0], col: c.gold.clone().lerp(c.white, 0.3), glow: true });
	post.drum(0.27, 0.06, 0.2, { at: [0, 2.56, 0], col: c.coral });
	for (const y of [1.62, 1.74, 1.86]) post.ring(0.2, 0.055, { at: [0, y, 0], turn: [PI / 2, 0, 0], col: c.white });
	const rope: Vec3[] = [
		[-2.2, 1.18, 0.86],
		[-1.9, 0.62, 1.05],
		[-1.55, 0.3, 1],
		[-1.2, 0.16, 0.8]
	];
	rope.slice(1).forEach((to, i) => {
		p.bar(rope[i] ?? to, to, 0.07, { col: c.white });
	});
}

/* ---------- the homes are Property's own ---------- */

interface Home {
	form: Form;
	at: Vec3;
	scale: Vec3;
	/** The scatter it is drawn with, which says how many floors it has and which side its balconies are on. */
	seed: string;
	garden: (job: Job) => void;
}
/** The path from its door to the front of the land. */
const path = ({ p, c }: Job, corners: string): void => {
	p.lay(outline(corners), 0.05, { col: c.wash });
};
const HOMES = {
	house: {
		form: 'house',
		at: [-0.1, 0, -0.35],
		scale: [0.77, 0.77, 0.77],
		seed: 'househouse0',
		garden(job) {
			const { p, c } = job;
			tree(job, [-2.12, 0, -0.95], 2.7, 0.25);
			tree(job, [2.05, 0, -1.05], 2.1, 0.5);
			path(job, '-0.02 0.78, 0.5 0.78, 0.62 1.2, 1.05 1.75, 0.95 2.5, 0.3 2.66, 0.32 1.9, 0.02 1.25');
			bushes(job, [-1.75, 1.18, 0.21], [-1.25, 1.36, 0.25], [-0.72, 1.24, 0.19], [1.35, 0.72, 0.22]);
			bushes(job, [-2.25, 0.55, 0.26]);
			const picket = outline('-0.055 0, 0.055 0, 0.055 0.42, 0 0.52, -0.055 0.42');
			for (let i = 0; i < 6; i++) p.cut(picket, 0.05, { at: [1.42 + i * 0.24, 0, 1.62 - i * 0.05], col: c.white });
			p.bar([1.4, 0.3, 1.6], [2.66, 0.3, 1.34], 0.045, { col: c.white });
			p.box(0.08, 0.5, 0.08, { at: [-0.12, 0, 2.05], col: c.line });
			p.box(0.24, 0.24, 0.36, { at: [-0.12, 0.5, 2.05], col: c.tone });
		}
	},
	flats: {
		form: 'flats',
		at: [-0.25, 0, -0.3],
		scale: [0.63, 0.63, 0.63],
		seed: 'flats 3',
		garden(job) {
			tree(job, [-2.05, 0, -0.35], 2.3, 0.25);
			bushes(job, [1.6, 0.3, 0.34], [-1.75, 1, 0.24]);
			path(job, '-0.62 0.6, 0.12 0.6, 0.3 1.6, 0.2 2.6, -0.5 2.65, -0.5 1.6');
		}
	},
	tower: {
		form: 'tower',
		at: [0.05, 0, -0.25],
		scale: [0.7, 0.348, 0.7],
		seed: 'towertower2',
		garden(job) {
			tree(job, [-1.95, 0, 0.1], 2, 0.3);
			tree(job, [1.95, 0, -0.55], 2.5, 0.45);
			bushes(job, [-1.45, 1.35, 0.26], [1.7, 1.15, 0.28]);
			path(job, '-0.4 0.7, 0.5 0.7, 0.55 2.62, -0.45 2.62');
		}
	},
	frame: {
		form: 'frame',
		at: [0.15, 0, -0.25],
		scale: [0.6, 0.52, 0.6],
		seed: 'frameframe0',
		garden(job) {
			bushes(job, [-2.2, 0.9, 0.24]);
			tree(job, [-2.05, 0, -0.75], 1.9, 0.3);
		}
	}
} satisfies Partial<Record<DebtWhat, Home>>;

/** The scatter of an island whose own came out with a second root as deep as the one its chain hangs from. */
const LAND: Partial<Record<DebtWhat, string>> = { van: 'van 3' };
const THINGS = { car, van, door, letter, phone, parcel, raft };
const isHome = (what: DebtWhat): what is keyof typeof HOMES => what in HOMES;

/** The rock under it: the islands' own, a little shallower, and leaned so that its root is right under the middle and a
 * chain hangs true while it turns. */
function groundOf(own: Stuff, seed: string): Ground {
	const land = isle(own, { tone: SLOT, r: R, seed, bare: true });
	const [x, y, z] = land.hooks[0] ?? [0, 0, 0];
	const deep = 0.05 * R - y;
	const lean = new own.T.Matrix4().set(1, x / deep, 0, 0, 0, DEEP / deep, 0, 0, 0, z / deep, 1, 0, 0, 0, 0, 1);
	land.node.traverse((one) => {
		if (one instanceof own.T.Mesh) (one as THREE.Mesh).geometry.applyMatrix4(lean);
	});
	return land;
}

/** A debt's thing on its island. The same look is the same thing, to the last leaf. */
export function debtThing(s: Stuff, { what, tone, nth = 0, pale = false }: DebtThingOptions): DebtThingModel {
	const { T } = s;
	const own = inShade(s, tone, nth, pale);
	const c = coloursOf(s, own, tone, pale);
	const [poured, lit] = [s.build(), s.build()];
	const node = new T.Group();
	node.name = what;
	const land = what === 'raft' ? null : groundOf(own, LAND[what] ?? `debt ${what}`);
	if (land) node.add(land.node);
	const job: Job = { p: benchOf(s, poured, lit, new T.Matrix4()), c, s, die: s.dice(`debt ${what}`), land };
	if (isHome(what)) {
		const { form, at, scale, seed, garden }: Home = HOMES[what];
		const place = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion(), new T.Vector3(...scale));
		const home = { p: siteOf(T, poured, place), c: coatOf(own, SLOT), s: own, die: s.dice(seed) };
		drawHome(home, form, false, form !== 'frame');
		garden(job);
	} else THINGS[what](job);
	node.add(poured.done(what));

	/* A morning seen through a door is as bright by day as by night, and nothing throws a shadow on it. */
	const far = lit.done('far');
	const [, bright] = s.skins;
	far.traverse((one) => {
		if (!(one instanceof T.Mesh) || !bright) return;
		const mesh = one as THREE.Mesh;
		mesh.material = bright;
		mesh.castShadow = mesh.receiveShadow = false;
	});
	if (far.children.length) node.add(far);
	node.updateMatrixWorld(true);
	return {
		node,
		top: new T.Box3().setFromObject(node).max.y,
		hook: land ? [0, 0.04 - DEEP, 0] : [0, -0.5, 0]
	};
}
