/** Cash in 3D (MA-503): a savings account is a small bank branch, cash an open wallet with its notes, a rent deposit a door
 * key on its tag. What they say is true: the sign on a branch's coin and on a note is the account's own money, and a
 * deposit that cannot be had back yet has a padlock beside its key. `plain` leaves out the small parts, and the low one
 * that is `plain` too is for the smallest of two hundred. Their moment of arriving: the coin drops over the branch's door,
 * the notes slide up, the tag swings. */
import type * as THREE from 'three';
import type { CashWhat } from '#lib/wealth/what.ts';
import { out } from '#lib/world/moves.ts';
import { PI } from '#lib/world/shapes.ts';
import { clamp, nth } from '#lib/world/things.ts';
import type { Three, Vec3 } from '#lib/world/types.ts';
import { rounded, type Bench, type BenchOptions, type Corner2 } from '../bench.ts';
import { signOf } from '../cash-signs.ts';
import type { Paints } from '../paints.ts';
import type { Solid, SolidLook, SolidPicture } from '../types.ts';

const SIDES = [-1, 1] as const;

const held = (t: number): number => clamp(t, 0, 1);
const arrived = (o: SolidLook): number => held(o.t ?? 1);

/** The clear green, or violet, that a leaf and a dome turn to in the sun. */
function sunny(T: Three, c: Paints): THREE.Color {
	const { h, s, l } = c.tone.getHSL({ h: 0, s: 0, l: 0 }, T.SRGBColorSpace);
	return c.tone.clone().setHSL(h, s * 0.9, l + (1 - l) * 0.2, T.SRGBColorSpace);
}
/** The paper of a note: the kind's own colour in white. */
const paper = (c: Paints, much: number): THREE.Color => c.white.clone().lerp(c.tone, much);

/** A line of corners made `thick`, half on each side. */
function stroke(line: readonly Corner2[], thick: number): Corner2[] {
	const sides = line.map(([x, y], i): [Corner2, Corner2] => {
		const [ax, ay] = line[i - 1] ?? [x, y];
		const [bx, by] = line[i + 1] ?? [x, y];
		const half = thick / 2 / Math.hypot(bx - ax, by - ay);
		const [dx, dy] = [(ay - by) * half, (bx - ax) * half];
		return [
			[x + dx, y + dy],
			[x - dx, y - dy]
		];
	});
	return [...sides.map(([left]) => left), ...sides.map(([, right]) => right).reverse()];
}

const outlineOf = (T: Three, corners: readonly Corner2[]): THREE.Shape =>
	new T.Shape(corners.map(([x, y]) => new T.Vector2(x, y)));
/** Flat, looking to +z: two triangles for each side it has. */
const face = (p: Bench, T: Three, corners: readonly Corner2[], o: BenchOptions): Bench =>
	p.add(new T.ShapeGeometry(outlineOf(T, corners)), o);
/** The four corners of an upright sheet, `half` wide each way about `x`. */
const sheet = (x: number, half: number, foot: number, head: number): Corner2[] => [
	[x - half, foot],
	[x + half, foot],
	[x + half, head],
	[x - half, head]
];

/* ---------- the money's own sign ---------- */

interface Mark {
	size: number;
	thick: number;
	at: Vec3;
	col: THREE.Color;
	glow?: boolean;
}
function mark(p: Bench, { s, country }: SolidLook, { size, thick, at: [x, y, z], col, glow = false }: Mark): void {
	signOf(country).forEach((line, i) => {
		face(p, s.T, stroke(line, thick), { at: [x, y, z + i * 0.002], scale: size, col, glow });
	});
}
/** A coin that looks to +z, its middle at `at`. */
function coin(p: Bench, c: Paints, o: SolidLook, r: number, at: Vec3): void {
	const own = p.sub(at);
	const sides = o.plain ? 10 : 16;
	own.disc(r, r * 0.3, { col: c.gold.clone().lerp(c.line, 0.28), sides, glow: true });
	if (!o.plain) own.disc(r * 0.82, r * 0.38, { col: c.gold, sides, glow: true });
	mark(own, o, { size: r * 1.2, thick: o.plain ? 0.14 : 0.115, at: [0, 0, r * 0.2], col: c.line, glow: true });
}

