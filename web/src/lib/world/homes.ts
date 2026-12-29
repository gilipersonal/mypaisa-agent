/** The homes of Property (MA-497): each form is drawn once, in storeys, for one plot, and is laid where it stands by
 * `property` in `land.ts`. Cream walls everywhere; the kind's own colour is in the roofs, the frames and the trees. */
import type * as THREE from 'three';
import { PI, TAU, round, solidOf } from './shapes.ts';
import type { Corner, Triangle } from './shapes.ts';
import type { Builder, IsleTone, PartOptions, Stuff, Three, Vec3 } from './types.ts';

export type Point = readonly [number, number];
/** What a solid of a home is told: `clear`, `glow`, `at`, `turn` and the rest as the builder takes them. */
type SolidOptions = PartOptions & { col: THREE.Color };

/** A place to build in: every solid is laid with its own `at` and `turn` inside it, and `within` is a place inside it. */
export interface Site {
	within(at: Vec3, turn?: number, scale?: number): Site;
	add(geometry: THREE.BufferGeometry, o: SolidOptions): Site;
	box(w: number, h: number, d: number, o: SolidOptions): Site;
	/** One flat face on a wall, from its foot. */
	face(w: number, h: number, o: SolidOptions): Site;
	drum(foot: number, top: number, h: number, o: SolidOptions): Site;
	ball(r: number, o: SolidOptions): Site;
	/** An outline of [x, y] corners seen from the front, `d` deep from its back: gables, roofs seen end on. */
	cut(outline: readonly Point[], d: number, o: SolidOptions): Site;
	/** An outline of [x, z] corners lying down, `h` thick from its foot. */
	lay(outline: readonly Point[], h: number, o: SolidOptions): Site;
	/** A bar from one point to another, `thick` across. */
	bar(from: Vec3, to: Vec3, thick: number, o: SolidOptions): Site;
}

export function siteOf(T: Three, b: Builder, matrix: THREE.Matrix4): Site {
	const placed = (at: Vec3, turn: Vec3, scale: number | Vec3): THREE.Matrix4 => {
		const k: Vec3 = typeof scale === 'object' ? scale : [scale, scale, scale];
		return new T.Matrix4().compose(
			new T.Vector3(...at),
			new T.Quaternion().setFromEuler(new T.Euler(...turn)),
			new T.Vector3(...k)
		);
	};
	const site: Site = {
		within: (at, turn = 0, scale = 1) => siteOf(T, b, matrix.clone().multiply(placed(at, [0, turn, 0], scale))),
		add(geometry, { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, ...look }) {
			geometry.applyMatrix4(matrix.clone().multiply(placed(at, turn, scale)));
			b.add(geometry, look);
			return site;
		},
		box: (w, h, d, o) => site.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o),
		face: (w, h, o) => site.add(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), o),
		drum: (foot, top, h, o) => site.add(new T.CylinderGeometry(top, foot, h, o.sides ?? 8).translate(0, h / 2, 0), o),
		ball: (r, o) => site.add(new T.IcosahedronGeometry(r, o.fine ?? 1), o),
		cut(outline, d, o) {
			const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
			return site.add(new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }), o);
		},
		lay(outline, h, o) {
			const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)));
			return site.add(new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-PI / 2), o);
		},
		bar(from, to, thick, o) {
			const way = new T.Vector3(...to).sub(new T.Vector3(...from));
			const long = way.length();
			const turn = new T.Euler().setFromQuaternion(
				new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize())
			);
			return site.box(thick, long, thick, { ...o, at: from, turn: [turn.x, turn.y, turn.z] });
		}
	};
	return site;
}

/** The colours of a home, once for a whole island: cream walls everywhere, so that a kind is told by its roofs. */
export function coatOf(s: Stuff, tone: IsleTone) {
	const base = s.paint(tone);
	const dark = s.paint(tone, 'dark');
	const lit = s.paint(tone, 'lit');
	const wall = s.paint('cream');
	return {
		roof: base,
		tile: base.clone().lerp(dark, 0.3),
		line: dark,
		brick: lit.clone().lerp(base, 0.25),
		lit,
		pale: s.paint(tone, 'pale'),
		wash: s.paint(tone, 'wash'),
		wall,
		wall2: wall.clone().lerp(lit, 0.24),
		shade: wall.clone().lerp(lit, 0.42),
		glass: s.paint('glass'),
		/** A window with nobody in: by day the same as any other. */
		unlit: s.night ? new s.T.Color('#25345F') : s.paint('glass'),
		gold: s.paint('gold')
	};
}
export type Coat = ReturnType<typeof coatOf>;

/** What a form is drawn with: where, in which colours, and its own scatter. */
export interface Job {
	p: Site;
	c: Coat;
	s: Stuff;
	die: () => number;
}

interface PaneOptions {
	/** Panes side by side. */
	cols?: number;
	/** A bar across, as a part of its height. */
	bar?: number;
	sill?: boolean;
	/** Somebody is in. */
	on?: boolean;
	shutters?: boolean;
}

