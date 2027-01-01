/** Investments drawn flat (MA-503): the same tower, baskets, bars and briefcase as in 3D (`solid/investments.ts`). */
import type { InvestmentWhat } from '#lib/wealth/what.ts';
import type { Corner2 } from '../bench.ts';
import { BARS, barsOf, levelOf } from '../gain.ts';
import type { PicPen } from '../pen.ts';
import type { Flat } from '../types.ts';
import {
	area,
	boxed,
	cage,
	caged,
	huesOf,
	office,
	outline,
	parted,
	roomy,
	short,
	type FlatInvestment,
	type Hues,
	type Office,
	type Roof
} from './investment-parts.ts';

export { FLAT_MARKET_HALL } from './market-hall.ts';

/* ---------- a share: an office tower and its price board ---------- */

const tower: FlatInvestment = (f, o, wide) => {
	const c = huesOf(f, o, wide);
	const { small } = f;
	const high = small ? 94 : 86;
	const level = levelOf(high, high, c.up);
	if (c.empty) {
		f.line(c.steel, 'M-36 0V-88H6V0M-36 -60H6M-36 -30H6M-15 0V-88', small ? 5 : 3);
		screen(f, c, small ? [2, 8, 42, 30] : [8, 18, 36, 30]);
		return;
	}
	if (small) {
		const whole: Office = { x: -32, w: 40, side: 12, h: high, floors: 4, level, glass: 0.54 };
		office(f, c, whole);
		caged(f, c, whole, high * c.down);
		screen(f, c, [0, 9, 44, 33]);
		return;
	}
	area(f, f.c('tone-wash'), [
		[-48, 4],
		[-34, 0],
		[50, 0],
		[38, 6]
	]);
	if (!c.down) {
		f.line(c.steel, `M-10 -${String(high)}v-9`, 2.2);
		f.oval('gold', -10, -high - 11, 2.4);
	}
	const upper: Office = { x: -20, w: 27, side: 9, y: 62, h: high - 62, floors: 2, level, glass: 0.54 };
	office(f, c, upper);
	caged(f, c, upper, high * c.down);
	area(f, c.white, [
		[-29, 62],
		[15, 62],
		[3, 66.5],
		[-41, 66.5]
	]);
	office(f, c, { x: -28, w: 42, side: 13, y: 7, h: 55, floors: 6, level, glass: 0.54, top: c.white });
	groundFloor(f, c);
	for (const x of [14, 40]) f.line(c.steel, `M${String(x)} 0V-20`, 3);
	screen(f, c, [6, 18, 42, 29]);
};
/** Its white corners and foot, and the way in under a canopy. */
function groundFloor(f: PicPen, c: Hues): void {
	for (const x of [-28, 10.5]) f.rect('white', x, -62, 3.5, 56);
	f.rect('white', -31, -8, 49, 8);
	area(f, c.white, [
		[-31, 0],
		[-31, 8],
		[-44, 12],
		[-44, 4]
	]);
	f.rect(c.pane, -15, -9, 14, 9);
	f.rect(c.blank ? c.stone : c.rust, -18, -12, 20, 3, 1);
}

/** The way the price has gone, in parts of the board: one that ends level with where it began when nobody says. */
const SAME: readonly Corner2[] = [
	[0.1, 0.46],
	[0.29, 0.68],
	[0.47, 0.3],
	[0.67, 0.62],
	[0.9, 0.46]
];
const ROSE: readonly Corner2[] = [
	[0.12, 0.22],
	[0.36, 0.5],
	[0.54, 0.36],
	[0.84, 0.74]
];
const FELL: readonly Corner2[] = [
	[0.12, 0.8],
	[0.36, 0.48],
	[0.54, 0.62],
	[0.84, 0.26]
];

