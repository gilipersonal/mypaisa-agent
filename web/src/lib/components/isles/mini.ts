/** The five islands in a few strokes (MA-497, 3a), on a ground 100 wide whose top is at y = 0: what each stroke is painted
 * with, and its path. The paints are `isles.css`'s, made from the kind's own colour. */
import type { IsleKind } from '#lib/world/types.ts';

export type MiniPaint =
	| 'rock'
	| 'rock-dark'
	| 'rock-lit'
	| 'rock-shade'
	| 'edge'
	| 'ground'
	| 'dark'
	| 'own'
	| 'lit'
	| 'wall'
	| 'side'
	| 'window'
	| 'leaf'
	| 'water';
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

/** What stands on it: a house, a lighthouse, trees, jars, a well. */
export const THING: Record<IsleKind, readonly MiniStroke[]> = {
	property: [
		['lit', 'M-37 -27a11 12 0 1 0 .1 0z'],
		['own', 'M-37 -27a11 12 0 0 1 0 24a16 15 0 0 0 0 -24z'],
		['dark', 'M-38.5 -6h3v9h-3z'],
		['side', 'M13 1V-23L28 -28V-4z'],
		['wall', 'M-22 3V-23H13V3z'],
		['own', 'M-9 -47 28 -51 34 -26 17 -21z'],
		['dark', 'M17 -21 34 -26 33 -23.5 17 -18z'],
		['dark', 'M14 -59h7v14l-7 1z'],
		['wall', 'M-26 3V-24L-9 -47 6 -24V3z'],
		['own', 'M-9 -53 11 -23 6 -20 -9 -43 -26 -20 -31 -23z'],
		['own', 'M-14 3v-14h9v14z'],
		['window', 'M-14 -31h9v9h-9zM10 -14h9v9h-9z'],
		['lit', 'M37 -13a8 9 0 1 0 .1 0z'],
		['dark', 'M36 3h2.5v4h-2.5z']
	],
	pensions: [
		['side', 'M28 4 30 -20h8L41 4z'],
		['own', 'M29.5 -12 30 -17.5h8.3l.8 5.5zM28.5 -20h12v-3h-12zM30 -23 34 -31 39 -23z'],
		['wall', 'M-9 4 -5 -50H7L12 4z'],
		['side', 'M2 -50H7L12 4H4z'],
		['own', 'M-8 -10 -7 -24H9.5L11 -10zM-6 -37 -5.2 -47H7.3L8.2 -37z'],
		['dark', 'M-9 -50H11v-4H-9z'],
		['window', 'M-4 -54h10v-9h-10z'],
		['own', 'M-7 -63 1 -73 9 -63z'],
		['wall', 'M-36 5 -33.5 -20h8L-23 5z'],
		['own', 'M-35 -5 -34.2 -12h9.7l.8 7zM-35 -20h12v-3h-12zM-33.5 -23 -29 -31 -24.5 -23z']
	],
	investments: [
		['dark', 'M-3 -14h6V6h-6z'],
		['own', 'M-16 -48a15 15 0 0 1 32 0c7 6 8 25 -3 34a27 27 0 0 1 -26 0c-11 -9 -10 -28 -3 -34z'],
		['lit', 'M-16 -48a15 15 0 0 1 27 -8c-10 0 -13 10 -21 12 -6 2 -9 10 -9 20 -5 -9 -3 -20 3 -24z'],
		['leaf', 'M-13 -54a14 14 0 0 1 27 1c-5 4 -8 -2 -13 1s-9 3 -14 -2z'],
		['dark', 'M-32 -10h4V6h-4z'],
		['own', 'M-30 -34a12 13 0 1 0 .1 0z'],
		['leaf', 'M-40 -26a12 10 0 0 1 21 0c-6 4 -14 5 -21 0z'],
		['dark', 'M29 -9h4V7h-4z'],
		['lit', 'M31 -30a11 12 0 1 0 .1 0z'],
		['leaf', 'M22 -23a11 9 0 0 1 19 0c-6 4 -13 4 -19 0z']
	],
	deposits: [
		['dark', 'M-39 5v-7q39 9 78 0v7q-39 11 -78 0z'],
		['lit', 'M-39 -2q39 -9 78 0 -39 9 -78 0z'],
		['own', 'M-29 -4v-15q29 7 58 0v15q-29 8 -58 0z'],
		['lit', 'M-29 -19q29 -7 58 0 -29 7 -58 0z'],
		['own', 'M-18 -21v-14q18 5 36 0v14q-18 6 -36 0z'],
		['lit', 'M-18 -35q18 -5 36 0 -18 5 -36 0z'],
		['wall', 'M-9 -37v-15q9 -3 18 0v15q-9 4 -18 0z'],
		['dark', 'M-10.5 -51v-6q10.5 -4 21 0v6q-10.5 4 -21 0z'],
		['wall', 'M-24 -4v-9h8v10zM16 -3v-10h8v9zM-4 -1v-10h8v10z'],
		['dark', 'M-25 -12.5v-3h10v3zM15 -12.5v-3h10v3zM-5 -11v-3h10v3z']
	],
	cash: [
		['lit', 'M-34 1c4 -11 64 -11 68 0 -8 8 -60 8 -68 0z'],
		['water', 'M-28 0c5 -7 51 -7 56 0 -8 5 -48 5 -56 0z'],
		['own', 'M-3.5 1v-30h7v30z'],
		['lit', 'M-19 -29c3 10 35 10 38 0z'],
		['water', 'M-1 -50c-13 2 -17 13 -15 21h4c0 -8 4 -14 12 -15 7 1 12 7 12 15h4c2 -8 -2 -19 -15 -21z']
	]
};