/* ---------- a savings account: a bank branch ---------- */

/** Four columns; a bay more, with its cash machine; its door under a dome at the corner. */
const FRONTS = ['temple', 'wing', 'corner'] as const;
type Front = (typeof FRONTS)[number];

/** A record keeps the front its own dice give it; with no record it is the temple. */
function frontOf({ form, id, die }: SolidLook): Front {
	const asked = FRONTS.find((front) => front === form);
	return asked ?? (id ? nth(FRONTS, Math.floor(die() * FRONTS.length)) : 'temple');
}

interface Column {
	at: Vec3;
	h: number;
	r: number;
}
function column(p: Bench, c: Paints, { s, plain }: SolidLook, { at, h, r }: Column): void {
	const own = p.sub(at);
	const wide = r * 2.9;
	if (!plain) own.box(wide, 0.07, wide, { col: c.white });
	own.add(new s.T.CylinderGeometry(r * 0.84, r, h, plain ? 6 : 10, 1, true).translate(0, h / 2, 0), { col: c.white });
	own.box(wide, 0.09, wide, { at: [0, h - 0.09, 0], col: c.white });
}

function pane(p: Bench, c: Paints, { plain }: SolidLook, [x, y, z]: Vec3, w: number, h: number): void {
	if (plain) {
		p.box(w, h, 0.05, { at: [x, y, z], col: c.glass, glow: true });
		return;
	}
	p.box(w + 0.09, h + 0.09, 0.05, { at: [x, y - 0.045, z], col: c.wall });
	p.box(w, h, 0.05, { at: [x, y, z + 0.02], col: c.glass, glow: true });
	p.box(0.035, h, 0.03, { at: [x, y, z + 0.045], col: c.wall });
	p.box(w, 0.035, 0.03, { at: [x, y + h * 0.58, z + 0.045], col: c.wall });
}

/** The two slopes over a gable: from `past` beyond the ridge down to the eaves. */
interface Slopes {
	ridge: number;
	eaves: Corner2;
	past: number;
	thick: number;
	deep: number;
	at?: Vec3;
}
function slopes(p: Bench, c: Paints, { ridge, eaves: [x, y], past, thick, deep, at = [0, 0, 0] }: Slopes): void {
	const left: Corner2[] = [
		[-x, y],
		[past, ridge]
	];
	const right: Corner2[] = [
		[-past, ridge],
		[x, y]
	];
	for (const line of [left, right]) p.cut(stroke(line, thick), deep, { at, col: c.tone });
}

function pot(p: Bench, c: Paints, { s, plain }: SolidLook, x: number, z: number, size = 1): void {
	if (plain) return;
	p.drum(0.1 * size, 0.13 * size, 0.17 * size, { at: [x, 0, z], col: c.wall, sides: 7 });
	p.ball(0.17 * size, { at: [x, 0.3 * size, z], col: c.deep, top: sunny(s.T, c), rough: 0.05 });
}

/** How high the temple's floor lies over the street, and how high its columns are. */
const FLOOR = 0.24;
const COLUMN = 1.02;

/** The door stands in the middle bay, a tall window in each of the others. */
function bays(p: Bench, c: Paints, o: SolidLook, columns: readonly number[], z: number): void {
	columns.slice(1).forEach((right, i) => {
		const left = nth(columns, i);
		const [x, bay] = [(left + right) / 2, right - left];
		if (Math.abs(x) > 0.05) {
			pane(p, c, o, [x, FLOOR + 0.26, z], bay * 0.44, 0.54);
			return;
		}
		p.box(bay * 0.62, 0.84, 0.05, { at: [x, FLOOR, z], col: c.wall });
		p.box(bay * 0.5, 0.6, 0.06, { at: [x, FLOOR, z + 0.01], col: c.tone });
		p.box(bay * 0.5, 0.14, 0.06, { at: [x, FLOOR + 0.64, z + 0.01], col: c.glass, glow: true });
		if (o.plain) return;
		p.box(0.02, 0.6, 0.07, { at: [x, FLOOR, z + 0.01], col: c.line });
		p.ball(0.025, { at: [x + 0.05, FLOOR + 0.3, z + 0.06], fine: 0, col: c.gold });
	});
}