function screen(f: PicPen, c: Hues, [x, y, w, h]: readonly [number, number, number, number]): void {
	const { small } = f;
	const edge = small ? 4 : 2.5;
	f.rect(c.blank ? c.blind : 'white', x - edge, -y - h - edge, w + edge * 2, h + edge * 2, edge + 1);
	f.rect(c.blank ? f.mix('ink', 'tone-pale', 0.45) : 'ink', x, -y - h, w, h, 1.5);
	if (c.blank) {
		f.line(c.stone, `M${short(x + w * 0.28)} ${short(-y - h / 2)}h${short(w * 0.44)}`, small ? 5 : 3);
		return;
	}
	const along = (way: readonly Corner2[]): string =>
		`M${way.map(([a, b]) => `${short(x + a * w)} ${short(-y - b * h)}`).join('L')}`;
	if (!c.known) {
		f.line('gold', along(SAME), small ? 5 : 3);
		return;
	}
	const fell = c.down > 0;
	const way = fell ? FELL : ROSE;
	const [endX, endY] = way.at(-1) ?? [0, 0];
	const head = w * (small ? 0.2 : 0.16);
	const [tipX, tipY] = [x + endX * w, short(-y - endY * h)];
	const arrow = `M${short(tipX - head)} ${tipY}H${short(tipX)}v${short(fell ? -head : head)}`;
	f.line(fell ? f.c('c1-lit') : f.mix('leaf', 'white', 0.5), along(way) + arrow, small ? 5.5 : 3.4);
}

/* ---------- funds: many companies in one basket, hamper or tray ---------- */

/** Where it stands, its width and height, its floors, its roof and its paint. */
type Firm = readonly [x: number, w: number, h: number, floors: number, roof: Roof, paint: 'rust' | 'ochre' | 'wall'];

function firms(f: PicPen, c: Hues, y: number, all: readonly Firm[]): void {
	for (const [x, w, h, floors, roof, paint] of all) {
		const level = levelOf(y + h, h, c.up);
		const windows = f.small && w < 18 ? 1 : 2;
		const firm: Office = {
			x,
			w,
			y,
			h,
			side: f.small ? 4 : 3.5,
			floors,
			level,
			roof,
			body: c[paint],
			glass: 0.56,
			windows
		};
		office(f, c, firm);
		caged(f, c, firm, h * c.down);
	}
}

/** Wicker: over one, under the next, the lit side in one shape and the rest in another. `wide` is half its width at a
 * height. */
function weave(
	f: PicPen,
	c: Hues,
	o: { from: number; to: number; rows: number; count: number; wide: (y: number) => number }
): void {
	const { from, to, rows, count, wide } = o;
	const high = (to - from) / rows;
	const [lit, rest]: [Corner2[][], Corner2[][]] = [[], []];
	for (let row = 0; row < rows; row++) {
		const low = from + high * (row + 0.06);
		const top = low + high * 0.88;
		const at = (y: number, i: number): Corner2 => [wide(y) * ((2 * i) / count - 1), y];
		for (let i = row % 2; i < count; i += 2)
			(i < count * 0.4 ? lit : rest).push([at(low, i), at(low, i + 1), at(top, i + 1), at(top, i)]);
	}
	f.path(f.mix(c.straw, 'white', 0.3), lit.map(outline).join(''));
	f.path(c.straw, rest.map(outline).join(''));
}

const IN_BASKET: readonly Firm[] = [
	[-31, 13, 24, 3, 'flat', 'rust'],
	[-13, 14, 32, 4, 'spire', 'ochre'],
	[6, 14, 29, 3, 'flat', 'wall'],
	[23, 11, 15, 2, 'dome', 'rust'],
	[-22, 13, 12, 2, 'gable', 'wall'],
	[-1, 13, 16, 2, 'flat', 'ochre'],
	[15, 11, 9, 1, 'flat', 'wall']
];
const IN_BASKET_SMALL: readonly Firm[] = [
	[-32, 20, 30, 2, 'flat', 'rust'],
	[13, 19, 24, 2, 'flat', 'wall'],
	[-11, 23, 46, 3, 'flat', 'ochre']
];

