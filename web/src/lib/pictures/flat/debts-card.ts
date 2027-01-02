/** The credit card drawn flat (MA-503): in its foot, and alone for the raft that carries it on Debts. */
import type { Vec3 } from '#lib/world/types.ts';
import { arc, rounded } from '../bench.ts';
import { CARD, CARD_FOOT, HILLS, moved, outline, SEA } from '../debts-shapes.ts';
import type { PicPen } from '../pen.ts';
import type { Flat } from '../types.ts';
import { look } from './debts-eye.ts';
import type { Spot } from './debts-eye.ts';

/** How it is drawn, and under 64 px: a larger chip, and two waves beside it in the place of three. */
const LARGE = {
	chip: moved(rounded(0.8, 0.62, 0.11, 3), -1.38, 1.62),
	near: -0.78,
	waves: [0.16, 0.32, 0.48],
	wide: 1.9
};
const SMALL = { chip: moved(rounded(1.05, 0.8, 0.14, 3), -1.3, 1.5), near: -0.5, waves: [0.34, 0.68], wide: 4.4 };
/** The lines on the chip. */
const LINES: readonly (readonly [Vec3, Vec3])[] = [
	[
		[-1.78, 1.83, 0.1],
		[-0.98, 1.83, 0.1]
	],
	[
		[-1.78, 2.03, 0.1],
		[-0.98, 2.03, 0.1]
	],
	[
		[-1.38, 1.62, 0.1],
		[-1.38, 2.24, 0.1]
	]
];

export function card(c: Spot, f: PicPen): void {
	const { chip, near, waves, wide } = f.small ? SMALL : LARGE;
	c.cut('tone', rounded(CARD.w, CARD.h, 0.26, 5), 0.07, { deep: 0.14, side: f.mix('tone', 'tone-dark', 0.7) })
		.cut(f.mix('tone', 'c2', 0.55), HILLS, 0.075)
		.cut('c1', SEA, 0.08)
		.cut('gold', chip, 0.09);
	if (!f.small) for (const line of LINES) c.line('tone-dark', line, 0.9);
	for (const r of waves)
		c.line(
			'white',
			arc(near, 1.92, r, -0.8, 0.8, 7).map(([x, y]): Vec3 => [x, y, 0.1]),
			wide
		);
}

const SMALL_FOOT = outline('-1.05 0, 1.05 0, 0.86 0.42, -0.86 0.42');

export const creditCard: Flat = (f) => {
	look(f, -0.3, 0.16, (q) => {
		card(q.sub([0.06, 0.14, 0], [-0.13, 0, 0.07]), f);
		q.cut('tone-wash', f.small ? SMALL_FOOT : CARD_FOOT, 0.45, { deep: 0.36, side: 'tone-pale', top: 'white' });
	});
};