/** A window on the wall behind it: a frame, a pane, bars and a sill; [x, y] is the middle of its foot. */
function pane(p: Site, c: Coat, x: number, y: number, w: number, h: number, o: PaneOptions = {}): void {
	const { cols = 1, bar, sill = true, on = true, shutters = false } = o;
	p.box(w + 0.11, h + 0.11, 0.05, { at: [x, y - 0.055, 0.015], col: c.line });
	p.face(w, h, { at: [x, y, 0.05], col: on ? c.glass : c.unlit, glow: on });
	for (let i = 1; i < cols; i++) p.face(0.04, h, { at: [x - w / 2 + (w * i) / cols, y, 0.062], col: c.wall });
	if (bar) p.face(w, 0.04, { at: [x, y + h * bar, 0.062], col: c.wall });
	if (sill) p.box(w + 0.24, 0.07, 0.17, { at: [x, y - 0.12, 0.05], col: c.wash });
	if (shutters)
		for (const side of [-1, 1])
			p.box(w * 0.36, h + 0.06, 0.05, { at: [x + side * (w * 0.68 + 0.05), y - 0.03, 0.03], col: c.roof });
}

interface GableOptions {
	/** How far the slopes hang over the walls, and over the gables. */
	over?: number;
	end?: number;
	thick?: number;
	/** Courses of tiles; none also leaves out the ridge. */
	rows?: number;
	trim?: boolean;
}

/** A roof of two slopes over a `w` by `d` block, its ridge along z: gables of wall, slopes over them, tiles, a ridge. */
function gable(p: Site, c: Coat, w: number, h: number, d: number, o: GableOptions = {}): void {
	const { over = 0.2, end = 0.16, thick = 0.13, rows = 4, trim = true } = o;
	const steep = h / (w / 2);
	const out = w / 2 + over;
	const eave = -over * steep;
	const long = d + end * 2;
	const up = thick * Math.sqrt(1 + steep * steep);
	p.cut(
		[
			[-w / 2, 0],
			[w / 2, 0],
			[0, h]
		],
		d,
		{ at: [0, 0, -d / 2], col: c.wall }
	);
	p.cut(
		[
			[-out, eave],
			[0, h],
			[out, eave],
			[out, eave + up],
			[0, h + up],
			[-out, eave + up]
		],
		long,
		{ at: [0, 0, -long / 2], col: c.roof }
	);
	for (const side of trim ? [-1, 1] : [])
		p.cut(
			[
				[-out - 0.02, eave - 0.05],
				[0, h - 0.05],
				[out + 0.02, eave - 0.05],
				[out + 0.02, eave + up + 0.02],
				[0, h + up + 0.03],
				[-out - 0.02, eave + up + 0.02]
			],
			0.06,
			{ at: [0, 0, (side * long) / 2 - 0.03], col: c.line }
		);
	for (let i = 1; i < rows; i++)
		for (const side of [-1, 1]) {
			const f = i / rows;
			p.box(0.05, 0.035, long - 0.04, {
				at: [side * out * (1 - f), eave + (h - eave) * f + up - 0.012, 0],
				turn: [0, 0, -side * Math.atan(steep)],
				col: c.tile
			});
		}
	if (rows) p.box(0.16, 0.09, long + 0.04, { at: [0, h + up - 0.05, 0], col: c.line });
}

/** A garden tree: a trunk that forks and a crown of a few faceted clouds, paler towards the sun. */
export function tree(place: Site, c: Coat, h: number, die: () => number, tint: number): void {
	const p = place.within([0, 0, 0], die() * 6, h / 3);
	const foot = c.tile.clone().lerp(c.roof, tint);
	const head = tint < 0.5 ? c.roof.clone().lerp(c.lit, 0.45 + tint) : c.lit.clone().lerp(c.pale, tint * 0.4);
	p.drum(0.16, 0.09, 1.5, { col: c.line, sides: 6 });
	p.bar([0, 0.95, 0], [0.42, 1.6, 0.1], 0.09, { col: c.line });
	p.bar([0, 0.8, 0], [-0.4, 1.5, -0.06], 0.08, { col: c.line });
	const clouds: [number, number, number, number][] = [
		[0, 2.15, 0, 0.8],
		[0.62, 1.78, 0.12, 0.52],
		[-0.6, 1.72, 0.06, 0.56],
		[0.08, 1.7, -0.52, 0.5],
		[0.05, 1.68, 0.5, 0.46]
	];
	for (const [x, y, z, r] of clouds)
		p.ball(r * (0.94 + die() * 0.14), {
			at: [x, y, z],
			turn: [die() * 3, die() * 3, 0],
			scale: [1, 0.88, 1],
			col: foot,
			top: head,
			rough: 0.04
		});
}

function bush({ p, c, die }: Job, x: number, z: number, r: number): void {
	p.ball(r, {
		at: [x, r * 0.45, z],
		turn: [0, die() * 6, 0],
		scale: [1.15, 0.8, 1],
		fine: r > 0.24 ? 1 : 0,
		col: c.roof,
		top: c.lit,
		rough: 0.05
	});
}

/** A picket fence between two [x, z] points. */
function pickets({ p, c }: Job, from: Point, to: Point): void {
	const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
	const count = Math.max(2, Math.round(long / 0.27));
	const q = p.within([from[0], 0, from[1]], -Math.atan2(to[1] - from[1], to[0] - from[0]));
	const picket: Point[] = [
		[-0.055, 0],
		[0.055, 0],
		[0.055, 0.44],
		[0, 0.54],
		[-0.055, 0.44]
	];
	for (let i = 0; i <= count; i++) q.cut(picket, 0.04, { at: [(i / count) * long, 0.02, 0], col: c.wall });
	for (const y of [0.16, 0.34]) q.box(long, 0.05, 0.03, { at: [long / 2, y, -0.02], col: c.shade });
}

