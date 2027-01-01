/** Investments in 3D (MA-503): what is owned of other people's businesses, and of metal. A share is an office tower; a fund
 * is many small companies in one basket; an account that holds others is a briefcase with a bar standing in it for each.
 * What every one of them says of its gain is in `gain.ts`. */
import type { InvestmentWhat } from '#lib/wealth/what.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { rounded, type Bench, type Corner2 } from '../bench.ts';
import { BARS, barsOf, levelOf } from '../gain.ts';
import type { Paints } from '../paints.ts';
import type { SolidPicture } from '../types.ts';
import {
	blocksLow,
	dressOf,
	firms,
	frame,
	mix,
	partedBox,
	SIDES,
	type Dress,
	type Firm,
	type Skin,
	type SolidInvestmentLook
} from './investment-parts.ts';
import { tower, towerLow } from './tower.ts';

export { MARKET_HALL } from './market-hall.ts';

const PI = Math.PI;

/* ---------- a fund: many companies in one basket ---------- */

const IN_BASKET: readonly Firm[] = [
	[-0.5, -0.22, 0.34, 0.72, 'flat', 'rust'],
	[-0.08, -0.34, 0.36, 1.08, 'spire', 'ochre'],
	[0.42, -0.26, 0.36, 0.8, 'flat', 'wall'],
	[-0.32, 0.26, 0.36, 0.46, 'gable', 'wall'],
	[0.14, 0.2, 0.34, 0.66, 'flat', 'ochre'],
	[0.54, 0.2, 0.3, 0.42, 'dome', 'rust']
];

function basket(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const { T } = o.s;
	const plain = o.plain ?? false;
	const sides = plain ? 10 : 14;
	const round = plain ? 4 : 5;
	const [foot, rim, high] = [0.66, 0.9, 0.68];
	const dark = mix(k.wicker, k.line, 0.12);
	p.drum(foot, foot * 1.02, 0.07, { sides, col: dark });
	p.drum(foot, rim, high, { at: [0, 0.05, 0], sides, col: dark });
	weaveRound(p, k, sides, plain ? 2 : k.down ? 3 : 4, (y) => foot + ((rim - foot) * y) / high);
	p.add(new T.TorusGeometry(rim + 0.005, 0.075, round, sides).rotateX(PI / 2), {
		at: [0, high + 0.03, 0],
		col: k.straw,
		top: k.white
	});
	/* The handle. */
	p.add(new T.TorusGeometry(0.9, 0.055, round, plain ? 9 : 14, PI), {
		at: [0, high, 0],
		scale: [1, 1.5, 1],
		col: k.wicker,
		top: k.straw
	});
	for (const side of SIDES) p.box(0.14, 0.2, 0.16, { at: [side * 0.9, high - 0.08, 0], col: dark });
	p.drum(0.84, 0.84, 0.03, { at: [0, high - 0.06, 0], sides, col: dark });
	firms(p, k, high + 0.02, plain, IN_BASKET);
}

/** Wicker: over one, under the next, and the other way in the row above. */
function weaveRound(p: Bench, k: Dress, sides: number, rows: number, wide: (y: number) => number): void {
	const top = mix(k.straw, k.white, 0.25);
	for (let row = 0; row < rows; row++) {
		const y = 0.1 + (row * 0.6) / rows;
		const far = wide(y + 0.02) * Math.cos(PI / sides);
		for (let i = 0; i < sides; i++) {
			if ((i + row) % 2 === 0) continue;
			const turn = ((i + 0.5) / sides) * PI * 2;
			p.box(far * 2 * Math.tan(PI / sides) * 1.04, 0.5 / rows, 0.05, {
				at: [Math.sin(turn) * far, y, Math.cos(turn) * far],
				turn: [0, turn, 0],
				col: k.straw,
				top
			});
		}
	}
}

