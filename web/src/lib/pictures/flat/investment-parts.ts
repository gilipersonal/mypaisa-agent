/** What the flat pictures of investments are drawn with (MA-503): the 3D ones' colours, an office that turns green at the
 * height its gain began, and the frame of what it fell by. They are seen a little from the left, as the 3D ones are, so the
 * left side is lit. Heights count up from the feet. */
import type { Corner2 } from '../bench.ts';
import { gainOf, half, type InvestmentLook } from '../gain.ts';
import type { PicPen } from '../pen.ts';
import type { Flat } from '../types.ts';

type Hex = `#${string}`;

/** `wide` is how much thicker a line is drawn inside a picture made smaller, so that it comes out the same. */
export type FlatInvestment = (f: PicPen, o: InvestmentLook, wide: number) => void;

/** All of it smaller by one measure where a frame over its roof would not fit its box, so that the frame is still true to
 * the height under it; on an island it has no box, and keeps the size that says its amount. `top` is how high the picture
 * is without one. */
export function roomy(draw: FlatInvestment, top: number): Flat {
	return (f, o: InvestmentLook) => {
		const { down, empty } = gainOf(o);
		const k = empty ? 1 : Math.min(1, 99 / (top * (1 + down)));
		if (!down || o.free || k > 0.995) draw(f, o, 1);
		else
			f.group(`scale(${String(Math.round(k * 1000) / 1000)})`, () => {
				draw(f, o, 1 / k);
			});
	};
}

export function huesOf(f: PicPen, o: InvestmentLook, wide = 1) {
	const { night } = f;
	const ochre = f.mix('tone', 'gold', night ? 0.3 : 0.62);
	const line = f.c('tone-dark');
	const white = f.c('white');
	const leaf = night ? f.mix('c3', 'white', 0.08) : f.mix('leaf', 'c3', 0.35);
	const straw = night ? f.mix('c4-pale', 'sand', 0.3) : f.mix('sand', 'c4-lit', 0.22);
	const stone = f.mix('cream', 'tone-pale', 0.35);
	const blind = f.mix('tone-pale', 'tone-lit', 0.45);
	const gain = gainOf(o);
	return {
		...gain,
		wide,
		ochre,
		line,
		white,
		leaf,
		stone,
		straw,
		deep: f.mix('tone', 'tone-dark', 0.45),
		rust: night ? f.mix('tone', 'c1', 0.2) : f.mix('tone', ochre, 0.2),
		/** The pale one among the companies. */
		wall: gain.blank ? stone : night ? f.mix('cream', 'c2', 0.42) : f.mix('cream', 'tone-pale', 0.3),
		pane: gain.blank ? blind : f.c('glass'),
		blind,
		steel: night ? f.c('tone-pale') : line,
		gold: f.c('gold'),
		leafTop: f.mix(leaf, 'white', 0.24),
		leafPane: f.mix(leaf, 'white', 0.62),
		wicker: f.mix(straw, 'c4', 0.5)
	};
}
export type Hues = ReturnType<typeof huesOf>;

/* ---------- lines and areas ---------- */

/** One decimal is finer than a phone can show. */
export const short = (v: number): string => String(Math.round(v * 10) / 10);

/** An outline as a path. */
export const outline = (corners: readonly Corner2[]): string =>
	`M${corners.map(([x, y]) => `${short(x)} ${short(-y)}`).join('L')}Z`;
export function area(f: PicPen, colour: Hex, corners: readonly Corner2[]): void {
	if (corners.length > 2) f.path(colour, outline(corners));
}
/** An outline in two colours that meet at a level. */
export function parted(f: PicPen, corners: readonly Corner2[], level: number, low: Hex, fresh: Hex): void {
	area(f, low, half(corners, level, false));
	area(f, fresh, half(corners, level, true));
}
export const boxed = (x: number, y: number, w: number, h: number): Corner2[] => [
	[x, y],
	[x + w, y],
	[x + w, y + h],
	[x, y + h]
];