const basket: Flat = (f, o) => {
	const c = huesOf(f, o);
	const { small } = f;
	const rim = small ? 36 : 34;
	const top = small ? 112 : 114;
	const at = String(rim);
	f.line(c.wicker, `M-40 -${at}C-40 -${String(top)} 40 -${String(top)} 40 -${at}`, small ? 7 : 5);
	if (!small) f.line(f.mix(c.straw, 'white', 0.3), `M-41 -${at}C-41 -115 39 -115 39 -${at}`, 1.6);
	firms(f, c, rim, small ? IN_BASKET_SMALL : IN_BASKET);
	area(f, c.wicker, [
		[-30, 0],
		[30, 0],
		[43, rim],
		[-43, rim]
	]);
	const wide = (y: number): number => 30 + (y / rim) * 13;
	weave(f, c, { from: small ? 3 : 2, to: rim - 2, rows: small ? 3 : 4, count: small ? 6 : 10, wide });
	f.rect(f.mix(c.straw, 'white', 0.45), -47, -rim - 4, 94, small ? 9 : 7, 4);
};

const IN_HAMPER: readonly Firm[] = [
	[-35, 14, 22, 3, 'flat', 'rust'],
	[-15, 15, 36, 4, 'spire', 'ochre'],
	[5, 14, 27, 3, 'flat', 'wall'],
	[24, 12, 17, 2, 'gable', 'ochre'],
	[-25, 13, 11, 2, 'gable', 'wall'],
	[-5, 13, 16, 2, 'dome', 'rust'],
	[14, 12, 9, 1, 'flat', 'ochre']
];
const IN_HAMPER_SMALL: readonly Firm[] = [
	[-35, 21, 31, 2, 'flat', 'rust'],
	[14, 20, 25, 2, 'flat', 'wall'],
	[-12, 24, 44, 3, 'flat', 'ochre']
];

const hamper: Flat = (f, o) => {
	const c = huesOf(f, o);
	const { small } = f;
	const [rim, lid] = small ? [36, 84] : [33, 80];
	const edge = f.mix(c.straw, 'white', 0.45);
	area(f, c.wicker, [
		[-46, rim],
		[46, rim],
		[43, lid],
		[-43, lid]
	]);
	area(f, small || c.blank ? f.mix(c.wicker, 'tone-pale', 0.45) : f.c('tone-wash'), [
		[-39, rim],
		[39, rim],
		[37, lid - 7],
		[-37, lid - 7]
	]);
	f.rect(edge, -46, -lid - 2, 92, small ? 7 : 5, 2.5);
	firms(f, c, rim, small ? IN_HAMPER_SMALL : IN_HAMPER);
	f.rect(c.wicker, -46, -rim, 92, rim, 1.5);
	weave(f, c, { from: 2, to: rim - 3, rows: small ? 3 : 4, count: small ? 7 : 12, wide: () => 45 });
	f.rect(edge, -49, -rim - 3, 98, small ? 8 : 6, 3);
	for (const x of [-25, 25]) {
		f.rect(c.deep, x - 3.5, -rim + 2, 7, rim * 0.66);
		f.rect('gold', x - 6, -rim * 0.5, 12, small ? 7 : 5, 1.5);
	}
};

const ON_TRAY: readonly Firm[] = [
	[-33, 11, 26, 3, 'flat', 'rust'],
	[-20, 13, 44, 4, 'gable', 'wall'],
	[-4, 14, 62, 6, 'spire', 'ochre'],
	[14, 13, 52, 5, 'flat', 'rust'],
	[29, 10, 30, 3, 'dome', 'wall'],
	[-27, 11, 14, 2, 'flat', 'ochre'],
	[5, 11, 21, 2, 'dome', 'wall'],
	[22, 10, 12, 1, 'flat', 'ochre']
];
const ON_TRAY_SMALL: readonly Firm[] = [
	[-34, 15, 26, 2, 'flat', 'rust'],
	[-18, 17, 46, 3, 'flat', 'wall'],
	[1, 18, 76, 4, 'flat', 'ochre'],
	[21, 14, 40, 2, 'flat', 'rust']
];

