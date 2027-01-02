/** A home not built yet (MA-503): a bare frame in its scaffolding, its walls as far up as its loan was drawn, and a crane
 * at work. */
import type { Look } from '../types.ts';
import type { Bench } from '../bench.ts';
import { PI } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { wallsUp } from '../homes-form.ts';
import { SIDES } from './homes-kit.ts';
import type { Kit } from './homes-kit.ts';

const FLOORS = 5;
const [W, D] = [3, 2.3];

/** How far the crane has turned from the street to its work: quickly, then slower. */
export const turned = (t: number): number => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

function skeleton(p: Bench, { c }: Kit, done: number): void {
	for (let i = 0; i <= FLOORS; i++)
		p.box(W + 0.24, 0.15, D + 0.24, { at: [0, i, 0], col: i === FLOORS ? c.wash : c.wall });
	for (let i = 0; i < FLOORS; i++) {
		for (const x of [-1, 0, 1])
			for (const z of SIDES)
				p.box(0.2, 0.85, 0.2, { at: [x * (W / 2 - 0.1), i + 0.15, z * (D / 2 - 0.1)], col: c.lit });
		const part = Math.min(1, done - i);
		if (part < 0.08) continue;
		p.box(W - 0.12, 0.85 * part, D - 0.2, { at: [0, i + 0.15, 0], col: c.brick });
		if (part <= 0.9) continue;
		for (const x of [-0.95, 0, 0.95])
			for (const z of SIDES) p.box(0.5, 0.52, 0.05, { at: [x, i + 0.33, z * (D / 2 - 0.1)], col: c.unlit });
	}
	/* The iron that waits for the next floor. */
	for (let i = 0; i < 6; i++)
		p.box(0.05, 0.46, 0.05, {
			at: [-W / 2 + 0.12 + (i * (W - 0.24)) / 5, FLOORS + 0.15, i % 2 ? D / 2 - 0.12 : -D / 2 + 0.2],
			col: c.line
		});
}

/** Poles, boards, rails and braces along one side, `reach` either way from its middle: wide in front, narrow beside. */
function scaffold(p: Bench, { c, rod }: Kit, reach: number, wide: boolean): void {
	const bays = wide ? 4 : 2;
	const bay = (reach * 2) / bays;
	for (let i = 0; i <= bays; i++) p.box(0.07, FLOORS - 0.1, 0.07, { at: [-reach + i * bay, 0, 0], col: c.line });
	for (let i = 1; i < FLOORS; i++)
		p.box(reach * 2 + 0.1, 0.07, 0.36, { at: [0, i - 0.16, wide ? -0.14 : 0], col: c.roof }).box(
			reach * 2,
			0.045,
			0.045,
			{ at: [0, i + 0.24, 0], col: c.line }
		);
	for (let i = 0; i < FLOORS - 1; i++) {
		const way = i % 2 ? 1 : -1;
		for (const side of wide ? [-way, way] : [-way])
			rod(p, [side * reach, i, 0.03], [side * (reach - bay), i + 0.84, 0.03], 0.045, c.line);
	}
}

/** The mast's height, and the arm's. */
const MAST = 7.1;
const ARM = MAST + 0.62;

function mast(p: Bench, { c, rod }: Kit): void {
	const s = 0.24;
	p.box(1, 0.2, 1, { col: c.wash });
	for (const x of SIDES) for (const z of SIDES) p.box(0.09, MAST, 0.09, { at: [x * s, 0, z * s], col: c.roof });
	const rungs = 9;
	for (let i = 0; i < rungs; i++) {
		const q = i % 2 ? s : -s;
		const [y, top] = [(i * MAST) / rungs, ((i + 1) * MAST) / rungs];
		rod(p, [-q, y, s], [q, top, s], 0.055, c.roof);
		for (const side of SIDES) rod(p, [side * s, y, -side * q], [side * s, top, side * q], 0.055, c.roof);
	}
}

