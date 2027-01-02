/** The market hall (MA-503): an account that holds others, drawn large on its own page. An arch for each thing it holds,
 * its awning out; of the hall's height, its long glass roof included, the fresh green is the part that rose. */
import type { Vec3 } from '#lib/world/types.ts';
import { arc, strip, type Bench, type Corner2 } from '../bench.ts';
import { levelOf, stallsOf, type HallLook } from '../gain.ts';
import type { Paints } from '../paints.ts';
import type { SolidPicture } from '../types.ts';
import {
	dressOf,
	frame,
	mix,
	partedBox,
	partedCut,
	SIDES,
	type Dress,
	type Skin,
	type SolidInvestmentLook
} from './investment-parts.ts';

const PI = Math.PI;
/** Its plan, the top of its walls and the top of its roof. */
const [W, D, WALL, HIGH] = [2.5, 1.3, 0.86, 1.62];
const FRONT = D / 2;

/** The roof's outline, from the right over the top to the left. */
const RIM = arc(0, 0, 1, 0, PI, 10).map(([x, y]): Corner2 => [x * (W / 2 - 0.06), WALL + y * (HIGH - WALL)]);

function hall(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	p.box(W + 0.3, 0.05, D + 0.5, { at: [0, 0, 0.06], col: k.wash });
	if (k.empty) {
		skeleton(p, k);
		return;
	}
	const level = levelOf(HIGH, HIGH, k.up);
	const walls: Skin = k.blank ? { col: k.stone, top: k.white } : { col: mix(k.ochre, k.deep, 0.15), top: k.ochre };
	partedBox(p, [W, WALL - 0.05, D], [0, 0.05, 0], level, [walls, k.fresh]);
	glassRoof(p, k, level);
	p.box(W + 0.08, 0.07, D + 0.08, { at: [0, WALL - 0.06, 0], col: k.white });
	lantern(p.sub([0, HIGH, 0]), k);
	if (k.down) frame(p, k, { w: W, d: D, h: HIGH * k.down, at: [0, HIGH, 0], thick: 0.04 });
	stalls(p, k, o);
	for (const side of SIDES)
		for (const z of [-0.36, 0, 0.36]) {
			const window: Corner2[] = [[-0.12, 0], [0.12, 0], ...arc(0, 0.34, 0.12, 0, PI, 4)];
			p.sub([(side * W) / 2, 0, z], (side * PI) / 2).cut(window, 0.04, { at: [0, 0.2, 0], ...k.panes });
		}
}

/** Nothing is left of it: its steel alone. */
function skeleton(p: Bench, k: Dress): void {
	frame(p, k, { w: W, d: D, h: WALL, at: [0, 0.05, 0], thick: 0.045 });
	RIM.slice(1).forEach(([x, y], i) => {
		const [x0, y0] = RIM[i] ?? [x, y];
		for (const z of [-FRONT, FRONT]) p.bar([x0, y0, z], [x, y, z], 0.045, { col: k.steel, sides: 4 });
	});
}

/** The long glass roof on its ribs, and the fan in the front arch. */
function glassRoof(p: Bench, k: Dress, level: number): void {
	const glass: Skin = k.blank ? k.panes : { col: k.glass, glow: true };
	partedCut(p, RIM, D - 0.1, [0, 0, 0], level, [glass, k.freshPanes]);
	const line = [...RIM].reverse();
	for (let i = 0; i < 5; i++) {
		const end = i === 0 || i === 4;
		const at: Vec3 = [0, 0, -FRONT + 0.05 + ((D - 0.1) * i) / 4];
		const col = end || k.blank ? k.white : k.ochre;
		partedCut(p, strip(line, end ? 0.07 : 0.03), end ? 0.1 : 0.05, at, level, [{ col }, { col: k.leafTop }]);
	}
	for (const part of [0.2, 0.4, 0.6, 0.8]) {
		const [cos, sin] = [Math.cos(part * PI), Math.sin(part * PI)];
		p.bar(
			[cos * 0.3, WALL + sin * 0.2, FRONT + 0.01],
			[cos * (W / 2 - 0.1), WALL + sin * (HIGH - WALL - 0.03), FRONT + 0.01],
			0.045,
			{ col: k.white, sides: 4 }
		);
	}
	p.cut(arc(0, 0, 0.32, 0, PI, 8), 0.06, { at: [0, WALL, FRONT], scale: [1, 0.72, 1], col: k.white });
}

