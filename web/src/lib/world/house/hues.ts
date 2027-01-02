/** The colours of the home being paid for (MA-504): the house's paint, and the cloth of each loan, which the page's own
 * strip and boards wear too. All are mixed from the app's tokens and the world's paint; no colour is written here. */
import { DAY, NIGHT } from '../paint.ts';
import { blend, rgb, TOKENS, type Rgb } from '../sky.ts';
import { css } from '../sky.ts';
import { inOrder } from './plan.ts';
import type { HouseLoan, KindTone } from './types.ts';

export const WHITE: Rgb = [1, 1, 1];
export const CREAM = rgb(TOKENS.cream);
export const CORAL = rgb(TOKENS.coral);
export const GOLD = rgb(TOKENS.gold);
export const INK = rgb(TOKENS.ink);
export const INK2 = rgb(TOKENS.ink2);
export const BLACK = rgb(TOKENS.black);
export const VIOLET = rgb(TOKENS.violet);
const BLUE = rgb(TOKENS.blue);
export const BROWN = rgb(TOKENS.brown);
export const WATER = rgb(DAY.water.hex);
export const LEAF = rgb(DAY.leaf.hex);
export const STONE = rgb(DAY.stone.hex);
const SAND = rgb(DAY.sand.hex);
const RUST = rgb(TOKENS.accent);

export type HousePaint = Record<
	| KindTone
	| 'stone' | 'trim' | 'glass' | 'pale' | 'pole' | 'plank' | 'ink' | 'leaf' | 'slate'
	| 'gold' | 'coral' | 'water' | 'sand' | 'white',
	Rgb
>; // prettier-ignore

/** Each kind's own colour, warmed a little so that the five sit together on one front. */
export function paintOf(night: boolean): HousePaint {
	const same = { coral: CORAL, water: WATER, sand: SAND, white: WHITE };
	if (night)
		return {
			...same,
			c1: blend(rgb(NIGHT.c1.hex), INK, 0.16),
			c2: blend(rgb(NIGHT.c2.hex), INK, 0.12),
			c3: blend(rgb(NIGHT.c3.hex), INK, 0.1),
			c4: blend(rgb(NIGHT.c4.hex), INK, 0.06),
			c5: blend(rgb(NIGHT.c5.hex), INK, 0.12),
			stone: blend(STONE, INK, 0.2),
			trim: blend(rgb(NIGHT.cream.hex), BLUE, 0.06),
			glass: blend(INK, BLACK, 0.25),
			pale: blend(INK2, STONE, 0.35),
			pole: blend(STONE, WHITE, 0.34),
			plank: blend(SAND, STONE, 0.42),
			ink: blend(INK, BLACK, 0.3),
			leaf: blend(rgb(NIGHT.leaf.hex), INK, 0.1),
			slate: blend(STONE, INK, 0.3),
			gold: GOLD
		};
	return {
		...same,
		c1: blend(RUST, CREAM, 0.07),
		c2: blend(BLUE, CREAM, 0.1),
		c3: blend(rgb(DAY.c3.hex), CREAM, 0.1),
		c4: blend(blend(BROWN, GOLD, 0.46), RUST, 0.06),
		c5: blend(VIOLET, CREAM, 0.1),
		stone: STONE,
		trim: blend(rgb(DAY.cream.hex), WHITE, 0.2),
		glass: blend(INK2, BLUE, 0.1),
		pale: blend(CREAM, WHITE, 0.45),
		pole: blend(STONE, WHITE, 0.12),
		plank: blend(SAND, BROWN, 0.24),
		ink: INK,
		leaf: LEAF,
		slate: blend(STONE, INK, 0.12),
		gold: rgb(DAY.gold.hex)
	};
}

/* ---------- the lenders' cloth ---------- */

/** Pale and heavy, each loan its own dye: never red, which would say alarm, and never a pension's blue. What it is dyed
 * with, and how much by day and by night. Past the ninth they begin again. */
const DYES: readonly (readonly [by: Rgb, day: number, night: number, atNight?: Rgb])[] = [
	[WATER, 0.62, 0.84, blend(WATER, LEAF, 0.14)],
	[GOLD, 0.5, 0.66],
	[LEAF, 0.42, 0.6],
	[VIOLET, 0.3, 0.44],
	[SAND, 0.74, 0.74],
	[STONE, 0.4, 0.4],
	[blend(WATER, LEAF, 0.55), 0.5, 0.5],
	[CREAM, 0.8, 0.8],
	[blend(STONE, VIOLET, 0.4), 0.34, 0.34]
];
export function clothAt(tint: number, night: boolean): Rgb {
	const [by, day, dark, atNight = by] = DYES[tint % DYES.length] ?? [WATER, 0.62, 0.84];
	if (!night) return blend(blend(WHITE, STONE, 0.07), by, day);
	return blend(blend(blend(STONE, WHITE, 0.72), atNight, dark), STONE, 0.06);
}
/** Each loan's cloth as css, by its id: what its board and its band of the months are painted with. */
export function clothCss(loans: readonly HouseLoan[], night: boolean): Map<string, string> {
	return new Map(inOrder(loans).map(({ loan }, tint) => [loan.id, css(clothAt(tint, night))]));
}