/** The seams down each slope of the temple's roof and the cap along its ridge. */
function seams(p: Bench, c: Paints, w: number, rise: number, long: number, at: Vec3): void {
	const [x, y] = [w / 2 + 0.2, rise + 0.12];
	const lean = Math.atan2(y, x);
	const [out, up] = [Math.sin(lean) * 0.055, Math.cos(lean) * 0.055];
	const own = p.sub(at);
	for (const down of [0.34, 0.66])
		for (const side of SIDES)
			own.box(0.045, 0.035, long + 0.1, {
				at: [side * (x * down - 0.04 + out), rise + 0.1 - y * down + up, 0],
				turn: [0, 0, -side * lean],
				col: c.deep
			});
	own.box(0.13, 0.07, long + 0.15, { at: [0, rise + 0.13, 0], col: c.line });
}

/** The front with its four columns, `w` wide: the steps, the columns, what is between them, the beam they carry and the
 * gable with the coin. */
function temple(p: Bench, c: Paints, o: SolidLook, w: number, deep: number): void {
	const head = FLOOR + COLUMN;
	const steps = o.plain ? 2 : 3;
	for (let i = 0; i < steps; i++) {
		const [out, h] = [(steps - i) * (0.3 / steps), FLOOR / steps];
		const col = i % 2 ? c.wall : c.shade;
		p.box(w + 0.04 + out * 0.5, h, deep + 0.62 + out, { at: [0, i * h, 0.06 + out / 2], col });
	}
	p.box(w - 0.1, COLUMN, deep, { at: [0, FLOOR, -0.22], col: c.wall });
	face(p, o.s.T, sheet(0, w / 2 - 0.1, FLOOR, head), { at: [0, 0, deep / 2 - 0.215], col: c.deep });

	const r = w * 0.05;
	const end = w / 2 - r * 1.5 - 0.02;
	const columns = [-end, -end / 3, end / 3, end];
	for (const x of columns) column(p, c, o, { at: [x, FLOOR, 0.56], h: COLUMN, r });
	bays(p, c, o, columns, deep / 2 - 0.21);

	const [long, z] = [deep + 0.62, 0.1];
	const [roof, rise] = [head + 0.19, w * 0.325];
	p.box(w + 0.06, 0.1, long, { at: [0, head, z], col: c.wall });
	p.box(w + 0.14, 0.09, long + 0.08, { at: [0, head + 0.1, z], col: c.white });
	const gable: Corner2[] = [
		[-w / 2, 0],
		[w / 2, 0],
		[0, rise]
	];
	p.cut(gable, long - 0.1, { at: [0, roof, z - 0.02], col: c.wall });
	const eaves: Corner2 = [w / 2 + 0.16, -0.02];
	slopes(p, c, { ridge: rise + 0.1, eaves, past: 0.04, thick: 0.13, deep: long + 0.14, at: [0, roof, z] });
	if (!o.plain) seams(p, c, w, rise, long, [0, roof, z]);
	const above = toGo(o);
	coin(p, c, o, w * 0.122, [0, roof + w * 0.118 + above * 0.9, z + long / 2 - 0.03 + above * 0.3]);
}
/** How far the coin over the door still has to drop, 1 to 0: it is there a little before the moment is over. */
const toGo = (o: SolidLook): number => 1 - out(held(arrived(o) * 1.25));