function palm({ p, c, s, die }: Job, h: number): void {
	const lean = (die() - 0.5) * 0.5;
	const trunk = [0, 1, 2, 3, 4].map((i): Vec3 => [lean * (i / 4) ** 2, (h * i) / 4, 0]);
	trunk.slice(1).forEach((to, i) => {
		p.bar(round(trunk, i), to, 0.13 - i * 0.018, { col: i % 2 ? c.line : c.tile });
	});
	for (let i = 0; i < 8; i++) {
		const turn = (i / 8) * TAU + die() * 0.3;
		const l = 0.95 + die() * 0.2;
		/* A leaf is a ridge with a slope either side, drawn from above and from below. */
		const foot: Corner = [0, 0, 0];
		const tip: Corner = [l, -0.12, 0];
		const [left, right]: [Corner, Corner] = [
			[l * 0.5, 0.2, 0.17],
			[l * 0.5, 0.2, -0.17]
		];
		const [ridge, belly]: [Corner, Corner] = [
			[l * 0.55, 0.3, 0],
			[l * 0.55, 0.22, 0]
		];
		const leaf: Triangle[] = [
			[foot, left, ridge],
			[foot, ridge, right],
			[ridge, left, tip],
			[ridge, tip, right],
			[foot, belly, left],
			[foot, right, belly],
			[belly, tip, left],
			[belly, right, tip]
		];
		p.within([lean, h, 0], turn).add(solidOf(s.T, leaf), { col: i % 2 ? c.roof : c.lit });
	}
}

/* ---------- the forms: each is drawn once, in storeys, for one plot, its front to +z, and says how high it is ---------- */

export const PLOT = [6.4, 4.7] as const;

