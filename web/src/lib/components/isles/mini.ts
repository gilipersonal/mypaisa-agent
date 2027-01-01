/** The five islands in a few strokes (MA-497, 3a), on a ground 100 wide whose top is at y = 0: what each stroke of the
 * rock is painted with, and its path. The paints are `isles.css`'s, made from the kind's own colour. On each stands the
 * flat picture that says its kind soonest (MA-503). */
import type { AssetWhat } from '#lib/wealth/what.ts';
import type { IsleKind } from '#lib/world/types.ts';

export type MiniPaint = 'rock' | 'rock-dark' | 'rock-lit' | 'rock-shade' | 'edge' | 'ground';
export type MiniStroke = readonly [MiniPaint, string];

/** The ground and the rock under it, the same for every kind. */
export const GROUND: readonly MiniStroke[] = [
	['rock', 'M-50 0 -44 13 -30 20 -21 35 -7 33 3 47 13 36 25 33 33 19 45 12 50 0 0 10z'],
	['rock-dark', 'M3 47 13 36 25 33 33 19 45 12 50 0 22 8 14 22z'],
	['rock-lit', 'M-50 0 -44 13 -30 20 -21 35 -14 21 -22 8z'],
	['rock-shade', 'M-14 21 -21 35 -7 33 3 47 14 22 4 28z'],
	['edge', 'M-50 0 -46 6 -30 11 -8 14 20 12 42 7 50 0 0 4z'],
	['ground', 'M-50 0 -43 -7 -24 -12 4 -14 30 -11 46 -5 50 0 40 5 18 9 -10 10 -36 7z']
];

/** What stands on it, and where: across, down, and how large against its own box of 100. */
export interface MiniSign {
	what: AssetWhat;
	x: number;
	y: number;
	scale: number;
}
export const SIGN: Record<IsleKind, MiniSign> = {
	property: { what: 'house', x: -1, y: 4, scale: 0.72 },
	pensions: { what: 'workplace_pension', x: -1, y: 4, scale: 0.72 },
	investments: { what: 'etf', x: 0, y: 4, scale: 0.7 },
	deposits: { what: 'fixed_deposit', x: 0, y: 4, scale: 0.66 },
	cash: { what: 'savings_account', x: 0, y: 4, scale: 0.66 }
};