/** A flat-roofed bay beside the temple, with the cash machine in its wall. */
function wing(p: Bench, c: Paints, o: SolidLook): void {
	temple(p.sub([-0.42, 0, 0]), c, o, 1.5, 0.84);
	const bay = p.sub([0.84, 0, -0.1]);
	bay.box(1, 1.16, 1.1, { col: c.wall });
	bay.box(1.02, 0.14, 1.12, { col: c.shade });
	bay.box(1.12, 0.12, 1.24, { at: [0, 1.16, 0], col: c.tone });
	bay.box(0.94, 0.08, 1.04, { at: [0, 1.28, 0], col: c.deep });
	bay.box(0.44, 0.62, 0.05, { at: [0.08, 0.3, 0.54], col: c.deep });
	const screen = o.s.night ? c.glass : c.lit;
	bay.box(0.3, 0.2, 0.06, { at: [0.08, 0.62, 0.55], col: screen, glow: true });
	if (!o.plain) {
		bay.box(0.3, 0.07, 0.14, { at: [0.08, 0.48, 0.56], col: c.white });
		bay.box(0.2, 0.035, 0.07, { at: [0.08, 0.38, 0.55], col: c.gold });
	}
	const awning: Corner2[] = [
		[0, 0],
		[0.24, -0.13],
		[0.24, -0.08],
		[0, 0.07]
	];
	bay.cut(awning, 0.62, { at: [0.08, 1.02, 0.55], turn: [0, -PI / 2, 0], col: c.tone });
	pot(p, c, o, 1.24, 0.66, 0.9);
}

/** The corner branch's street lies this high, and its walls go this far over it. */
const STREET = 0.16;
const WALL = 1.14;
const DOME: readonly Corner2[] = [
	[0.5, 0],
	[0.5, 0.05],
	[0.44, 0.24],
	[0.27, 0.4],
	[0.08, 0.46],
	[0.001, 0.47]
];

/** The round porch under its dome, the door in it. */
function porch(p: Bench, c: Paints, o: SolidLook): void {
	const { T } = o.s;
	const sides = o.plain ? 9 : 14;
	const head = STREET + WALL;
	p.drum(0.6, 0.6, STREET / 2, { col: c.shade, sides });
	p.drum(0.54, 0.54, STREET / 2, { at: [0, STREET / 2, 0], col: c.wall, sides });
	p.drum(0.33, 0.33, WALL, { at: [0, STREET, 0], col: c.deep, sides });
	p.box(0.34, 0.86, 0.08, { at: [0, STREET, 0.3], col: c.wall });
	p.box(0.26, 0.62, 0.1, { at: [0, STREET, 0.305], col: c.tone });
	p.box(0.26, 0.13, 0.1, { at: [0, STREET + 0.66, 0.305], col: c.glass, glow: true });
	for (const turn of [-1.25, -0.52, 0.52, 1.25])
		column(p, c, o, { at: [Math.sin(turn) * 0.43, STREET, Math.cos(turn) * 0.43], h: WALL, r: 0.062 });
	p.drum(0.55, 0.55, 0.13, { at: [0, head, 0], col: c.white, sides });
	p.drum(0.44, 0.42, 0.2, { at: [0, head + 0.13, 0], col: c.wall, sides });
	const dome = new T.LatheGeometry(
		DOME.map(([x, y]) => new T.Vector2(x, y)),
		sides
	);
	p.add(dome, { at: [0, head + 0.33, 0], col: c.tone, top: sunny(T, c) });
	p.ball(0.08, { at: [0, head + 0.86, 0], fine: 0, col: c.gold });
}

/** Its door at the corner, its windows along the street, the gable and the coin over them. */
function corner(p: Bench, c: Paints, o: SolidLook): void {
	const head = STREET + WALL;
	p.box(2, STREET, 1.36, { at: [0.14, 0, -0.14], col: c.shade });
	p.box(1.9, WALL, 1.16, { at: [0.14, STREET, -0.2], col: c.wall });
	for (const x of [0.16, 0.76]) pane(p, c, o, [x, STREET + 0.3, 0.37], 0.26, 0.58);
	for (const x of [-0.18, 0.46, 1.06]) p.box(0.13, WALL, 0.1, { at: [x, STREET, 0.4], col: c.white });
	p.box(2.04, 0.11, 1.34, { at: [0.14, head, -0.2], col: c.white });
	p.box(1.84, 0.13, 1.14, { at: [0.14, head + 0.11, -0.2], col: c.tone });
	const gable = p.sub([0.46, head + 0.11, 0.3]);
	const outline: Corner2[] = [
		[-0.66, 0],
		[0.66, 0],
		[0.66, 0.12],
		[0, 0.56],
		[-0.66, 0.12]
	];
	gable.cut(outline, 0.24, { col: c.wall });
	slopes(gable, c, { ridge: 0.62, eaves: [0.76, 0.1], past: 0.03, thick: 0.1, deep: 0.34 });
	coin(gable, c, o, 0.19, [0, 0.25 + toGo(o) * 0.9, 0.13]);
	porch(p.sub([-0.66, 0, 0.3]), c, o);
	pot(p, c, o, 1.16, 0.56, 0.9);
}