/** The family house: a long wing and a front gable with a bay, a porch, a chimney and a window in the roof. */
function house({ p, c, s }: Job): number {
	const { T } = s;
	const H = 2.6;
	const wing = p.within([0.75, 0, -0.35]);
	wing.box(3.5, H, 2.4, { col: c.wall }).box(3.58, 0.2, 2.48, { col: c.shade });
	gable(wing.within([0, H, 0], PI / 2), c, 2.4, 1.5, 3.5, { rows: 5 });
	/* The front gable is a little higher and stands a step forward. */
	const front = p.within([-1.3, 0, 0.08]);
	front.box(2.15, H + 0.1, 3, { col: c.wall }).box(2.23, 0.2, 3.08, { col: c.shade });
	gable(front.within([0, H + 0.1, 0]), c, 2.15, 1.95, 3, { rows: 6, end: 0.24 });

	const f = front.within([0, 0, 1.5]);
	const disc = (r: number) => new T.CylinderGeometry(r, r, 0.08, 14).rotateX(PI / 2);
	f.add(disc(0.26), { at: [0, 3.42, 0.02], col: c.line });
	f.add(disc(0.19), { at: [0, 3.42, 0.05], col: c.glass, glow: true });
	f.box(0.03, 0.38, 0.03, { at: [0, 3.23, 0.09], col: c.wall });
	f.box(0.38, 0.03, 0.03, { at: [0, 3.405, 0.09], col: c.wall });
	pane(f, c, 0, 1.78, 1.05, 0.78, { cols: 3, bar: 0.62 });

	/* The bay: a low wall, glass on three sides and its own small roof. */
	const bay: Point[] = [
		[-0.82, 0],
		[-0.5, 0.46],
		[0.5, 0.46],
		[0.82, 0]
	];
	const wider = (x: number, z: number) => bay.map(([bx, bz]): Point => [bx * x, bz * z]);
	f.lay(bay, 0.4, { col: c.wall });
	f.lay(wider(0.965, 0.95), 0.76, { at: [0, 0.4, 0], col: c.glass, glow: true });
	f.lay(wider(1.06, 1.08), 0.07, { at: [0, 0.4, 0], col: c.wash });
	const posts: Point[] = [
		[-0.82, 0.02],
		[-0.5, 0.46],
		[0, 0.46],
		[0.5, 0.46],
		[0.82, 0.02],
		[-0.66, 0.23],
		[0.66, 0.23]
	];
	for (const [x, z] of posts) f.box(0.07, 0.7, 0.07, { at: [x * 0.985, 0.46, z * 0.985], col: c.line });
	const hood = new T.CylinderGeometry(0.5, 0.99, 0.3, 4, 1, false).rotateY(PI / 4).scale(1.27, 1, 0.8);
	f.add(hood, { at: [0, 1.31, 0.02], col: c.roof }).box(1.86, 0.06, 0.62, { at: [0, 1.13, 0.27], col: c.line });

	/* The front door: steps, two posts, a small gable and a lamp. */
	const door = wing.within([-0.42, 0, 1.2]);
	door.box(1.3, 0.1, 1.05, { at: [0, 0, 0.5], col: c.wash });
	door.box(1.1, 0.1, 0.8, { at: [0, 0.1, 0.38], col: c.wall });
	door.box(1.5, 0.05, 1.3, { at: [0, 0, 0.62], col: c.pale });
	door.box(0.72, 1.32, 0.06, { at: [0, 0.2, 0], col: c.wash });
	door.box(0.54, 1.12, 0.08, { at: [0, 0.2, 0.02], col: c.roof });
	door.box(0.4, 0.4, 0.05, { at: [0, 0.32, 0.05], col: c.tile });
	door.box(0.4, 0.32, 0.05, { at: [0, 0.86, 0.05], col: c.glass, glow: true });
	door.box(0.54, 0.1, 0.05, { at: [0, 1.36, 0.03], col: c.glass, glow: true });
	door.ball(0.035, { at: [0.2, 0.76, 0.1], fine: 0, col: c.gold });
	for (const x of [-0.5, 0.5]) door.box(0.09, 1.42, 0.09, { at: [x, 0.2, 0.68], col: c.wall });
	gable(door.within([0, 1.62, 0.36]), c, 1.12, 0.5, 0.78, { over: 0.13, end: 0.08, rows: 0, thick: 0.1 });
	door.box(0.11, 0.17, 0.1, { at: [0.45, 1.05, 0.04], col: c.gold, glow: true });

	/* The wing's windows, and one that looks out of the roof. */
	const wall = wing.within([0, 0, 1.2]);
	pane(wall, c, 1.05, 0.62, 0.95, 0.82, { cols: 2, bar: 0.62 });
	pane(wall, c, 1.05, 1.68, 0.72, 0.56, { cols: 2 });
	const dormer = p.within([1.55, H + 0.42, 0.3]);
	dormer.box(0.78, 0.62, 0.8, { col: c.wall });
	gable(dormer.within([0, 0.62, -0.06]), c, 0.78, 0.4, 0.92, { over: 0.1, end: 0.07, rows: 0, thick: 0.09 });
	pane(dormer.within([0, 0, 0.4]), c, 0, 0.13, 0.42, 0.4, { cols: 2, sill: false });

	const chimney = p.within([2.02, 0, -0.62]);
	chimney.box(0.46, 1.75, 0.5, { at: [0, 3.2, 0], col: c.brick });
	chimney.box(0.58, 0.12, 0.62, { at: [0, 4.75, 0], col: c.tile });
	chimney.box(0.5, 0.05, 0.54, { at: [0, 4.43, 0], col: c.tile });
	for (const [x, z] of [[-0.11, 0] as const, [0.11, 0.04] as const])
		chimney.drum(0.085, 0.07, 0.24, { at: [x, 4.87, z], col: c.line, sides: 7 });

	/* By night the bay and the door throw their light on the grass. */
	if (s.night) {
		const warm = c.pale.clone().lerp(c.gold, 0.42).lerp(c.unlit, 0.22);
		p.lay(
			[
				[-1.8, 2.06],
				[-0.8, 2.06],
				[-0.45, 2.7],
				[-2.15, 2.7]
			],
			0.012,
			{ at: [0, 0.03, 0], col: warm, glow: true }
		);
		p.lay(
			[
				[0.05, 1.98],
				[0.62, 1.98],
				[1.15, 2.6],
				[0.3, 2.6]
			],
			0.012,
			{ at: [0, 0.075, 0], col: warm, glow: true }
		);
	}

	/* The other three sides, for when the island turns. */
	const right = p.within([2.5, 0, -0.35], PI / 2);
	pane(right, c, -0.55, 0.62, 0.55, 0.7, { cols: 2, on: false });
	pane(right, c, 0.5, 0.62, 0.55, 0.7, { cols: 2 });
	pane(right, c, 0, 1.62, 0.6, 0.62, { cols: 2 });
	const left = p.within([-2.375, 0, 0.08], -PI / 2);
	pane(left, c, -0.8, 0.62, 0.6, 0.72, { cols: 2 });
	pane(left, c, 0.7, 0.62, 0.6, 0.72, { cols: 2, on: false });
	pane(left, c, -0.05, 1.62, 0.6, 0.62, { cols: 2 });
	const back = p.within([0.75, 0, -1.55], PI);
	for (const x of [0.9, -0.9]) {
		pane(back, c, x, 0.62, 0.8, 0.72, { cols: 2 });
		pane(back, c, x, 1.6, 0.6, 0.6, { cols: 2, on: x < 0 });
	}
	return 5.1;
}

