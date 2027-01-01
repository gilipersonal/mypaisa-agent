/** The credit card (MA-503): paper hills over a coral sea, a chip, and the sign that it only needs to be near. */
import { PI } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { arc, rounded } from '../bench.ts';
import type { Bench } from '../bench.ts';
import { CARD, CARD_FOOT, HILLS, outline, SEA } from '../debts-shapes.ts';
import type { Paints } from '../paints.ts';
import type { Solid, SolidPicture } from '../types.ts';

const far = (c: Paints, sky: Paints['tone']): Paints['tone'] => c.tone.clone().lerp(sky, 0.55);

/** The card alone, its foot at y = 0, for whoever holds it: its own foot here, a raft on Debts. */
export const card: Solid = (p, c, { s }) => {
	p.cut(rounded(CARD.w, CARD.h, 0.24, 4), 0.13, { bevel: 0.02, col: c.tone });
	for (const side of [-1, 1]) {
		const f = p.sub([0, 0, side * 0.07], side < 0 ? PI : 0);
		f.cut(HILLS, 0.02, { col: far(c, s.paint('c2')) });
		f.cut(SEA, 0.03, { at: [0, 0, 0.012], col: c.coral });
		if (side < 0) f.box(CARD.w - 0.04, 0.46, 0.03, { at: [0, 1.86, 0], col: c.ink });
		else front(f, c);
	}
};
function front(f: Bench, c: Paints): void {
	const chip = f.sub([-1.38, 1.62, 0.02]);
	chip.cut(rounded(0.78, 0.6, 0.1, 2), 0.05, { col: c.gold });
	for (const y of [0.19, 0.38]) chip.box(0.78, 0.03, 0.06, { at: [0, y, 0], col: c.line });
	chip.box(0.03, 0.6, 0.06, { col: c.line });
	for (const r of [0.18, 0.34, 0.5])
		f.cut([...arc(-0.78, 1.92, r, -0.8, 0.8, 5), ...arc(-0.78, 1.92, r - 0.065, 0.8, -0.8, 5)], 0.03, {
			col: c.white
		});
}

const SCALE = 0.46;
const LEAN: readonly [Vec3, Vec3] = [
	[0.06, 0.14, 0],
	[-0.13, 0, 0.07]
];

export const CREDIT_CARD: SolidPicture = {
	draw: (p, c, o) => {
		const q = p.sub([0, 0, 0], 0, SCALE);
		q.cut(CARD_FOOT, 0.9, { col: c.pale, top: c.wash });
		card(q.sub(...LEAN), c, o);
	},
	low: (p, c, { s }) => {
		const q = p.sub([0, 0, 0], 0, SCALE);
		q.box(1.9, 0.3, 0.9, { col: c.pale });
		q.sub(...LEAN)
			.cut(outline('-2.05 0, 2.05 0, 2.15 0.1, 2.15 2.61, 2.05 2.71, -2.05 2.71, -2.15 2.61, -2.15 0.1'), 0.13, {
				col: c.tone
			})
			.box(CARD.w - 0.04, 0.55, 0.17, { at: [0, 0.16, 0], col: c.coral })
			.box(CARD.w - 0.04, 0.5, 0.15, { at: [0, 0.7, 0], col: far(c, s.paint('c2')) })
			.box(0.8, 0.6, 0.19, { at: [-1.3, 1.65, 0], col: c.gold });
	}
};