const branch: Solid = (p, c, o) => {
	const front = frontOf(o);
	if (front === 'wing') wing(p, c, o);
	else if (front === 'corner') corner(p, c, o);
	else {
		temple(p, c, o, 2, 0.74);
		for (const side of SIDES) pot(p, c, o, side * 1.14, 0.86);
	}
};

const branchLow: Solid = (p, c, o) => {
	const { T } = o.s;
	const front = frontOf(o);
	const [w, x] = front === 'temple' ? [2, 0] : [1.5, -0.3];
	const own = p.sub([x, 0, 0]);
	const half = w / 2;
	const roof: Corner2[] = [
		[-half - 0.14, 0],
		[half + 0.14, 0],
		[0, 0.72]
	];
	own.cut(roof, 1.5, { at: [0, 1.38, 0.06], col: c.tone });
	if (o.plain) {
		own.box(w, 1.4, 1.3, { col: c.wall });
		face(own, T, sheet(0, half * 0.84, 0.16, 1.2), { at: [0, 0, 0.66], col: c.deep });
		for (const side of SIDES)
			face(own, T, sheet(side * 0.3 * half, 0.11, 0.16, 1.2), { at: [0, 0, 0.67], col: c.white });
		const gold: Corner2[] = [
			[-0.17, 1.44],
			[0.17, 1.44],
			[0, 1.8]
		];
		face(own, T, gold, { at: [0, 0, 0.83], col: c.gold, glow: true });
		return;
	}
	own.box(w + 0.1, 0.2, 1.6, { at: [0, 0, 0.1], col: c.shade });
	own.box(w - 0.12, 1.06, 1.1, { at: [0, 0.2, -0.1], col: c.wall });
	face(own, T, sheet(0, half - 0.1, 0.2, 1.26), { at: [0, 0, 0.455], col: c.deep });
	for (const along of [-0.86, -0.3, 0.3, 0.86])
		face(own, T, sheet(along * half, 0.09, 0.2, 1.26), { at: [0, 0, 0.56], col: c.white });
	own.box(w + 0.06, 0.14, 1.5, { at: [0, 1.26, 0.06], col: c.white });
	const gable: Corner2[] = [
		[-half * 0.86, 0.06],
		[half * 0.86, 0.06],
		[0, 0.54]
	];
	face(own, T, gable, { at: [0, 1.38, 0.82], col: c.wall });
	own.add(new T.CircleGeometry(0.17, 7), { at: [0, 1.6, 0.83], col: c.gold, glow: true });
	face(own, T, sheet(0, 0.13, 0.2, 0.86), { at: [0, 0, 0.46], col: c.glass, glow: true });
	if (front === 'wing') {
		p.box(0.8, 1.1, 1, { at: [0.84, 0, -0.1], col: c.wall });
		p.box(0.9, 0.16, 1.1, { at: [0.84, 1.1, -0.1], col: c.tone });
	} else if (front === 'corner') {
		p.box(0.5, 1.3, 0.9, { at: [0.72, 0, 0], col: c.wall });
		p.add(new T.ConeGeometry(0.42, 0.5, 6).translate(0, 0.25, 0), { at: [0.72, 1.3, 0], col: c.tone });
	}
};

/* ---------- cash: a wallet standing open ---------- */

/** The wallet's front leaf, and half its width: everything on it is laid from its middle. */
const LEAF = { w: 1.9, h: 1.16 } as const;
const HALF = LEAF.w / 2;