/** What grows round the family house: part of the ground, so it stays as it is when the house dims. */
export function houseGarden(job: Job): void {
	const { p, c, s } = job;
	p.lay(
		[
			[0, 1.5],
			[0.72, 1.5],
			[0.86, 1.95],
			[1.25, 2.35],
			[0.4, 2.35],
			[0.1, 1.95]
		],
		0.035,
		{ at: [0, 0.03, 0], col: c.wash }
	);
	const bushes: Vec3[] = [
		[-2.05, 2.1, 0.2],
		[-1.3, 2.28, 0.24],
		[-0.6, 2.06, 0.2],
		[1.35, 1.12, 0.22],
		[1.85, 1.16, 0.27],
		[2.35, 1.08, 0.2],
		[-2.75, 0.9, 0.26],
		[-2.8, 0.2, 0.22]
	];
	for (const [x, z, r] of bushes) bush(job, x, z, r);
	pickets(job, [1.35, 2.22], [3.05, 2.22]);
	pickets(job, [3.05, 2.22], [3.05, 0.45]);
	/* The letter box, its flag up. */
	const lid = new s.T.CylinderGeometry(0.12, 0.12, 0.36, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2);
	p.box(0.07, 0.62, 0.07, { at: [0.02, 0.02, 2.2], col: c.line });
	p.box(0.24, 0.15, 0.36, { at: [0.02, 0.62, 2.2], col: c.roof }).add(lid, { at: [0.02, 0.77, 2.2], col: c.roof });
	p.box(0.02, 0.2, 0.03, { at: [0.16, 0.7, 2.12], col: c.gold });
	/* Washing on a line. */
	for (const z of [-0.6, -2.1]) p.bar([-2.95, 0, z], [-2.95, 1.15, z], 0.05, { col: c.line });
	p.bar([-2.95, 1.08, -0.6], [-2.95, 1.08, -2.1], 0.02, { col: c.line });
	p.box(0.025, 0.5, 0.34, { at: [-2.95, 0.56, -0.95], col: c.wall });
	p.box(0.025, 0.36, 0.3, { at: [-2.95, 0.7, -1.38], col: c.lit });
	p.box(0.025, 0.46, 0.22, { at: [-2.95, 0.6, -1.76], col: c.wall });
}

export const SQUARE: readonly Point[] = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1]
];

/** A block of flats: five or six floors, a balcony a floor, and a water tank on the roof. */
function flats({ p, c, die }: Job): number {
	const floor = 1.02;
	const floors = 5 + Math.floor(die() * 2);
	const [W, D] = [3.9, 2.7];
	const H = floors * floor + 0.35;
	const flip = die() > 0.5 ? 1 : -1;
	p.box(W, H, D, { col: c.wall }).box(W + 0.1, 0.34, D + 0.1, { col: c.brick });
	p.box(1.5, H + 0.02, 0.1, { at: [-1.02 * flip, 0, D / 2], col: c.lit });

	const way = p.within([1 * flip, 0, D / 2]);
	way.box(1, 0.95, 0.06, { at: [0, 0.05, 0.05], col: c.line });
	for (const x of [-0.22, 0.22]) way.box(0.38, 0.82, 0.05, { at: [x, 0.07, 0.08], col: c.glass, glow: true });
	way.box(1.5, 0.1, 0.7, { at: [0, 1.04, 0.3], col: c.roof });
	way.box(1.2, 0.09, 0.6, { at: [0, 0, 0.35], col: c.wash });

	const front = p.within([0, 0, D / 2]);
	const back = p.within([0, 0, -D / 2], PI);
	const sides = [p.within([W / 2, 0, 0], PI / 2), p.within([-W / 2, 0, 0], -PI / 2)];
	for (let i = 0; i < floors; i++) {
		const y = 0.36 + i * floor;
		/* A balcony: a slab, a rail, a door behind it, and a plant on some. */
		const f = p.within([-1.02 * flip, y, D / 2]);
		f.box(1.62, 0.09, 0.72, { at: [0, -0.02, 0.36], col: c.wash });
		pane(f.within([0, 0, 0.05]), c, 0, 0.09, 0.95, 0.72, { cols: 2, sill: false, on: die() > 0.25 });
		f.box(1.6, 0.06, 0.05, { at: [0, 0.42, 0.69], col: c.line });
		for (let j = 0; j < 9; j++) f.box(0.028, 0.36, 0.028, { at: [-0.77 + j * 0.1925, 0.07, 0.69], col: c.line });
		for (const side of [-1, 1]) {
			f.box(0.05, 0.06, 0.66, { at: [side * 0.78, 0.42, 0.36], col: c.line });
			f.box(0.028, 0.36, 0.028, { at: [side * 0.78, 0.07, 0.36], col: c.line });
		}
		if (die() > 0.45) f.ball(0.13, { at: [(die() - 0.5) * 1.1, 0.2, 0.52], fine: 0, col: c.roof, top: c.lit });
		if (i) {
			for (const x of [0.62, 1.42]) pane(front, c, x * flip, y + 0.16, 0.42, 0.5, { bar: 0.55, on: die() > 0.35 });
			p.box(W + 0.05, 0.05, D + 0.05, { at: [0, y - 0.06, 0], col: c.shade });
		}
		for (const side of sides)
			for (const x of [-0.7, 0.7]) pane(side, c, x, y + 0.16, 0.46, 0.5, { sill: false, on: die() > 0.4 });
		for (const x of [-1.3, 0, 1.3]) pane(back, c, x, y + 0.16, 0.5, 0.5, { sill: false, on: die() > 0.5 });
	}

	p.box(W + 0.22, 0.2, D + 0.22, { at: [0, H, 0], col: c.roof });
	p.box(1.2, 0.62, 1.1, { at: [0.95 * flip, H + 0.2, -0.45], col: c.wall });
	p.box(1.36, 0.1, 1.26, { at: [0.95 * flip, H + 0.82, -0.45], col: c.tile });
	const tank = p.within([-0.95 * flip, H + 0.2, -0.3]);
	for (const [x, z] of SQUARE) tank.box(0.07, 0.4, 0.07, { at: [x * 0.3, 0, z * 0.3], col: c.line });
	tank.drum(0.5, 0.5, 0.62, { at: [0, 0.4, 0], sides: 12, col: c.brick });
	tank.drum(0.55, 0.06, 0.24, { at: [0, 1.02, 0], sides: 12, col: c.roof });
	return H + 1.46;
}

