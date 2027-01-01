/** A share (MA-503): one company's office tower, its floors bands of glass right round it, and its price board on the
 * pavement beside it. Its form is the shape of its top: '', 'round', 'step', 'wedge' or 'twin'; with ' bare' after it the
 * board is left out, for the ones in a street of many. */
import type { Vec3 } from '#lib/world/types.ts';
import { rounded, strip, type Bench, type Corner2 } from '../bench.ts';
import { levelOf } from '../gain.ts';
import type { Paints } from '../paints.ts';
import {
	CORNERS,
	dressOf,
	frame,
	mix,
	parted,
	partedBox,
	partedCut,
	SIDES,
	type Dress,
	type Skin,
	type SolidInvestmentLook
} from './investment-parts.ts';

const PI = Math.PI;
/** How high every tower is, and where its floors begin, on a low stone foot. */
const HIGH = 2.36;
const FOOT = 0.26;

/** Where a form ends, for what stands on it. */
interface Top {
	w: number;
	d: number;
	x?: number;
	z?: number;
	/** How high a frame over it begins, where the roof is not level. */
	head?: number;
	mast?: boolean;
}
interface Form {
	build: (p: Bench, k: Dress, level: number) => void;
	/** The stone it stands on. */
	foot: readonly [w: number, d: number];
	top: Top;
}

/** A block of offices, `y0` to `y1`. */
interface Block {
	w: number;
	d: number;
	x?: number;
	z?: number;
	y0: number;
	y1: number;
	floors: number;
	/** How many sides a round one has. */
	sides?: number;
	paint?: 'ochre' | 'rust';
}

function block(p: Bench, k: Dress, level: number, o: Block): void {
	const { w, d, x = 0, z = 0, y0, y1, floors, sides, paint = 'ochre' } = o;
	const body = k[paint];
	const walls: Skin = k.blank
		? { col: mix(k.stone, k.pale, 0.35), top: k.stone }
		: { col: mix(body, k.deep, 0.35), top: body };
	const lay = (wide: number, deep: number, foot: number, high: number, skins: readonly [Skin, Skin]): void => {
		if (sides === undefined) partedBox(p, [wide, high, deep], [x, foot, z], level, skins);
		else
			parted(foot, high, level, skins, (from, h, skin) =>
				p.drum(wide / 2, wide / 2, h, { at: [x, from, z], sides, ...skin })
			);
	};
	lay(w, d, y0, y1 - y0, [walls, k.fresh]);
	const floor = (y1 - y0) / floors;
	for (let i = 0; i < floors; i++)
		lay(w + 0.02, d + 0.02, y0 + floor * (i + 0.25), floor * 0.5, [k.panes, k.freshPanes]);
}

/** The paint of a roof: green where the top floors are. A rise too small to fill a floor does not paint a whole roof. */
function roofOf(k: Dress, fresh: boolean) {
	return fresh && k.up >= 0.05 ? k.leafTop : k.blank ? k.stone : k.ochre;
}
/** A roof inside its parapet. */
function deck(p: Bench, k: Dress, [w, d]: readonly [number, number], [x, y, z]: Vec3, fresh: boolean): void {
	p.box(w + 0.07, 0.07, d + 0.07, { at: [x, y - 0.05, z], col: k.white });
	p.box(w - 0.07, 0.03, d - 0.07, { at: [x, y + 0.005, z], col: roofOf(k, fresh) });
}

