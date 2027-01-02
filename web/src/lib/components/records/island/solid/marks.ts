/** The marks on the rim in 3D (MA-501): each about one high, its face outwards. Their heights are `signs.ts`'s. */
import type { Bench, Corner2 } from '#lib/pictures/bench.ts';
import { arc } from '#lib/pictures/bench.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Shape, Sign } from '../signs.ts';
import type { Colours } from './kit.ts';

type Mark = (p: Bench, c: Colours, sign: Sign) => void;
const SIDES = [-1, 1] as const;

export function lamp(p: Bench, c: Colours): void {
	p.drum(0.13, 0.09, 0.1, { col: c.line })
		.drum(0.045, 0.032, 0.92, { at: [0, 0.08, 0], col: c.line, sides: 6 })
		.box(0.36, 0.03, 0.03, { at: [0, 0.86, 0], col: c.line })
		.drum(0.085, 0.12, 0.05, { at: [0, 0.98, 0], col: c.line, sides: 6 })
		.drum(0.085, 0.13, 0.24, { at: [0, 1.03, 0], col: c.gold, sides: 6, glow: true })
		.drum(0.17, 0.02, 0.14, { at: [0, 1.27, 0], col: c.line, sides: 6 })
		.ball(0.03, { at: [0, 1.43, 0], fine: 0, col: c.gold });
	for (let i = 0; i < 6; i++) {
		const [x, z] = [Math.sin(((i + 0.5) / 6) * TAU), Math.cos(((i + 0.5) / 6) * TAU)];
		p.bar([x * 0.088, 1.03, z * 0.088], [x * 0.132, 1.27, z * 0.132], 0.016, { col: c.line, sides: 4 });
	}
}

const HOUSE: readonly Corner2[] = [
	[-0.15, 0],
	[0.15, 0],
	[0.15, 0.13],
	[0, 0.27],
	[-0.15, 0.13]
];
const sign: Mark = (p, c) => {
	p.box(0.085, 1.26, 0.085, { at: [-0.27, 0, 0], col: c.wall })
		.box(0.13, 0.05, 0.13, { at: [-0.27, 1.26, 0], col: c.tone })
		.box(0.62, 0.06, 0.05, { at: [0.02, 1.1, 0], col: c.wall })
		.bar([-0.24, 0.93, 0], [-0.08, 1.11, 0], 0.035, { col: c.shade });
	for (const x of [-0.12, 0.26]) p.box(0.014, 0.07, 0.014, { at: [x, 1.04, 0], col: c.ink });
	p.box(0.52, 0.44, 0.045, { at: [0.07, 0.6, 0], col: c.tone })
		.box(0.46, 0.38, 0.05, { at: [0.07, 0.63, 0], col: c.wash })
		.cut(HOUSE, 0.06, { at: [0.07, 0.69, 0], col: c.tone })
		.box(0.07, 0.1, 0.064, { at: [0.07, 0.69, 0], col: c.wash });
};
const stake: Mark = (bench, c) => {
	const p = bench.sub([-0.02, 0, 0], 0, 0.73);
	for (let i = 0; i < 6; i++)
		p.drum(0.036, 0.036, 0.22, { at: [-0.22, i * 0.22, 0], col: i % 2 ? c.wall : c.tone, sides: 7 });
	p.drum(0.036, 0, 0.07, { at: [-0.22, 1.32, 0], col: c.line, sides: 7 });
	p.cut(
		[
			[0, 0],
			[0, -0.2],
			[0.3, -0.1]
		],
		0.02,
		{ at: [-0.19, 1.29, 0], col: c.gold }
	);
	for (const [x, z] of [
		[0, 0.17],
		[0.15, -0.1],
		[-0.15, -0.1]
	] as const)
		p.bar([0.2 + x, 0, z], [0.2 + x * 0.18, 0.66, z * 0.18], 0.035, { col: c.line });
	p.drum(0.07, 0.07, 0.05, { at: [0.2, 0.65, 0], col: c.ink })
		.box(0.13, 0.12, 0.12, { at: [0.2, 0.7, 0], col: c.gold })
		.disc(0.036, 0.26, { at: [0.2, 0.77, 0.03], back: 0.045, col: c.ink, sides: 8 });
};
const mile: Mark = (p, c) => {
	const top = arc(0, 0.4, 0.17, 0, PI, 6);
	p.box(0.42, 0.06, 0.24, { col: c.stone })
		.cut([[-0.17, 0], [0.17, 0], ...top], 0.13, { col: c.wash })
		.cut([[-0.17, 0.33], [0.17, 0.33], ...top], 0.14, { col: c.tone })
		.box(0.2, 0.035, 0.145, { at: [0, 0.2, 0], col: c.lit })
		.box(0.14, 0.035, 0.145, { at: [0, 0.13, 0], col: c.lit });
};
const flag: Mark = (p, c) => {
	const cloth: readonly Corner2[] = [
		[0, 0],
		[0, -0.32],
		[0.46, -0.28],
		[0.36, -0.16],
		[0.46, -0.05]
	];
	p.drum(0.1, 0.07, 0.07, { col: c.stone })
		.drum(0.03, 0.022, 1.15, { col: c.wall, sides: 6 })
		.ball(0.045, { at: [0, 1.17, 0], fine: 0, col: c.gold })
		.cut(cloth, 0.02, { at: [0.02, 1.12, 0], col: c.tone });
};
const gate: Mark = (p, c) => {
	for (const side of SIDES)
		p.box(0.13, 0.42, 0.13, { at: [side * 0.3, 0, 0], col: c.wash })
			.box(0.18, 0.05, 0.18, { at: [side * 0.3, 0.42, 0], col: c.tone })
			.ball(0.06, { at: [side * 0.3, 0.52, 0], fine: 0, col: c.gold });
	p.box(0.6, 0.03, 0.2, { col: c.lit });
};
const peg: Mark = (p, c) => {
	const stick: readonly Corner2[] = [
		[-0.045, 0],
		[0.045, 0],
		[0.045, 0.62],
		[0, 0.7],
		[-0.045, 0.62]
	];
	p.cut(stick, 0.06, { col: c.wall }).box(0.3, 0.2, 0.04, { at: [0, 0.38, 0.03], col: c.wall });
};
const board: Mark = (p, c, { count, took }) => {
	for (const x of [-0.27, 0.27]) p.box(0.06, 0.8, 0.06, { at: [x, 0, 0], col: c.line });
	p.box(0.66, 0.42, 0.05, { at: [0, 0.34, 0], col: c.wall }).box(0.74, 0.05, 0.1, { at: [0, 0.78, 0], col: c.tone });
	for (let i = 0; i < count; i++)
		p.ball(0.036, {
			at: [-0.23 + (i % 6) * 0.092, 0.65 - Math.floor(i / 6) * 0.12, 0.03],
			fine: 0,
			col: i === took ? c.line : c.tone
		});
};
const stud: Mark = (p, c) => {
	p.drum(0.17, 0.12, 0.16, { col: c.wash, sides: 7 }).drum(0.12, 0.09, 0.05, {
		at: [0, 0.16, 0],
		col: c.tone,
		sides: 7
	});
};
export const MARKS: Record<Shape, Mark> = { sign, stake, mile, flag, gate, peg, board, stud };