/** A tower in three parts that step in as they rise, a garden on each step and a lit mast. */
function tower({ p, c, die }: Job): number {
	const floor = 0.72;
	const turn = die() > 0.5 ? 1 : -1;
	p.box(3, 0.12, 2.9, { col: c.wash }).box(2.5, 0.63, 2.4, { at: [0, 0.12, 0], col: c.lit });
	const way = p.within([0, 0.12, 1.2]);
	for (const x of [-0.8, -0.27, 0.27, 0.8]) way.box(0.36, 0.44, 0.06, { at: [x, 0.02, 0], col: c.glass, glow: true });
	way.box(1.5, 0.08, 0.5, { at: [0, 0.5, 0.2], col: c.roof });

	let y = 0.75;
	const parts: Point[] = [
		[2.1, 5],
		[1.72, 5],
		[1.3, 3]
	];
	parts.forEach(([w, floors], k) => {
		const h = floors * floor;
		const m = p.within([k * 0.13 * turn, y, -k * 0.13]);
		m.box(w, h, w, { col: c.wall });
		for (let i = 0; i < floors; i++)
			for (let side = 0; side < 4; side++) {
				const a = (side * PI) / 2;
				const f = m.within([(Math.sin(a) * w) / 2, i * floor, (Math.cos(a) * w) / 2], a);
				f.box(w + 0.06, 0.09, 0.05, { at: [0, 0, 0.01], col: c.shade });
				for (const x of [-1, 1]) {
					const on = die() > 0.35;
					const at: Vec3 = [x * w * 0.235, floor * 0.24, 0.02];
					f.face(w * 0.36, floor * 0.6, { at, col: on ? c.glass : c.unlit, glow: on });
				}
			}
		for (const [x, z] of SQUARE) m.box(0.15, h + 0.12, 0.15, { at: [(x * w) / 2, 0, (z * w) / 2], col: c.roof });
		for (const a of [0, PI / 2, PI, -PI / 2])
			m.within([0, 0, 0], a).box(0.1, h, 0.09, { at: [0, 0, w / 2], col: c.roof });
		m.box(w + 0.3, 0.14, w + 0.3, { at: [0, h, 0], col: k === 2 ? c.tile : c.wash });
		y += h + 0.14;
		if (k < 2)
			for (const x of [1, -1, 0])
				m.ball(0.13 + die() * 0.05, {
					at: [x * w * 0.4, h + 0.2, w * 0.5],
					fine: 0,
					col: c.roof,
					top: c.lit
				});
	});

	const head = p.within([0.26 * turn, y, -0.26]);
	head.box(0.8, 0.36, 0.8, { col: c.wall });
	head.drum(0.62, 0.05, 0.62, { at: [0, 0.36, 0], turn: [0, PI / 4, 0], sides: 4, col: c.roof });
	head.drum(0.045, 0.012, 1, { at: [0, 0.9, 0], sides: 5, col: c.line });
	head.ball(0.07, { at: [0, 1.9, 0], fine: 0, col: c.gold, glow: true });
	return y + 1.95;
}

/** The floor of a plot whose whole ground is built on. */
const YARD: readonly Point[] = SQUARE.map(([x, z]) => [x * 3, z * 2.1]);

/** A villa: a long low house, a wing that comes forward beside the pool, a veranda and two palms. */
function villa(job: Job): number {
	const { p, c, s, die } = job;
	const { T } = s;
	const m = die() > 0.5 ? 1 : -1;
	/** A roof that slopes on all four sides. */
	const hip = (at: Site, w: number, h: number, d: number): void => {
		const slopes = new T.CylinderGeometry(0.28, Math.SQRT1_2, 1, 4, 1).rotateY(PI / 4).translate(0, 0.5, 0);
		at.add(slopes, { at: [0, 0.08, 0], scale: [w, h, d], col: c.roof }).box(w, 0.08, d, { col: c.line });
		at.box(w * 0.4, 0.07, d * 0.4, { at: [0, h + 0.05, 0], col: c.line });
	};
	p.lay(YARD, 0.12, { col: c.wash });
	const long = p.within([0.5 * m, 0.12, -0.75]);
	long.box(4.3, 1.35, 2, { col: c.wall });
	hip(long.within([0, 1.35, 0.12]), 4.9, 0.85, 2.9);
	const wing = p.within([1.75 * m, 0.12, 0.5]);
	wing.box(1.8, 1.35, 2.2, { col: c.wall });
	hip(wing.within([0, 1.35, 0.1]), 2.4, 0.75, 2.7);
	pane(wing.within([0, 0, 1.1]), c, 0, 0.4, 0.95, 0.66, { cols: 3, bar: 0.6, shutters: true });

	const veranda = p.within([-0.55 * m, 0.12, 0.25]);
	for (const x of [-1.05, -0.35, 0.35, 1.05]) {
		veranda.drum(0.1, 0.075, 1.35, { at: [x, 0, 0.36], sides: 8, col: c.wash });
		veranda.box(0.22, 0.09, 0.22, { at: [x, 1.26, 0.36], col: c.wall });
	}
	pane(veranda, c, -0.7, 0.05, 0.62, 1, { cols: 2, sill: false });
	pane(veranda, c, 0.3, 0.05, 0.9, 1, { cols: 3, sill: false });
	const side = p.within([2.65 * m, 0.12, 0.3], (m * PI) / 2);
	pane(side, c, 0, 0.45, 0.6, 0.6, { cols: 2 });
	pane(side, c, m, 0.45, 0.5, 0.6, { cols: 2, on: false });
	const back = p.within([0, 0.12, -1.75], PI);
	for (const x of [-0.9, 0.4, 1.6]) pane(back, c, x, 0.45, 0.6, 0.6, { cols: 2, on: x > 0 });

	p.box(2.9, 0.09, 0.9, { at: [-1.1 * m, 0.12, 1.47], col: c.wall });
	p.box(2.6, 0.04, 0.62, {
		at: [-1.1 * m, 0.19, 1.47],
		col: s.paint('water'),
		top: s.paint('water', 'pale'),
		glow: true
	});
	palm({ ...job, p: p.within([-2.6 * m, 0.12, 0.35]) }, 2.9);
	palm({ ...job, p: p.within([-2.35 * m, 0.12, -1.35]) }, 2.2);
	return 2.6;
}