/** From the back of the wallet to its front: where a note stands, how high, how it leans and how white it is. */
const NOTES = [
	{ x: -0.05, z: -0.14, h: 1.5, lean: 0.075, tint: 0.42 },
	{ x: 0.07, z: -0.07, h: 1.62, lean: -0.05, tint: 0.24 },
	{ x: -0.06, z: 0, h: 1.42, lean: 0.02, tint: 0.07 }
] as const;
const NOTE = 1.6;

/** A banknote standing: a border, a round picture with the sign of its money. */
function note(p: Bench, c: Paints, o: SolidLook, h: number, col: THREE.Color, picture: boolean): void {
	const { T } = o.s;
	const ink = c.tone.clone().lerp(c.lit, 0.3);
	const half = NOTE / 2 - 0.07;
	p.box(NOTE, h, 0.03, { col });
	face(p, T, sheet(0, half, h * 0.3, h - 0.07), { at: [0, 0, 0.018], col: ink });
	face(p, T, sheet(0, half - 0.04, h * 0.3, h - 0.11), { at: [0, 0, 0.02], col });
	if (!picture) return;
	const y = h - 0.3;
	p.disc(0.17, 0.02, { at: [0, y, 0.02], col: c.tone, sides: 12 });
	mark(p, o, { size: 0.25, thick: 0.15, at: [0, y, 0.034], col: c.white });
	for (const x of [-0.56, 0.56]) p.box(0.16, 0.07, 0.01, { at: [x, y - 0.03, 0.02], col: ink });
}

/** A line of stitches along the leaf's foot, its head and its fold. */
function stitches(leaf: Bench, c: Paints): void {
	const [edge, foot, head, long] = [HALF - 0.1, 0.1, LEAF.h - 0.1, 0.11];
	for (let i = 0; i < 9; i++) {
		const x = -edge + 0.08 + ((i + 0.5) * (2 * edge - 0.16)) / 9;
		for (const y of [foot, head]) leaf.box(long, 0.022, 0.012, { at: [x, y, 0.07], col: c.pale });
	}
	for (let i = 0; i < 5; i++) {
		const y = foot + 0.12 + (i * (head - foot - 0.24 - long)) / 4;
		leaf.box(0.022, long, 0.012, { at: [-edge, y, 0.07], col: c.pale });
	}
}
/** What holds it shut: a tongue that comes round from the back, and its stud. */
function strap(leaf: Bench, c: Paints): void {
	const tongue: Corner2[] = [
		[HALF + 0.06, 0.42],
		[HALF + 0.06, 0.82],
		[HALF - 0.44, 0.82],
		[HALF - 0.58, 0.72],
		[HALF - 0.58, 0.52],
		[HALF - 0.44, 0.42]
	];
	leaf.cut(tongue, 0.07, { at: [0, 0, 0.1], col: c.line });
	leaf.box(0.06, 0.4, 0.4, { at: [HALF + 0.03, 0.42, -0.08], col: c.line });
	leaf.disc(0.085, 0.06, { at: [HALF - 0.4, 0.62, 0.15], col: c.gold, sides: 10, glow: true });
}

const wallet: Solid = (p, c, o) => {
	const below = 1 - out(arrived(o));
	const back = { at: [0, 0, -0.26], bevel: o.plain ? 0 : 0.03, col: c.deep, top: c.tone } as const;
	p.cut(rounded(LEAF.w, LEAF.h + 0.16, 0.15, 2), 0.12, back);
	NOTES.forEach(({ x, z, h, lean, tint }, i) => {
		const own = p.sub([x, 0.06 - below * (0.5 + i * 0.1), z], [0, 0, lean]);
		note(own, c, o, h, paper(c, tint), !o.plain || i === NOTES.length - 1);
	});
	p.drum(0.21, 0.21, LEAF.h, { at: [-HALF + 0.02, 0, -0.07], col: c.deep });
	/* The front leaf swings open from the fold on its left. */
	const leaf = p.sub([-HALF, 0, 0.1], -0.1).sub([HALF, 0, 0]);
	leaf.cut(rounded(LEAF.w, LEAF.h, 0.15, 3), 0.14, { bevel: 0.03, col: c.tone, top: c.tone.clone().lerp(c.lit, 0.35) });
	if (!o.plain) stitches(leaf, c);
	strap(leaf, c);
	/* Two coins lie before it and one leans on it. */
	const rim = c.gold.clone().lerp(c.line, 0.22);
	for (const at of [
		[-0.62, 0, 0.44],
		[-0.57, 0.075, 0.46]
	] as const)
		p.drum(0.2, 0.2, 0.07, { at, col: rim, top: c.gold, sides: 12 });
	coin(p.sub([-0.22, 0, 0.42], [-0.3, 0.1, 0]), c, o, 0.2, [0, 0.2, 0]);
};

