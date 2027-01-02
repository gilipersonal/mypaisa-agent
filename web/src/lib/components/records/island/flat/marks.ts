/** The marks on the rim, cut from paper (MA-501), as high as the 3D ones. */
import type { Shape as Cutting } from '#lib/world/flat/pen.ts';
import type { Shape, Sign } from '../signs.ts';
import type { Cut, Inks } from './paper.ts';

type Mark = (cut: Cut, c: Inks, sign: Sign) => Cutting[];
type Spot = readonly [number, number];
const SIDES = [-1, 1] as const;

export const lampOf = ({ poly, box, glow }: Cut, c: Inks): Cutting[] => [
	box(c.line, -0.13, 0, 0.26, 0.1),
	box(c.line, -0.045, 0, 0.09, 1),
	box(c.line, -0.18, 0.86, 0.36, 0.035),
	glow.poly(c.gold, [
		[-0.085, 1.02],
		[0.085, 1.02],
		[0.14, 1.27],
		[-0.14, 1.27]
	]),
	poly(c.line, [
		[-0.18, 1.27],
		[0.18, 1.27],
		[0.02, 1.43],
		[-0.02, 1.43]
	]),
	glow.dot(c.gold, 0, 1.44, 0.035)
];

const sign: Mark = ({ poly, box }, c) => [
	box(c.wall, -0.31, 0, 0.09, 1.28),
	box(c.tone, -0.335, 1.26, 0.14, 0.05),
	box(c.wall, -0.29, 1.1, 0.62, 0.06),
	box(c.tone, -0.19, 0.6, 0.52, 0.44),
	box(c.wash, -0.155, 0.635, 0.45, 0.375),
	poly(c.tone, [
		[-0.08, 0.69],
		[0.22, 0.69],
		[0.22, 0.82],
		[0.07, 0.96],
		[-0.08, 0.82]
	]),
	box(c.wash, 0.035, 0.69, 0.07, 0.1)
];
const stake: Mark = ({ poly, box, dot }, c) => [
	...Array.from({ length: 6 }, (_, i) => box(i % 2 ? c.wall : c.tone, -0.2, i * 0.16, 0.055, 0.162)),
	poly(c.gold, [
		[-0.145, 0.95],
		[0.07, 0.875],
		[-0.145, 0.8]
	]),
	poly(c.line, [
		[0.02, 0],
		[0.05, 0],
		[0.145, 0.48],
		[0.115, 0.48]
	]),
	poly(c.line, [
		[0.24, 0],
		[0.21, 0],
		[0.115, 0.48],
		[0.145, 0.48]
	]),
	box(c.line, 0.118, 0, 0.025, 0.48),
	box(c.ink, 0.08, 0.475, 0.1, 0.035),
	box(c.gold, 0.075, 0.51, 0.11, 0.09),
	dot(c.ink, 0.13, 0.555, 0.032)
];
/** A stone with a round head. */
const head = (from: number): Spot[] => [
	[-0.17, from],
	[0.17, from],
	...Array.from({ length: 9 }, (_, i): Spot => {
		const a = (i / 8) * Math.PI;
		return [Math.cos(a) * 0.17, 0.4 + Math.sin(a) * 0.155];
	})
];
const mile: Mark = ({ poly, box }, c) => [
	box(c.stone, -0.21, 0, 0.42, 0.06),
	poly(c.wash, head(0)),
	poly(c.tone, head(0.33)),
	box(c.lit, -0.1, 0.2, 0.2, 0.035),
	box(c.lit, -0.07, 0.13, 0.14, 0.035)
];
const flag: Mark = ({ poly, box, dot }, c) => [
	box(c.stone, -0.1, 0, 0.2, 0.07),
	box(c.wall, -0.028, 0, 0.056, 1.15),
	dot(c.gold, 0, 1.17, 0.05),
	poly(c.tone, [
		[0.02, 1.12],
		[0.48, 1.07],
		[0.38, 0.96],
		[0.48, 0.84],
		[0.02, 0.8]
	])
];
const gate: Mark = ({ box, dot }, c) => [
	box(c.lit, -0.3, 0, 0.6, 0.04),
	...SIDES.flatMap((side) => [
		box(c.wash, side * 0.3 - 0.065, 0, 0.13, 0.42),
		box(c.tone, side * 0.3 - 0.09, 0.42, 0.18, 0.05),
		dot(c.gold, side * 0.3, 0.52, 0.06)
	])
];
const peg: Mark = ({ poly, box }, c) => [
	poly(c.wall, [
		[-0.045, 0],
		[0.045, 0],
		[0.045, 0.62],
		[0, 0.7],
		[-0.045, 0.62]
	]),
	box(c.wall, -0.15, 0.38, 0.3, 0.2)
];
const board: Mark = ({ box, dot }, c, { count, took }) => [
	box(c.line, -0.3, 0, 0.06, 0.8),
	box(c.line, 0.24, 0, 0.06, 0.8),
	box(c.wall, -0.33, 0.34, 0.66, 0.42),
	box(c.tone, -0.37, 0.78, 0.74, 0.05),
	...Array.from({ length: count }, (_, i) =>
		dot(i === took ? c.line : c.tone, -0.23 + (i % 6) * 0.092, 0.65 - Math.floor(i / 6) * 0.12, 0.036)
	)
];
const stud: Mark = ({ poly }, c) => [
	poly(c.pale, [
		[-0.17, 0],
		[0.17, 0],
		[0.12, 0.16],
		[-0.12, 0.16]
	]),
	poly(c.tone, [
		[-0.12, 0.16],
		[0.12, 0.16],
		[0.09, 0.21],
		[-0.09, 0.21]
	])
];
export const CUTS: Record<Shape, Mark> = { sign, stake, mile, flag, gate, peg, board, stud };