/** What turns: the cab, a long arm with a beam on its hook, and a short one with its weight. `m` is the way it reaches. */
function jib(p: Bench, { c, rod }: Kit, m: 1 | -1): void {
	const [long, short] = [-3.9 * m, 1.35 * m];
	const peak: Vec3 = [0, MAST + 1.5, 0];
	p.box(0.66, 0.52, 0.66, { at: [0, MAST, 0], col: c.wall })
		.box(0.44, 0.28, 0.04, { at: [0, MAST + 0.16, 0.33], col: c.glass, glow: true })
		.box(0.76, 0.09, 0.76, { at: [0, MAST + 0.5, 0], col: c.roof })
		.ball(0.1, { at: [0, MAST + 1.55, 0], fine: 0, col: c.gold, glow: true });
	rod(p, [0, MAST + 0.5, 0], peak, 0.13, c.roof);
	for (const z of [0.14, -0.14]) rod(p, [0, ARM, z], [long, ARM, z], 0.085, c.roof);
	rod(p, [0, ARM + 0.34, 0], [long * 0.96, ARM + 0.34, 0], 0.075, c.roof);
	for (let i = 0; i < 8; i++) {
		const over: Vec3 = [(long * (i + 0.5)) / 8, ARM + 0.34, 0];
		rod(p, [(long * i) / 8, ARM, 0.14], over, 0.05, c.roof);
		rod(p, over, [(long * (i + 1)) / 8, ARM, 0.14], 0.05, c.roof);
	}
	p.box(Math.abs(short), 0.12, 0.34, { at: [short / 2, ARM - 0.03, 0], col: c.roof }).box(0.6, 0.6, 0.54, {
		at: [short * 0.85, ARM - 0.46, 0],
		col: c.line
	});
	rod(p, peak, [long * 0.72, ARM + 0.36, 0], 0.045, c.line);
	rod(p, peak, [short * 0.95, ARM + 0.05, 0], 0.045, c.line);

	const x = long * 0.66;
	const hook: Vec3 = [x, ARM - 0.7, 0];
	rod(p, [x, ARM, 0], hook, 0.04, c.line);
	for (const side of SIDES) rod(p, hook, [x + side * 0.5, ARM - 1, 0], 0.035, c.line);
	p.box(1.3, 0.16, 0.2, { at: [x, ARM - 1.16, 0], col: c.lit });
}

export function building(p: Bench, k: Kit, o: Look, flip: boolean): void {
	const { c } = k;
	const m = flip ? -1 : 1;
	p.box(5.4, 0.05, 3.6, { at: [0.1 * m, 0, 0.1], col: c.pale });
	const frame = p.sub([-0.65 * m, 0, 0]);
	skeleton(frame, k, wallsUp(o) * FLOORS);
	scaffold(frame.sub([0, 0, D / 2 + 0.36]), k, W / 2 + 0.2, true);
	scaffold(frame.sub([-m * (W / 2 + 0.36), 0, 0], (-m * PI) / 2), k, D / 2 + 0.2, false);
	for (const [x, y] of [
		[-1.7, 1.4],
		[1.7, 2.4]
	] as const)
		frame.box(0.1, 0.1, 0.1, { at: [x, y, D / 2 + 0.42], col: c.gold, glow: true });

	const crane = p.sub([2.05 * m, 0, -0.75]);
	mast(crane, k);
	jib(crane.sub([0, 0, 0], (1 - turned(o.t ?? 1)) * 1.1 * m), k, m);
	/* Bricks in a pile. */
	for (let i = 0; i < 5; i++) {
		const upper = i > 2;
		p.box(0.36, 0.15, 0.22, {
			at: [(1.4 + (i % 3) * 0.38 + (upper ? 0.18 : 0)) * m, upper ? 0.2 : 0.05, 1.5],
			col: i % 2 ? c.roof : c.brick
		});
	}
}