/** Set back once, a mast on top. */
function setBack(p: Bench, k: Dress, level: number): void {
	block(p, k, level, { w: 0.92, d: 0.8, y0: FOOT, y1: 1.74, floors: 7 });
	block(p, k, level, { w: 0.66, d: 0.56, y0: 1.74, y1: HIGH, floors: 3 });
	for (const [x, z] of CORNERS) p.box(0.1, 1.5, 0.1, { at: [x * 0.43, 0.24, z * 0.37], col: k.white });
	deck(p, k, [0.92, 0.8], [0, 1.74, 0], level < 1.74);
	deck(p, k, [0.66, 0.56], [0, HIGH, 0], true);
}
/** A drum of glass. */
function round(p: Bench, k: Dress, level: number): void {
	block(p, k, level, { w: 1, d: 1, y0: FOOT, y1: HIGH, floors: 9, sides: 12, paint: 'rust' });
	p.drum(0.54, 0.54, 0.06, { at: [0, HIGH - 0.05, 0], col: k.white, sides: 12 });
	p.drum(0.46, 0.46, 0.03, { at: [0, HIGH + 0.005, 0], col: roofOf(k, true), sides: 12 });
}
/** Three steps, as the old exchanges had. */
function step(p: Bench, k: Dress, level: number): void {
	for (const [w, d, y0, y1] of [
		[1.1, 0.88, FOOT, 1.02],
		[0.84, 0.7, 1.02, 1.74],
		[0.56, 0.48, 1.74, HIGH]
	] as const) {
		block(p, k, level, { w, d, y0, y1, floors: 3 });
		deck(p, k, [w, d], [0, y1, 0], level < y1);
	}
}
/** Two slim slabs, one a little behind and higher. */
function twin(p: Bench, k: Dress, level: number): void {
	const lower = HIGH * 0.82;
	block(p, k, level, { w: 0.5, d: 0.62, x: -0.28, z: -0.1, y0: FOOT, y1: HIGH, floors: 9 });
	const own = levelOf(lower, lower, k.up);
	block(p, k, own, { w: 0.5, d: 0.62, x: 0.28, z: 0.1, y0: FOOT, y1: lower, floors: 7, paint: 'rust' });
	deck(p, k, [0.5, 0.62], [-0.28, HIGH, -0.1], true);
	deck(p, k, [0.5, 0.62], [0.28, lower, 0.1], true);
}
/** A roof that slopes, its bands of glass cut off under it. */
function wedge(p: Bench, k: Dress, level: number): void {
	const [half, d, fall] = [0.46, 0.7, 0.54];
	const at: Vec3 = [0, FOOT, 0];
	const body: Skin = k.blank ? { col: k.stone, top: k.stone } : { col: mix(k.rust, k.deep, 0.3), top: k.ochre };
	const side: Corner2[] = [
		[-half, 0],
		[half, 0],
		[half, HIGH - FOOT - fall],
		[-half, HIGH - FOOT]
	];
	partedCut(p, side, d, at, level, [body, k.fresh]);
	/** How far to the right a band may go at a height, so that it stays clear of the roof. */
	const reach = (y: number): number => Math.min(half + 0.01, ((HIGH - FOOT - fall / 2 - 0.06 - y) * half * 2) / fall);
	for (let i = 0; i < 8; i++) {
		const [low, high] = [0.1 + i * 0.235, 0.215 + i * 0.235];
		const band: Corner2[] = [
			[-half - 0.01, low],
			[reach(low), low],
			[reach(high), high],
			[-half - 0.01, high]
		];
		partedCut(p, band, d + 0.02, at, level, [k.panes, k.freshPanes]);
	}
}

const PLAIN: Form = { build: setBack, foot: [1.08, 0.96], top: { w: 0.66, d: 0.56, mast: true } };
const FORMS: Partial<Record<string, Form>> = {
	round: { build: round, foot: [1.12, 1.06], top: { w: 0.7, d: 0.7 } },
	step: { build: step, foot: [1.22, 1.02], top: { w: 0.56, d: 0.48, mast: true } },
	wedge: { build: wedge, foot: [1.06, 0.88], top: { w: 0.92, d: 0.7, head: HIGH - 0.27 } },
	twin: { build: twin, foot: [1.18, 0.96], top: { w: 0.5, d: 0.62, x: -0.28, z: -0.1 } }
};

/** Its form, and whether its price board is left out. */
function formOf(form = ''): { name: string; bare: boolean } {
	return { name: form.replace(/ ?bare$/, ''), bare: form.endsWith(' bare') };
}

export function tower(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const { name, bare } = formOf(o.form);
	const own = bare ? p : p.sub([-0.28, 0, 0]);
	if (k.empty) {
		frame(own, k, { w: 0.92, d: 0.8, h: HIGH, at: [0, 0.05, 0], thick: 0.045 });
		own.box(1.12, 0.05, 1, { col: k.white });
	} else offices(own, k, FORMS[name] ?? PLAIN, o.plain ?? false);
	if (!bare) board(p.sub([0.6, 0, 0.62], -0.14), k);
}