/** Not built yet: a bare frame in its scaffolding, two floors with their walls, and a crane at work. */
function frame(job: Job): number {
	const { p, c, die } = job;
	const floor = 1.1;
	const floors = 4;
	const [W, D] = [3, 2.3];
	const m = die() > 0.5 ? 1 : -1;
	const b = p.within([-0.45 * m, 0, -0.1]);
	p.lay(YARD, 0.05, { col: c.pale });
	for (let i = 0; i <= floors; i++)
		b.box(W + 0.24, 0.14, D + 0.24, { at: [0, i * floor, 0], col: i === floors ? c.wash : c.wall });
	for (let i = 0; i < floors; i++)
		for (const x of [-1, 0, 1])
			for (const z of [-1, 1])
				b.box(0.17, floor - 0.14, 0.17, {
					at: [x * (W / 2 - 0.1), i * floor + 0.14, z * (D / 2 - 0.1)],
					col: c.lit
				});
	for (const y of [0.14, floor + 0.14]) {
		b.box(W - 0.12, floor - 0.14, D - 0.2, { at: [0, y, 0], col: c.brick });
		for (const x of [-0.95, 0, 0.95])
			for (const z of [D / 2 - 0.1, 0.1 - D / 2]) b.box(0.5, 0.56, 0.05, { at: [x, y + 0.2, z], col: c.unlit });
	}
	b.box(1.3, 0.5, 0.14, { at: [-0.7, 2 * floor + 0.14, D / 2 - 0.1], col: c.brick });
	b.box(0.5, 0.26, 0.14, { at: [0.2, 2 * floor + 0.14, D / 2 - 0.1], col: c.brick });
	/* The bars that wait for the next floor. */
	for (let i = 0; i < 6; i++)
		b.box(0.035, 0.42, 0.035, {
			at: [-W / 2 + 0.12 + (i * (W - 0.24)) / 5, floors * floor + 0.14, D / 2 - (i % 2 ? 0.12 : 0.3)],
			col: c.line
		});

	const z = D / 2 + 0.36;
	const X = W / 2 + 0.2;
	for (let i = 0; i < 5; i++) b.box(0.05, floors * floor - 0.3, 0.05, { at: [-X + (i * X) / 2, 0, z], col: c.line });
	for (let j = 1; j < floors; j++) {
		b.box(X * 2, 0.05, 0.32, { at: [0, j * floor - 0.16, z - 0.14], col: c.roof });
		b.box(X * 2, 0.035, 0.035, { at: [0, j * floor + 0.24, z], col: c.line });
	}
	for (let j = 0; j < 3; j++)
		for (const k of [-1, 1]) {
			const [low, high] = [j * floor, (j + 1) * floor - 0.16];
			b.bar([X * k, low, z + 0.03], [(X * k) / 2, high, z + 0.03], 0.035, { col: c.line });
		}
	b.box(0.09, 0.09, 0.09, { at: [-X, 1.4 * floor, z + 0.05], col: c.gold, glow: true });
	b.box(0.09, 0.09, 0.09, { at: [X, 2.4 * floor, z + 0.05], col: c.gold, glow: true });

	/* Bricks in a pile. */
	for (let i = 0; i < 6; i++) {
		const upper = i > 2;
		p.box(0.34, 0.14, 0.2, {
			at: [(1.5 + (i % 3) * 0.36 + (upper ? 0.16 : 0)) * m, upper ? 0.19 : 0.05, 1.62],
			col: i % 2 ? c.roof : c.brick
		});
	}
	return crane({ ...job, p: p.within([2.15 * m, 0, -0.9]) }, m);
}