/** What it fell by. */
export function cage(f: PicPen, c: Hues, [x, y, w, h]: readonly [number, number, number, number]): void {
	if (h <= 0.5) return;
	const middle = w > 20 ? `M${short(x + w / 2)} ${short(-y)}v${short(-h)}` : '';
	f.line(
		c.steel,
		`M${short(x)} ${short(-y)}v${short(-h)}h${short(w)}v${short(h)}${middle}`,
		(f.small ? 4 : 2) * c.wide
	);
}

/* ---------- a company's building ---------- */

/** How far a side goes up as it goes back. */
const RISE = 0.3;

export type Roof = 'flat' | 'spire' | 'gable' | 'dome';
export interface Office {
	x: number;
	w: number;
	/** Where it stands, and how high it is over that. */
	y?: number;
	h: number;
	/** How much of its left side shows. */
	side: number;
	floors: number;
	/** The height over which it is fresh. */
	level: number;
	body?: Hex;
	/** How much of a floor is glass. */
	glass: number;
	/** How many windows a floor has; a band of glass right across when left out. */
	windows?: number;
	roof?: Roof;
	/** What a flat roof is painted. */
	top?: Hex;
}

/** A piece of the side wall, between two heights and two distances back. */
function sideOf(x: number, low: number, high: number, from: number, to: number): Corner2[] {
	return [
		[x - from, low + from * RISE],
		[x - from, high + from * RISE],
		[x - to, high + to * RISE],
		[x - to, low + to * RISE]
	];
}

export function office(f: PicPen, c: Hues, o: Office): void {
	const { x, w, y = 0, h, side, floors, level, body = c.ochre, glass, windows } = o;
	const walls = c.blank ? c.stone : body;
	parted(f, sideOf(x, y, y + h, 0, side), level, f.mix(walls, 'white', c.blank ? 0.3 : 0.24), c.leafTop);
	parted(f, boxed(x, y, w, h), level, walls, c.leaf);
	const floor = h / floors;
	const lit = f.mix(c.pane, 'white', f.night ? 0 : 0.16);
	for (let i = 0; i < floors; i++) {
		const low = y + floor * (i + (1 - glass) * 0.6);
		const high = low + floor * glass;
		if (windows === undefined) {
			parted(f, sideOf(x, low, high, 0, side), level, lit, c.leafPane);
			parted(f, boxed(x, low, w, high - low), level, c.pane, c.leafPane);
			continue;
		}
		const fresh = (low + high) / 2 > level;
		const each = w / windows;
		for (let j = 0; j < windows; j++)
			area(f, fresh ? c.leafPane : c.pane, boxed(x + each * (j + 0.22), low, each * 0.56, high - low));
		if (side > 3) area(f, fresh ? c.leafPane : lit, sideOf(x, low, high, side * 0.28, side * 0.76));
	}
	roofOf(f, c, o, y + h);
}

function roofOf(f: PicPen, c: Hues, { x, w, side, roof = 'flat', top }: Office, y: number): void {
	const bright = c.up ? c.leafTop : c.blank ? c.stone : c.gold;
	const ridge = x + (w - side) / 2;
	switch (roof) {
		case 'spire':
			area(f, bright, [
				[x - side, y],
				[x + w, y],
				[ridge, y + w * 0.95]
			]);
			break;
		case 'gable':
			area(f, c.up ? c.leaf : c.blank ? c.stone : c.rust, [
				[x - side - 1, y],
				[x + w + 1, y],
				[ridge, y + w * 0.55]
			]);
			break;
		case 'dome': {
			const wide = w + side * 0.5;
			f.path(
				bright,
				`M${short(x - side * 0.5)} ${short(-y)}a${short(wide / 2)} ${short(w * 0.55)} 0 0 1 ${short(wide)} 0z`
			);
			break;
		}
		case 'flat':
			area(f, top ?? (c.up ? c.leafTop : c.white), [
				[x, y],
				[x + w, y],
				[x + w - side, y + side * RISE],
				[x - side, y + side * RISE]
			]);
	}
}
/** The frame over an office, `fell` high. */
export function caged(f: PicPen, c: Hues, { x, w, y = 0, h, side }: Office, fell: number): void {
	if (c.down) cage(f, c, [x - side * 0.5, y + h, w + side * 0.5, fell]);
}