function offices(p: Bench, k: Dress, { build, foot: [w, d], top }: Form, plain: boolean): void {
	const level = levelOf(HIGH, HIGH, k.up);
	build(p, k, level);
	p.box(w + 0.14, 0.05, d + 0.14, { col: k.wash });
	partedBox(p, [w, 0.22, d], [0, 0.05, 0], level, [{ col: k.white }, { col: k.leaf }]);
	/* The way in, under a canopy. */
	p.box(0.42, 0.2, 0.05, { at: [0, 0.05, d / 2], ...k.panes });
	p.box(0.6, 0.045, 0.24, { at: [0, 0.26, d / 2 + 0.06], col: k.blank ? k.stone : k.ochre });
	if (k.down) {
		const at: Vec3 = [top.x ?? 0, top.head ?? HIGH, top.z ?? 0];
		frame(p, k, { w: top.w, d: top.d, h: HIGH * k.down, at, thick: 0.04 });
	} else if (top.mast && !plain) {
		p.box(0.26, 0.1, 0.22, { at: [0, HIGH, 0], col: k.white });
		p.drum(0.028, 0.014, 0.4, { at: [0, HIGH + 0.1, 0], col: k.steel, sides: 5 });
		p.ball(0.045, { at: [0, HIGH + 0.51, 0], fine: 0, col: k.gold, glow: true });
	}
}

/* ---------- the price board ---------- */

const [WIDE, TALL] = [0.94, 0.62];
/** The way the price has gone, in parts of the board: one that ends level with where it began when nobody says. */
const SAME: readonly Corner2[] = [
	[-0.8, 0.46],
	[-0.42, 0.68],
	[-0.06, 0.3],
	[0.34, 0.62],
	[0.8, 0.46]
];
const ROSE: readonly Corner2[] = [
	[-0.8, 0.2],
	[-0.34, 0.46],
	[-0.02, 0.32],
	[0.52, 0.72]
];
const FELL: readonly Corner2[] = [
	[-0.8, 0.82],
	[-0.34, 0.5],
	[-0.02, 0.64],
	[0.52, 0.28]
];

/** A dark screen on two posts, and the way the price has gone; nothing on it when no gain is on record. */
function board(stand: Bench, k: Dress): void {
	const { s } = k;
	for (const side of SIDES) stand.box(0.06, 0.56, 0.06, { at: [side * 0.34, 0, -0.02], col: k.steel });
	stand.box(0.9, 0.04, 0.26, { at: [0, 0, -0.02], col: k.wash });
	const p = stand.sub([0, 0.54, 0]);
	p.cut(rounded(WIDE + 0.1, TALL + 0.1, 0.05, 1), 0.07, { at: [0, -0.05, 0], col: k.blank ? k.stone : k.white });
	p.box(WIDE, TALL, 0.09, { col: k.blank ? mix(k.ink, k.pale, 0.4) : k.ink });
	if (k.blank) {
		p.box(WIDE * 0.5, 0.05, 0.11, { at: [0, TALL * 0.47, 0], col: k.stone });
		return;
	}
	const drawn = (way: readonly Corner2[]): Corner2[] => way.map(([x, y]) => [(x * WIDE) / 2, y * TALL]);
	const thick = 0.075;
	if (!k.known) {
		p.cut(strip(drawn(SAME), thick), 0.12, { at: [0, -0.04, 0], col: k.gold, glow: true });
		return;
	}
	const fell = k.down > 0;
	const up = s.night ? k.freshPanes.col : mix(k.leafTop, k.white, 0.35);
	const col = fell ? (s.night ? k.coral : s.paint('c1', 'lit')) : up;
	const way = drawn(fell ? FELL : ROSE);
	p.cut(strip(way, thick), 0.12, { at: [0, -thick / 2, 0], col, glow: true });
	arrow(p, way.at(-1) ?? [0, 0], fell ? -1 : 1, col);
}
function arrow(p: Bench, [x, y]: Corner2, way: 1 | -1, col: Skin['col']): void {
	const long = TALL * 0.3;
	const head: Corner2[] = [
		[x + long * 0.72, y + way * long * 0.62],
		[x - long * 0.42, y + way * long * 0.42],
		[x + long * 0.3, y - way * long * 0.52]
	];
	p.cut(head, 0.12, { col, glow: true });
}