function basketLow(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const wicker = { col: k.wicker, top: k.straw };
	p.drum(0.66, 0.9, 0.7, { sides: 6, ...wicker });
	p.add(new o.s.T.TorusGeometry(0.84, 0.08, 3, 5, PI), { at: [0, 0.68, 0.06], scale: [1, 1.6, 1], ...wicker });
	blocksLow(p, k, 0.7, [
		[-0.26, -0.1, 0.5, 0.92],
		[0.3, -0.06, 0.48, 0.62]
	]);
}

/* ---------- a British fund: the same in a wicker hamper, its lid open ---------- */

const IN_HAMPER: readonly Firm[] = [
	[-0.62, -0.18, 0.38, 0.66, 'flat', 'rust'],
	[-0.16, -0.22, 0.38, 0.98, 'spire', 'ochre'],
	[0.3, -0.18, 0.38, 0.74, 'flat', 'wall'],
	[0.7, -0.16, 0.32, 0.5, 'gable', 'ochre'],
	[-0.42, 0.22, 0.36, 0.4, 'gable', 'wall'],
	[0.04, 0.22, 0.34, 0.52, 'dome', 'rust'],
	[0.5, 0.24, 0.32, 0.34, 'flat', 'ochre']
];

function hamper(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const [w, d, high] = [1.9, 1.04, 0.64];
	const dark = mix(k.wicker, k.line, 0.12);
	const rim = { col: k.straw, top: k.white };
	p.box(w - 0.06, high, d - 0.06, { at: [0, 0.04, 0], col: dark });
	weave(p.sub([0, 0, d / 2 - 0.03]), k, w - 0.1, 9);
	for (const side of SIDES) {
		weave(p.sub([side * (w / 2 - 0.03), 0, 0], (side * PI) / 2), k, d - 0.1, 5);
		p.box(w + 0.06, 0.09, 0.1, { at: [0, high, side * (d / 2 - 0.03)], ...rim });
		p.box(0.1, 0.09, d, { at: [side * (w / 2 - 0.02), high, 0], ...rim });
	}
	/* The lid leans back, lined; two straps hang from the front. */
	const lid = p.sub([0, high + 0.06, -d / 2 + 0.02], [-0.2, 0, 0]);
	lid.box(w, 0.92, 0.08, { col: k.wicker });
	lid.box(w - 0.16, 0.76, 0.1, { at: [0, 0.08, 0.01], col: k.wash });
	lid.box(w + 0.05, 0.08, 0.14, { at: [0, 0.88, 0], ...rim });
	for (const side of SIDES) {
		lid.box(0.08, 0.92, 0.13, { at: [side * (w / 2 - 0.02), 0, 0], col: k.straw });
		p.box(0.13, 0.5, 0.05, { at: [side * 0.5, 0.24, d / 2 + 0.02], col: k.deep });
		p.box(0.2, 0.1, 0.06, { at: [side * 0.5, 0.32, d / 2 + 0.03], col: k.gold });
	}
	p.box(w - 0.14, 0.03, d - 0.14, { at: [0, high - 0.02, 0], col: dark });
	firms(p, k, high + 0.02, o.plain ?? false, IN_HAMPER);
}

/** One side of a hamper, four rows of wicker. */
function weave(p: Bench, k: Dress, wide: number, count: number): void {
	const top = mix(k.straw, k.white, 0.25);
	for (let row = 0; row < 4; row++)
		for (let i = 0; i < count; i++)
			if ((i + row) % 2)
				p.box((wide / count) * 1.02, 0.125, 0.05, {
					at: [((i + 0.5) / count - 0.5) * wide, 0.07 + row * 0.148, 0],
					col: k.straw,
					top
				});
}

function hamperLow(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	p.box(1.9, 0.66, 1, { col: k.wicker, top: k.straw });
	p.box(1.9, 0.9, 0.1, { at: [0, 0.62, -0.5], turn: [-0.2, 0, 0], col: k.wash });
	blocksLow(p, k, 0.66, [
		[-0.5, 0.1, 0.42, 0.56],
		[0, 0, 0.42, 0.9],
		[0.5, 0.1, 0.38, 0.48]
	]);
}