/** A braced mast, a long arm over the frame (to the side `m`), a short one with its weight, a cab and a beam on the hook. */
function crane({ p, c }: Job, m: number): number {
	const mast = 6.6;
	const half = 0.2;
	const [roof, line] = [{ col: c.roof }, { col: c.line }];
	p.box(0.9, 0.16, 0.9, { col: c.wash });
	for (const [x, z] of SQUARE) p.box(0.065, mast, 0.065, { at: [x * half, 0, z * half], col: c.roof });
	for (let i = 0; i < 9; i++) {
		const k = i % 2 ? half : -half;
		const [low, high] = [(i * mast) / 9, ((i + 1) * mast) / 9];
		p.bar([-k, low, half], [k, high, half], 0.04, roof);
		p.bar([half, low, -k], [half, high, k], 0.04, roof);
		p.bar([-half, low, k], [-half, high, -k], 0.04, roof);
	}
	p.box(0.62, 0.5, 0.62, { at: [0, mast, 0], col: c.wall });
	p.box(0.4, 0.26, 0.04, { at: [0, mast + 0.16, 0.31], col: c.glass, glow: true });
	p.box(0.7, 0.08, 0.7, { at: [0, mast + 0.5, 0], col: c.roof });
	p.bar([0, mast + 0.5, 0], [0, mast + 1.5, 0], 0.09, roof);
	p.ball(0.08, { at: [0, mast + 1.55, 0], fine: 0, col: c.gold, glow: true });

	const arm = -4.3 * m;
	const short = 1.5 * m;
	const y = mast + 0.62;
	for (const z of [0.13, -0.13]) p.bar([0, y, z], [arm, y, z], 0.06, roof);
	p.bar([0, y + 0.3, 0], [arm * 0.96, y + 0.3, 0], 0.05, roof);
	for (let i = 0; i < 9; i++) {
		const z = i % 2 ? 0.13 : -0.13;
		const middle: Vec3 = [(arm * (i + 0.5)) / 9, y + 0.3, 0];
		p.bar([(arm * i) / 9, y, z], middle, 0.035, roof);
		p.bar(middle, [(arm * (i + 1)) / 9, y, -z], 0.035, roof);
	}
	p.box(Math.abs(short), 0.1, 0.3, { at: [short / 2, y - 0.03, 0], col: c.roof });
	p.box(0.55, 0.55, 0.5, { at: [short * 0.85, y - 0.42, 0], col: c.line });
	const peak: Vec3 = [0, mast + 1.5, 0];
	p.bar(peak, [arm * 0.72, y + 0.32, 0], 0.03, line).bar(peak, [short * 0.95, y + 0.05, 0], 0.03, line);
	const hook = arm * 0.6;
	p.bar([hook, y, 0], [hook, y - 1, 0], 0.025, line);
	for (const x of [-0.5, 0.5]) p.bar([hook, y - 1, 0], [hook + x, y - 1.3, 0], 0.02, line);
	p.box(1.3, 0.12, 0.16, { at: [hook, y - 1.42, 0], col: c.lit });
	return mast + 1.6;
}

/** One of the many: small and plain. `low` draws less of it; one not built yet is walls to the waist and a frame. */
function cottage({ p, c, die }: Job, low: boolean, built: boolean): number {
	if (!built) {
		p.box(3.2, 0.9, 2.5, { col: c.brick });
		for (const [x, z] of SQUARE) p.box(0.2, 2.1, 0.2, { at: [x * 1.5, 0, z * 1.15], col: c.wash });
		p.box(3.4, 0.14, 2.7, { at: [0, 2, 0], col: c.wall });
		return 2.2;
	}
	const tall = die() > 0.7 ? 1.9 : 1.2;
	const w = 3 + die() * 0.7;
	const turned = low || die() > 0.35;
	p.box(w, tall, 2.5, { col: die() > 0.6 ? c.wall2 : c.wall });
	const roof = p.within([0, tall, 0], turned ? PI / 2 : 0);
	const [wide, deep] = turned ? [2.5, w] : [w, 2.5];
	if (low)
		roof.cut(
			[
				[-wide / 2 - 0.2, 0],
				[wide / 2 + 0.2, 0],
				[0, 1.35]
			],
			deep + 0.3,
			{ at: [0, 0, -deep / 2 - 0.15], col: die() > 0.5 ? c.roof : c.tile }
		);
	else {
		gable(roof, c, wide, 1.35, deep, { rows: 0, trim: false });
		p.box(0.36, 0.9, 0.36, { at: [w * 0.28, tall + 0.7, -0.3], col: c.brick });
	}
	const front = p.within([0, 0, 1.29]);
	const on = die() > 0.4;
	front.face(0.75, 0.55, { at: [-0.75, 0.4, 0], col: on ? c.glass : c.unlit, glow: on });
	front.face(0.75, 0.55, { at: [0.75, 0.4, 0], col: c.unlit });
	front.face(0.55, 0.9, { col: c.roof });
	return tall + 1.6;
}

export type Form = 'house' | 'flats' | 'tower' | 'villa' | 'frame' | 'cottage';

export function drawHome(job: Job, form: Form, low: boolean, built: boolean): number {
	switch (form) {
		case 'house':
			return house(job);
		case 'flats':
			return flats(job);
		case 'tower':
			return tower(job);
		case 'villa':
			return villa(job);
		case 'frame':
			return frame(job);
		case 'cottage':
			return cottage(job, low, built);
	}
}