const walletLow: Solid = (p, c, o) => {
	const { T } = o.s;
	p.box(1.9, 1.3, 0.1, { at: [0, 0, -0.22], col: c.deep });
	p.box(1.56, 1.66, 0.04, { at: [0.05, 0, -0.1], turn: [0, 0, -0.05], col: paper(c, 0.24) });
	p.box(1.56, 1.46, 0.04, { at: [-0.06, 0, 0], turn: [0, 0, 0.03], col: paper(c, 0.07) });
	p.box(1.9, 1.14, 0.2, { at: [0, 0, 0.14], col: c.tone });
	p.box(0.56, 0.38, 0.06, { at: [0.72, 0.42, 0.27], col: c.line });
	p.add(new T.CircleGeometry(0.16, 8), { at: [-0.06, 1.28, 0.04], col: c.tone });
	p.add(new T.CircleGeometry(0.09, 6), { at: [0.56, 0.6, 0.31], col: c.gold });
	p.drum(0.2, 0.2, 0.14, { at: [-0.5, 0, 0.44], col: c.gold, sides: 7 });
};

/* ---------- a deposit on a rented home: a door key and its tag on one ring, standing as an A ---------- */

/** How far each leans out, and how high the ring that holds them is. */
const LEAN = 0.4;
const RING = 1.84;

const hoop = (p: Bench, T: Three, r: number, thick: number, sides: number, o: BenchOptions): Bench =>
	p.add(new T.TorusGeometry(r, thick, 5, sides), o);

/** A round bow, two collars, a shaft, and a bit with two teeth. */
function doorKey(p: Bench, c: Paints, { s, plain }: SolidLook): void {
	/* Gold in the blue of the night is lifted so that it stays gold. */
	const gold = s.night ? c.gold.clone().multiplyScalar(1.8) : c.gold;
	const dark = gold.clone().lerp(c.line, 0.34);
	hoop(p, s.T, 0.3, 0.095, plain ? 10 : 16, { at: [0, -0.24, 0], col: gold });
	p.drum(0.14, 0.14, 0.09, { at: [0, -0.69, 0], col: dark, sides: 10 });
	p.drum(0.082, 0.082, 1.24, { at: [0, -1.9, 0], col: gold, sides: 9 });
	p.drum(0.115, 0.115, 0.06, { at: [0, -1.28, 0], col: dark, sides: 9 });
	const bit: Corner2[] = [
		[0, -1.84],
		[-0.44, -1.84],
		[-0.44, -1.7],
		[-0.27, -1.7],
		[-0.27, -1.62],
		[-0.44, -1.62],
		[-0.44, -1.4],
		[0, -1.4]
	];
	p.cut(bit, 0.11, { bevel: 0.02, col: gold });
}

/** A wooden fob with the home it is for. */
function fob(p: Bench, c: Paints, { s, plain }: SolidLook): void {
	const { T } = s;
	const outline = outlineOf(T, [
		[-0.43, -1.94],
		[0.43, -1.94],
		[0.43, -0.62],
		[0.22, -0.16],
		[-0.22, -0.16],
		[-0.43, -0.62]
	]);
	outline.holes.push(new T.Path().absarc(0, -0.38, 0.1, 0, PI * 2, true));
	const edge = 0.03;
	const board = new T.ExtrudeGeometry(outline, {
		depth: 0.08,
		bevelSize: edge,
		bevelThickness: edge,
		bevelOffset: -edge,
		bevelSegments: 1,
		curveSegments: 5
	});
	p.add(board, { at: [0, 0, -0.04], col: c.deep, top: c.tone });
	hoop(p, T, 0.12, 0.03, 12, { at: [0, -0.38, 0.07], col: c.white });
	const home: Corner2[] = [
		[-0.25, -1.66],
		[0.25, -1.66],
		[0.25, -1.22],
		[0.33, -1.22],
		[0, -0.88],
		[-0.33, -1.22],
		[-0.25, -1.22]
	];
	face(p, T, home, { at: [0, 0, 0.075], col: c.white });
	face(p, T, sheet(0, 0.075, -1.66, -1.36), { at: [0, 0, 0.08], col: s.night ? c.glass : c.tone, glow: true });
	if (!plain) p.box(0.5, 0.03, 0.01, { at: [0, -1.79, 0.072], col: c.lit });
}