/* ---------- an index fund: the whole market on one tray ---------- */

const ON_TRAY: readonly Firm[] = [
	[-0.84, -0.1, 0.3, 0.56, 'flat', 'rust'],
	[-0.46, -0.16, 0.34, 1, 'gable', 'wall'],
	[-0.02, -0.16, 0.38, 1.34, 'spire', 'ochre'],
	[0.43, -0.16, 0.34, 1.16, 'flat', 'rust'],
	[0.84, -0.1, 0.3, 0.7, 'dome', 'wall'],
	[-0.62, 0.22, 0.28, 0.34, 'flat', 'ochre'],
	[0.2, 0.22, 0.3, 0.52, 'dome', 'wall'],
	[0.62, 0.22, 0.26, 0.3, 'flat', 'ochre']
];

function tray(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const [w, d] = [2.3, 0.96];
	const plate = (wide: number, deep: number, r: number): Corner2[] =>
		rounded(wide, deep, r, 3).map(([x, z]) => [x, z - deep / 2]);
	p.lay(plate(w - 0.2, d - 0.2, 0.2), 0.06, { col: k.line });
	p.lay(plate(w, d, 0.26), 0.07, { at: [0, 0.05, 0], col: k.rust, top: k.ochre });
	const col = k.white;
	for (const side of SIDES) {
		p.box(w - 0.4, 0.09, 0.07, { at: [0, 0.1, side * (d / 2 - 0.035)], col });
		p.box(0.07, 0.09, d - 0.42, { at: [side * (w / 2 - 0.035), 0.1, 0], col });
		for (const end of SIDES)
			p.box(0.3, 0.09, 0.07, {
				at: [side * (w / 2 - 0.13), 0.1, end * (d / 2 - 0.13)],
				turn: [0, (side * end * PI) / 4, 0],
				col
			});
		p.add(new o.s.T.TorusGeometry(0.2, 0.05, 5, 8, PI), {
			at: [side * (w / 2 - 0.02), 0.14, 0],
			turn: [0, PI / 2, 0],
			scale: [1, 1.15, 1],
			col: k.line
		});
	}
	firms(p, k, 0.12, o.plain ?? false, ON_TRAY);
}

function trayLow(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	p.box(2.3, 0.12, 0.96, { col: k.rust });
	blocksLow(p, k, 0.12, [
		[-0.66, 0, 0.4, 0.6, k.rust],
		[-0.18, 0, 0.42, 1.3, k.ochre],
		[0.3, 0, 0.4, 0.95, k.rust],
		[0.74, 0, 0.36, 0.5, k.ochre]
	]);
}

/* ---------- metal: bars of gold, or of silver ---------- */

interface Metal extends Required<Omit<Skin, 'glow'>> {
	/** The stamp on a bar. */
	mark: Skin['col'];
}
function metalOf(k: Dress, o: SolidInvestmentLook): Metal {
	const { s } = k;
	const amber = s.paint('c4');
	if (o.form === 'silver')
		return {
			col: mix(s.paint('stone', 'lit'), k.white, s.night ? 0.2 : 0.24),
			top: mix(s.paint('stone', 'pale'), k.white, 0.5),
			mark: s.paint('stone')
		};
	return s.night
		? { col: mix(k.gold, k.ochre, 0.6), top: mix(k.gold, k.ochre, 0.12), mark: amber }
		: { col: mix(k.gold, amber, 0.42), top: mix(k.gold, amber, 0.06), mark: amber };
}

/** One bar, its long side to the front. */
const [BAR_W, BAR_H, BAR_D] = [0.8, 0.37, 0.5];
/** Its four sides slope in as a cast bar's do. Its paper band is as wide as `green` of the room a band has; its two ends
 * are always bare metal. */