/* ---------- in a street of many: the same shapes, a third of the work ---------- */

/** Bands of glass round a plan of four sides or more, `count` of them between two heights. */
type Bands = (w: number, d: number, y0: number, y1: number, count: number, sides?: number) => void;

export function towerLow(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const tiny = o.tiny ?? false;
	const name = tiny ? '' : formOf(o.form).name;
	if (k.empty) {
		for (const side of SIDES) p.box(0.08, HIGH, 0.08, { at: [side * 0.44, 0, 0], col: k.steel });
		p.box(0.95, 0.08, 0.08, { at: [0, HIGH - 0.08, 0], col: k.steel });
		return;
	}
	const level = levelOf(HIGH, HIGH, k.up);
	const body = name === 'round' || name === 'wedge' ? k.rust : k.ochre;
	const walls: Skin = k.blank ? { col: k.stone, top: k.white } : { col: mix(body, k.deep, 0.3), top: k.ochre };
	const skins = [walls, k.fresh] as const;
	const bands: Bands = (w, d, y0, y1, count, sides = 4) => {
		const many = tiny ? 1 : count;
		for (let i = 0; i < many; i++) {
			const foot = y0 + ((y1 - y0) * (i + 0.5)) / many - 0.085;
			bandLow(p, k, { w, d, foot, sides, fresh: foot + 0.08 > level });
		}
	};
	switch (name) {
		case 'round':
			parted(0, HIGH, level, skins, (foot, h, skin) => p.drum(0.5, 0.5, h, { at: [0, foot, 0], sides: 7, ...skin }));
			bands(1, 1, 0.2, HIGH, 4, 7);
			break;
		case 'step':
			partedBox(p, [1.1, 1.3, 0.88], [0, 0, 0], level, skins);
			partedBox(p, [0.68, HIGH - 1.3, 0.58], [0, 1.3, 0], level, skins);
			bands(1.1, 0.88, 0.2, 1.3, 3);
			bands(0.68, 0.58, 1.3, HIGH, 3);
			break;
		case 'wedge': {
			const side: Corner2[] = [
				[-0.46, 0],
				[0.46, 0],
				[0.46, HIGH - 0.54],
				[-0.46, HIGH]
			];
			partedCut(p, side, 0.7, [0, 0, 0], level, skins);
			bands(0.92, 0.7, 0.2, HIGH - 0.6, 4);
			break;
		}
		default:
			partedBox(p, [0.92, HIGH, 0.8], [0, 0, 0], level, skins);
			bands(0.92, 0.8, 0.2, HIGH, 6);
			if (!tiny) {
				p.box(1, 0.07, 0.88, { at: [0, HIGH - 0.05, 0], col: k.white });
				p.box(0.84, 0.03, 0.72, { at: [0, HIGH + 0.01, 0], col: k.blank ? k.white : roofOf(k, true) });
			}
	}
	if (k.down && tiny) p.box(0.1, HIGH * k.down, 0.1, { at: [0, HIGH, 0], col: k.steel });
	else if (k.down) {
		for (const side of SIDES) p.box(0.06, HIGH * k.down, 0.06, { at: [side * 0.3, HIGH, 0], col: k.steel });
		p.box(0.66, 0.05, 0.06, { at: [0, HIGH * (1 + k.down) - 0.05, 0], col: k.steel });
	}
}

function bandLow(p: Bench, k: Dress, o: { w: number; d: number; foot: number; sides: number; fresh: boolean }): void {
	const { w, d, foot, sides, fresh } = o;
	const square = sides === 4;
	const r = square ? Math.SQRT1_2 : 0.5;
	const ring = new k.s.T.CylinderGeometry(r, r, 0.17, sides, 1, true).rotateY(square ? PI / 4 : 0);
	p.add(ring.translate(0, 0.085, 0), {
		at: [0, foot, 0],
		scale: [w + 0.025, 1, d + 0.025],
		...(fresh ? k.freshPanes : k.panes)
	});
}