/** A whole skyline on one tray, seen from a little above: a rim, and a handle standing at each end. */
const tray: FlatInvestment = (f, o, wide) => {
	const c = huesOf(f, o, wide);
	const { small } = f;
	area(f, small ? c.ochre : c.white, [
		[-42, 24],
		[42, 24],
		[50, 5],
		[-50, 5]
	]);
	if (!small)
		area(f, c.ochre, [
			[-39, 22],
			[39, 22],
			[45.5, 8],
			[-45.5, 8]
		]);
	for (const handle of ['M-42 -21C-43 -35 -50 -28 -48.5 -9', 'M42 -21C43 -35 50 -28 48.5 -9'])
		f.line(c.line, handle, small ? 5 : 3.4);
	firms(f, c, small ? 13 : 12, small ? ON_TRAY_SMALL : ON_TRAY);
	f.rect(c.rust, -50, -6, 100, 6, 1.5);
};

/* ---------- metal ---------- */

function metalOf(f: PicPen, o: { form?: string | undefined }) {
	return o.form === 'silver'
		? {
				front: f.mix('stone-lit', 'white', f.night ? 0.3 : 0.38),
				side: f.mix('stone-pale', 'white', 0.62),
				edge: f.c('stone')
			}
		: {
				front: f.night ? f.c('gold') : f.mix('gold', 'c4', 0.12),
				side: f.mix('gold', 'white', 0.5),
				edge: f.c('c4')
			};
}

interface Ingot {
	x: number;
	y: number;
	w: number;
	h: number;
	/** How much of the room for a paper band is green. */
	green: number;
}
/** How far a bar's ends slope in. */
const slopeOf = (h: number): number => h * 0.36;

function ingot(f: PicPen, c: Hues, metal: ReturnType<typeof metalOf>, { x, y, w, h, green }: Ingot): void {
	const slope = slopeOf(h);
	/** How far its end goes back, to the left and up. */
	const back = ([a, b]: Corner2): Corner2 => [a - w * 0.153, b + w * 0.0714];
	const [low, left, right]: [Corner2, Corner2, Corner2] = [
		[x, y],
		[x + slope, y + h],
		[x + w - slope, y + h]
	];
	area(f, metal.side, [low, left, back(left), back(low)]);
	area(f, metal.front, [low, [x + w, y], right, left]);
	area(f, f.mix(metal.side, 'white', 0.3), [left, right, back(right), back(left)]);
	const papered = green > 0.01;
	if (papered) {
		const room = w * 0.6;
		const from = x + w * 0.2 + room * (1 - green);
		const to = from + room * green;
		f.rect(c.leaf, from, -y - h, room * green, h);
		area(f, c.leafTop, [[from, y + h], [to, y + h], back([to, y + h]), back([from, y + h])]);
	}
	if (green < 0.5) f.rect(metal.edge, x + w * (papered ? 0.2 : 0.36), -y - h * 0.66, w * 0.27, h * 0.3, 1);
	f.line(metal.edge, `M${short(x)} ${short(-y)}h${short(w)}`, f.small ? 3 : 1.6);
}

/** Bars in a pyramid: from the top down, the ones in green paper are the part that rose. */
const bars: FlatInvestment = (f, o, wide) => {
	const c = huesOf(f, o, wide);
	const { small } = f;
	const [rows, w, h, foot] = small ? [2, 46, 29, 7] : [3, 30.5, 19, 8];
	f.rect(c.line, -50, -foot, 100, foot, 2);
	if (!small) f.rect(c.deep, -48, -foot, 96, 4, 1);
	let left = c.up * (small ? 3 : 6);
	const all: Ingot[] = [];
	for (let row = rows - 1; row >= 0; row--)
		for (let i = rows - row - 1; i >= 0; i--) {
			const green = Math.min(1, left);
			left -= green;
			all.push({ x: (i - (rows - row - 1) / 2) * (w + 1.5) - w / 2 + 2, y: foot + row * h, w, h, green });
		}
	if (c.empty) {
		const slope = slopeOf(h);
		const ends = `h${String(w)}l-${short(slope)} -${String(h)}h-${short(w - slope * 2)}z`;
		for (const { x, y } of all) f.path(null, `M${short(x)} ${short(-y)}${ends}`, c.steel, small ? 4 : 2);
		return;
	}
	const metal = metalOf(f, o);
	for (const bar of all.reverse()) ingot(f, c, metal, bar);
	if (c.down) cage(f, c, [-w / 2 + 6, foot + rows * h + 2, w - 10, rows * h * c.down]);
};