function ingot(p: Bench, k: Dress, metal: Metal, at: Vec3, green: number, marked: boolean): void {
	const slope = BAR_H * 0.36;
	const warp = (corner: { y: number; z: number }): void => {
		corner.z *= 1 - ((2 * slope * 0.8) / BAR_D) * (corner.y / BAR_H);
	};
	const own = p.sub(at);
	const half = BAR_W / 2;
	const end: Corner2[] = [
		[-half, 0],
		[half, 0],
		[half - slope, BAR_H],
		[-half + slope, BAR_H]
	];
	own.cut(end, BAR_D, { col: metal.col, top: metal.top, warp });
	const papered = green > 0.01;
	if (papered) {
		const room = BAR_W * 0.64;
		const over = 0.016;
		const from = room / 2 - room * green;
		const band: Corner2[] = [
			[from, 0],
			[room / 2, 0],
			[room / 2, BAR_H + over],
			[from, BAR_H + over]
		];
		own.cut(band, BAR_D + over * 2, { ...k.fresh, warp });
	}
	if (marked && green < 0.5)
		own.box(BAR_W * 0.26, BAR_H * 0.34, BAR_D * 0.9, {
			at: [papered ? -BAR_W * 0.2 : 0, BAR_H * 0.3, 0.02 + BAR_D * 0.02],
			col: metal.mark
		});
}

/** Three, two, one: from the top down, the bars in green paper are the part that rose. */
function bars(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const metal = metalOf(k, o);
	const foot = 0.14;
	p.box(2.66, 0.06, 1.3, { col: k.line });
	p.box(2.56, 0.08, 1.2, { at: [0, 0.06, 0], col: k.deep });
	let left = k.up * 6;
	for (const row of [2, 1, 0]) {
		const y = foot + row * BAR_H;
		for (let i = 2 - row; i >= 0; i--) {
			const green = Math.min(1, left);
			left -= green;
			const x = (i - (2 - row) / 2) * (BAR_W + 0.03);
			if (k.empty) {
				frame(p, k, { w: BAR_W, d: BAR_D, h: BAR_H - 0.02, at: [x, y, 0.26], thick: 0.03 });
				continue;
			}
			ingot(p, k, metal, [x, y, row === 2 ? 0 : 0.27], green, true);
			if (row < 2) ingot(p, k, metal, [x, y, -0.27], green, false);
		}
	}
	const high = 3 * BAR_H;
	if (k.down && !k.empty) frame(p, k, { w: BAR_W, d: BAR_D, h: high * k.down, at: [0, foot + high, 0], thick: 0.03 });
}

function barsLow(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const { col, top } = metalOf(k, o);
	[
		[0, 0.5, 0.5],
		[-0.56, 0, 0.54],
		[0.56, 0, 0.54]
	].forEach(([x = 0, y = 0, half = 0], i) => {
		const end: Corner2[] = [
			[-half, 0],
			[half, 0],
			[half - 0.15, 0.48],
			[-half + 0.15, 0.48]
		];
		p.cut(end, 0.8, { at: [x, y, 0], ...(k.up * 3 - i > 0.5 ? k.fresh : { col, top }) });
	});
}

/* ---------- an account that holds others: a leather briefcase, and a bar standing in it for each ---------- */

/** The case's rim, which the bars stand over, and where they stand in it. */
const RIM = 1.16;
const BARS_Z = -0.1;