function padlock(p: Bench, c: Paints, T: Three): void {
	const shackle = new T.TorusGeometry(0.1, 0.03, 5, 8, PI);
	p.add(shackle, { at: [-0.02, 0.28, 0], turn: [0, 0.5, 0], scale: [1, 1.35, 1], col: c.wash });
	p.cut(rounded(0.34, 0.3, 0.06, 1), 0.16, { bevel: 0.02, col: c.line });
	p.disc(0.045, 0.02, { at: [0, 0.16, 0.085], col: c.gold, sides: 8 });
}

const keyAndTag: Solid = (p, c, o) => {
	const t = arrived(o);
	const swing = (1 - t) * Math.sin(t * 9) * 0.5;
	doorKey(p.sub([0, RING, 0.07], [0, 0, -LEAN]), c, o);
	fob(p.sub([0, RING, -0.1], [0, 0, LEAN + 0.02 + swing]), c, o);
	hoop(p, o.s.T, 0.24, 0.036, 16, { at: [0.03, RING - 0.13, 0], turn: [0.15, 0.62, 0], col: c.wash });
	/* The money that is held until the key goes back. */
	coin(p, c, o, 0.39, [-0.12, 0.39, 0.22]);
	if (o.lock) padlock(p.sub([-0.5, 0, 0.5], 0, 1.1), c, o.s.T);
};

const keyAndTagLow: Solid = (p, c, { s: { T } }) => {
	const own = p.sub([0, RING, 0.07], [0, 0, -LEAN]);
	const round = (r: number): THREE.Vector2[] =>
		Array.from({ length: 7 }, (_, i) => {
			const a = (i / 7) * PI * 2;
			return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r);
		});
	const bow = new T.Shape(round(0.4));
	bow.holes.push(new T.Path(round(0.2).reverse()));
	own.add(new T.ShapeGeometry(bow), { at: [0, -0.24, 0.05], col: c.gold });
	own.add(new T.ShapeGeometry(bow).rotateY(PI), { at: [0, -0.24, -0.05], col: c.gold });
	own.box(0.17, 1.3, 0.12, { at: [0, -1.9, 0], col: c.gold });
	for (const y of [-1.84, -1.56]) own.box(0.4, 0.16, 0.1, { at: [-0.2, y, 0], col: c.gold });
	const tag = p.sub([0, RING, -0.1], [0, 0, LEAN + 0.02]);
	const board: Corner2[] = [
		[-0.43, -1.94],
		[0.43, -1.94],
		[0.43, -0.62],
		[0, -0.16],
		[-0.43, -0.62]
	];
	tag.cut(board, 0.14, { col: c.tone });
	const home: Corner2[] = [
		[-0.25, -1.66],
		[0.25, -1.66],
		[0.25, -1.22],
		[0, -0.88],
		[-0.25, -1.22]
	];
	face(tag, T, home, { at: [0, 0, 0.08], col: c.white });
	p.add(new T.CircleGeometry(0.39, 8), { at: [-0.12, 0.39, 0.22], col: c.gold });
	p.add(new T.CircleGeometry(0.18, 6), { at: [-0.12, 0.39, 0.23], col: c.line });
};

export const CASH: Record<CashWhat | 'rent_deposit', SolidPicture> = {
	savings_account: { draw: branch, low: branchLow, move: held },
	cash: { draw: wallet, low: walletLow, move: held },
	rent_deposit: { draw: keyAndTag, low: keyAndTagLow, move: held }
};