/** A lantern on the ridge, and its flag. */
function lantern(p: Bench, k: Dress): void {
	const glow = !k.blank;
	p.box(0.44, 0.16, 0.44, { at: [0, -0.02, 0], col: k.up ? k.freshPanes.col : k.panes.col, glow });
	p.drum(0.36, 0, 0.2, {
		at: [0, 0.14, 0],
		sides: 4,
		turn: [0, PI / 4, 0],
		col: k.up ? k.leaf : k.blank ? k.stone : k.ochre
	});
	p.drum(0.018, 0.018, 0.34, { at: [0, 0.3, 0], sides: 4, col: k.steel });
	const flag: Corner2[] = [
		[0, 0],
		[0.26, 0.07],
		[0, 0.15]
	];
	p.cut(flag, 0.02, { at: [0.01, 0.47, 0], col: k.blank ? k.stone : k.gold });
}

/** An arch for each thing it holds: its awning out, its crates on the table. */
function stalls(p: Bench, k: Dress, o: HallLook): void {
	const { arches, open, stocked } = stallsOf(o);
	const apart = (W - 0.12) / arches;
	const wide = apart * 0.78;
	const stripes = stocked && open > 5 ? 3 : 4;
	const stripe = (wide * 1.16) / stripes;
	const door: Corner2[] = [[-wide / 2, 0], [wide / 2, 0], ...arc(0, 0.42, wide / 2, 0, PI, 5)];
	for (let i = 0; i < arches; i++) {
		const own = p.sub([-W / 2 + 0.06 + apart * (i + 0.5), 0, FRONT]);
		const at: Vec3 = [0, 0.05, 0.005];
		if (i >= open) {
			own.cut(door, 0.05, { at, col: k.stone });
			continue;
		}
		own.cut(door, 0.05, { at, col: k.s.night ? k.cab : k.ink, glow: !k.blank });
		for (let j = 0; j < stripes; j++)
			own.add(new k.s.T.BoxGeometry(stripe, 0.035, 0.36).translate(0, 0, 0.18), {
				at: [(j + 0.5 - stripes / 2) * stripe, 0.62, 0],
				turn: [0.5, 0, 0],
				col: j % 2 ? k.white : k.blank ? k.panes.col : k.rust
			});
		if (!stocked) continue;
		own.box(wide * 0.96, 0.17, 0.2, { at: [0, 0.05, 0.2], col: k.straw, top: k.white });
		own.box(wide * 0.72, i % 2 ? 0.14 : 0.1, 0.13, {
			at: [0, 0.22, 0.2],
			col: i % 2 ? k.gold : k.ochre,
			top: k.gold
		});
	}
}

function hallLow(p: Bench, c: Paints, o: SolidInvestmentLook): void {
	const k = dressOf(c, o);
	const high = 1.6;
	const front: Corner2[] = [
		[-1.2, 0],
		[1.2, 0],
		[1.2, 0.85],
		[0.75, 1.42],
		[0, high],
		[-0.75, 1.42],
		[-1.2, 0.85]
	];
	const level = levelOf(high, high, k.up);
	partedCut(p, front, 1.2, [0, 0, 0], level, [{ col: k.blank ? k.stone : k.ochre }, k.fresh]);
	p.box(2.3, 0.05, 0.4, { at: [0, 0.6, 0.72], turn: [0.45, 0, 0], col: k.white });
	p.box(2, 0.42, 0.04, { at: [0, 0, 0.6], col: k.cab });
}

export const MARKET_HALL: SolidPicture = { draw: hall, low: hallLow };