function briefcase(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const count = barsOf(o);
	const apart = Math.min(0.42, 1.78 / count);
	const w = apart * 0.76;
	BARS.slice(0, count).forEach((tall, i) => {
		const x = (i - (count - 1) / 2) * apart;
		const h = tall * 1.06;
		if (k.empty) {
			frame(p, k, { w, d: 0.3, h, at: [x, RIM, BARS_Z], thick: 0.03 });
			return;
		}
		const col = barPaint(k, i);
		const skins = [{ col: mix(col, k.deep, 0.16), top: col }, k.fresh] as const;
		partedBox(p, [w, h + 0.3, 0.3], [x, RIM - 0.3, BARS_Z], levelOf(RIM + h, h, k.up), skins);
		if (k.down) frame(p, k, { w, d: 0.3, h: h * k.down, at: [x, RIM + h, BARS_Z], thick: 0.03 });
	});
	leatherCase(p, k);
}

function barPaint(k: Dress, i: number): Skin['col'] {
	if (k.blank) return i % 2 ? k.stone : k.white;
	return [k.ochre, k.white][i % 3] ?? k.gold;
}
const leather = (k: Dress): Skin => ({ col: k.rust, top: mix(k.ochre, k.white, 0.1) });

/** A boxed body, a flap that comes down over the front, two straps with brass buckles, and a handle. */
function leatherCase(p: Bench, k: Dress): void {
	const [w, d] = [2.1, 0.66];
	const front = d / 2;
	p.cut(rounded(w, RIM, 0.14, 2), d, { at: [0, 0.03, 0], bevel: 0.05, ...leather(k) });
	p.box(w - 0.3, 0.03, 0.42, { at: [0, RIM + 0.012, BARS_Z], col: k.line });
	const [edge, low] = [w / 2 + 0.02, w / 2 - 0.16];
	const flap: Corner2[] = [
		[edge, RIM + 0.05],
		[edge, 0.62],
		[low, 0.46],
		[-low, 0.46],
		[-edge, 0.62],
		[-edge, RIM + 0.05]
	];
	p.cut(flap, 0.08, { at: [0, 0.02, front], col: k.ochre, top: k.gold });
	p.box(w + 0.04, 0.05, 0.2, { at: [0, RIM + 0.03, front - 0.06], col: k.ochre, top: mix(k.gold, k.white, 0.15) });
	for (const side of SIDES) {
		const x = side * 0.58;
		p.box(0.2, 0.84, 0.05, { at: [x, 0.3, front + 0.05], col: k.deep });
		p.box(0.3, 0.2, 0.06, { at: [x, 0.42, front + 0.07], col: k.gold, top: k.white });
		p.box(0.12, 0.08, 0.07, { at: [x, 0.48, front + 0.08], col: k.deep });
		p.box(0.17, 0.11, 0.17, { at: [side * 0.34, RIM + 0.05, front - 0.06], col: k.gold });
	}
	p.add(new k.s.T.TorusGeometry(0.34, 0.06, 5, 9, PI), {
		at: [0, RIM + 0.06, front - 0.06],
		scale: [1, 0.86, 1],
		col: k.deep,
		top: k.rust
	});
}

function briefcaseLow(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	p.box(2.1, RIM, 0.66, leather(k));
	p.box(2.14, 0.66, 0.08, { at: [0, 0.52, 0.34], col: k.ochre });
	p.box(0.6, 0.3, 0.08, { at: [0, RIM, 0.26], col: k.deep });
	if (k.empty) return;
	for (const [x, h, col] of [
		[-0.56, 0.72, k.ochre],
		[0, 1.02, k.white],
		[0.56, 0.84, k.ochre]
	] as const)
		partedBox(p, [0.4, h, 0.3], [x, RIM, BARS_Z], levelOf(RIM + h, h, k.up), [
			{ col: k.blank ? k.stone : col },
			k.fresh
		]);
}

export const INVESTMENTS: Record<InvestmentWhat, SolidPicture> = {
	share: { draw: tower, low: towerLow },
	mutual_fund: { draw: basket, low: basketLow },
	oeic: { draw: hamper, low: hamperLow },
	etf: { draw: tray, low: trayLow },
	commodity: { draw: bars, low: barsLow },
	investment_account: { draw: briefcase, low: briefcaseLow }
};
