/** The lender's key at the gate of a home that is owed (MA-503): a post, a big key that hangs from its arm, and the
 * lender's tag on it, marked with a bank. */
import type { Bench, Corner2 } from '../bench.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import { SIDES } from './homes-kit.ts';
import type { Kit } from './homes-kit.ts';

/** How far the key has swung, in radians, `t` of the way through its moment: it comes to rest at 1. */
export const swing = (t: number): number =>
	t >= 1 ? 0 : 0.5 * Math.cos(t * PI * 3.5) * Math.pow(1 - Math.max(0, t), 1.5);

const TAG: readonly Corner2[] = [
	[-0.16, 0],
	[0.16, 0],
	[0.4, -0.24],
	[0.4, -1.12],
	[-0.4, -1.12],
	[-0.4, -0.24]
];
const CARD: readonly Corner2[] = [
	[-0.13, -0.05],
	[0.13, -0.05],
	[0.34, -0.27],
	[0.34, -1.06],
	[-0.34, -1.06],
	[-0.34, -0.27]
];
const PEDIMENT: readonly Corner2[] = [
	[-0.25, -0.54],
	[0.25, -0.54],
	[0, -0.32]
];

/** `long` is the key's length; the post stands a little to its left. */
export function key(place: Bench, k: Kit, long: number, t: number): void {
	const { c, s } = k;
	const { T } = s;
	const p = place.sub([0, 0, 0], 0, long / 2.4);
	p.box(0.42, 0.14, 0.42, { at: [-0.62, 0, 0], col: c.wash })
		.box(0.2, 3.45, 0.2, { at: [-0.62, 0, 0], col: c.line })
		.box(0.34, 0.12, 0.34, { at: [-0.62, 3.45, 0], col: c.line })
		.ball(0.13, { at: [-0.62, 3.68, 0], col: c.gold })
		.box(1.02, 0.14, 0.14, { at: [-0.18, 3.1, 0], col: c.line });
	k.rod(p, [-0.62, 2.6, 0], [-0.1, 3.14, 0], 0.1, c.line);

	const lean = swing(t);
	const hung = p.sub([0.12, 3.06, 0], [0, 0, lean]);
	hung.ring(0.13, 0.035, { at: [0, -0.1, 0], col: c.line });
	/* Moonlight is blue and would turn gold to grey, so at night the key is a warmer gold than gold. */
	const gold = s.night ? c.gold.clone().multiply(new T.Color().setRGB(1.6, 1.08, 0.55)) : c.gold;
	const bow = new T.Shape().absarc(0, 0, 0.52, 0, TAU, false);
	bow.holes.push(new T.Path().absarc(0, 0, 0.25, 0, TAU, true));
	const bevel = 0.035;
	const ring = new T.ExtrudeGeometry(bow, {
		depth: 0.2 - bevel * 2,
		bevelSize: bevel,
		bevelThickness: bevel,
		bevelOffset: -bevel,
		bevelSegments: 1,
		curveSegments: 5
	});
	hung
		.add(ring.translate(0, 0, bevel - 0.1), { at: [0, -0.68, 0], col: gold })
		.box(0.2, 1.42, 0.17, { at: [0, -2.52, 0], col: gold })
		.box(0.36, 0.13, 0.23, { at: [0, -1.34, 0], col: c.gold.clone().lerp(c.line, 0.35) })
		.box(0.4, 0.2, 0.15, { at: [0.28, -2.48, 0], col: gold })
		.box(0.3, 0.2, 0.15, { at: [0.23, -2.1, 0], col: gold });

	k.rod(hung, [0.1, -0.84, 0.12], [0.3, -1, 0.18], 0.04, c.line);
	const tag = hung.sub([0.3, -0.98, 0.16], [0, 0, 0.3 - lean * 0.6]);
	tag
		.cut(TAG, 0.07, { col: c.roof })
		.cut(CARD, 0.08, { col: c.white })
		.cut(PEDIMENT, 0.1, { col: c.line })
		.box(0.5, 0.08, 0.1, { at: [0, -0.96, 0], col: c.line })
		.box(0.08, 0.26, 0.1, { at: [0, -0.86, 0], col: c.line })
		.disc(0.05, 0.1, { at: [0, -0.15, 0], col: c.line, sides: 8 });
	for (const side of SIDES) tag.box(0.08, 0.26, 0.1, { at: [side * 0.17, -0.86, 0], col: c.line });
}