/* ---------- an account that holds others: a briefcase, and a bar standing in it for each ---------- */

const briefcase: FlatInvestment = (f, o, wide) => {
	const c = huesOf(f, o, wide);
	const { small } = f;
	const rim = small ? 52 : 50;
	heldBars(f, c, rim, small ? [0.66, 1, 0.8] : BARS.slice(0, barsOf(o)));
	if (small) {
		f.rect(c.rust, -50, -rim, 100, rim, 9);
		f.path(c.ochre, 'M-50 -53H50V-29.1L42 -20.8H-42L-50 -29.1Z');
	} else {
		f.path(f.mix(c.ochre, 'white', 0.2), 'M-44 -49L-49 -51Q-50 -50 -50 -44V-9Q-50 -5 -46 -4L-40 0Z');
		f.rect(c.rust, -44, -rim, 94, rim, 7);
		f.path(c.ochre, 'M-45 -51H50V-28L42 -20H-36L-45 -28Z');
		f.rect(f.mix(c.ochre, 'white', 0.35), -45, -rim - 2, 95, 3.6, 1.5);
	}
	const middle = small ? 0 : 3;
	for (const x of small ? [-28, 28] : [middle - 25.76, middle + 25.76]) {
		f.rect(c.deep, x - 4.5, -rim + 2, 9, rim * 0.72, 1);
		if (small) f.rect('gold', x - 8, -rim * 0.55, 16, 13, 2);
		else {
			f.rect('gold', x - 7, -rim * 0.55, 14, 10, 2);
			f.rect(c.deep, x - 2.6, -rim * 0.55 + 3.2, 5.2, 3.6, 0.8);
		}
	}
	const [a, b] = [short(middle - 15), short(middle + 15)];
	const [low, high] = [String(rim + 1), String(rim + 18)];
	f.line(c.deep, `M${a} -${low}C${a} -${high} ${b} -${high} ${b} -${low}`, small ? 7 : 5);
};

function heldBars(f: PicPen, c: Hues, rim: number, tall: readonly number[]): void {
	const { small } = f;
	const count = tall.length;
	const apart = Math.min(small ? 24 : 18, 78 / count);
	const w = apart * (small ? 0.76 : 0.72);
	const side = small ? 0 : w * 0.22;
	const second = small ? c.blind : f.night ? c.wall : c.white;
	const paints = c.blank ? [c.white, c.stone] : [c.ochre, second, c.gold];
	tall.forEach((part, i) => {
		const x = (i - (count - 1) / 2) * apart - w / 2 + (small ? 0 : 1);
		const h = part * (small ? 46 : 43);
		if (c.empty) {
			cage(f, c, [x, rim, w, h]);
			return;
		}
		const top = rim + h;
		const level = levelOf(top, h, c.up);
		const col = paints[i % paints.length] ?? c.ochre;
		parted(f, boxed(x, rim - 4, w, h + 4), level, f.mix(col, 'tone-deep', small ? 0 : 0.1), c.leaf);
		if (side) {
			const edge: Corner2[] = [
				[x, rim - 4],
				[x, top],
				[x - side, top + side * 0.4],
				[x - side, rim - 4]
			];
			parted(f, edge, level, f.mix(col, 'white', 0.3), c.leafTop);
			area(f, c.up ? c.leafTop : f.mix(col, 'white', 0.45), [
				[x, top],
				[x + w, top],
				[x + w - side, top + side * 0.4],
				[x - side, top + side * 0.4]
			]);
		}
		if (c.down) cage(f, c, [x - side * 0.5, top, w, h * c.down]);
	});
}

export const INVESTMENTS: Record<InvestmentWhat, Flat> = {
	share: roomy(tower, 94),
	mutual_fund: basket,
	oeic: hamper,
	etf: roomy(tray, 90),
	commodity: roomy(bars, 72),
	investment_account: roomy(briefcase, 96)
};
