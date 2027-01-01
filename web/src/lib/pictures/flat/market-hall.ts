/** The market hall drawn flat (MA-503), for an account's own page: as in 3D (`solid/market-hall.ts`). */
import { arc, type Corner2 } from '../bench.ts';
import { levelOf, stallsOf, type InvestmentLook } from '../gain.ts';
import type { PicPen } from '../pen.ts';
import type { Flat } from '../types.ts';
import { area, boxed, cage, huesOf, parted, roomy, short, type FlatInvestment, type Hues } from './investment-parts.ts';

const PI = Math.PI;
/** Half its width. */
const W = 48;
const ARCH = arc(0, 0, 1, 0, PI, 20);

const hall: FlatInvestment = (f, o, wide) => {
	const c = huesOf(f, o, wide);
	const { small } = f;
	const [wall, high] = small ? [46, 88] : [42, 80];
	if (c.empty) {
		f.line(c.steel, 'M-48 0V-42A48 38 0 0 1 48 -42V0M-48 -42H48M-16 0V-42M16 0V-42', small ? 5 : 3);
		return;
	}
	const level = levelOf(high, high, c.up);
	const body = c.blank ? c.stone : c.ochre;
	if (!small) lantern(f, c, high);
	/** The roof's arch, `less` inside its edge. */
	const bow = (less: number): Corner2[] => ARCH.map(([x, y]) => [x * (W - less), wall + y * (high - wall - less)]);
	parted(f, bow(0), level, small ? body : c.white, c.leaf);
	parted(f, bow(small ? 7 : 4), level, c.pane, c.leafPane);
	for (const part of small ? [0.25, 0.5, 0.75] : [0.25, 0.5, 0.75, 0.125, 0.875]) {
		const y = wall + Math.sin(part * PI) * (high - wall - 3);
		const end = `${short(Math.cos(part * PI) * (W - 3))} ${short(-y)}`;
		f.line(y > level ? c.leaf : small ? body : 'white', `M0 -${String(wall)}L${end}`, small ? 4 : 2);
	}
	if (!small) f.path('white', `M-13 -${String(wall)}a13 10 0 0 1 26 0z`);
	parted(f, boxed(-W, 0, W * 2, wall), level, body, c.leaf);
	f.rect('white', -W - 2, -wall - 2, W * 2 + 4, small ? 5 : 4, 1);
	stalls(f, c, o);
	if (c.down) cage(f, c, [-W, high, W * 2, high * c.down]);
};

/** The lantern on its ridge, and its flag. */
function lantern(f: PicPen, c: Hues, high: number): void {
	f.line(c.steel, `M0 -${String(high + 10)}v-10`, 1.8);
	area(f, c.blank ? c.stone : c.gold, [
		[0.5, high + 20],
		[10, high + 17],
		[0.5, high + 14]
	]);
	f.rect(c.up ? c.leafPane : c.pane, -8, -high - 5, 16, 7);
	area(f, c.up ? c.leaf : c.blank ? c.stone : c.ochre, [
		[-11, high + 4],
		[11, high + 4],
		[0, high + 12]
	]);
}

/** An arch for each thing it holds, its awning out and its goods on the table. Small, there is room for three. */
function stalls(f: PicPen, c: Hues, o: InvestmentLook): void {
	const { small } = f;
	const { arches, open, stocked } = small ? { arches: 3, open: 3, stocked: true } : stallsOf(o);
	const apart = (W * 2 - 4) / arches;
	const wide = apart * (small ? 0.86 : 0.8);
	const half = wide * 0.44;
	const top = small ? 38 : 35;
	for (let i = 0; i < arches; i++) {
		const x = -W + 2 + apart * (i + 0.5);
		const shut = i >= open;
		const door = `M${short(x - half)} 0V-${String(top - 8)}a${short(half)} ${short(wide * 0.4)} 0 0 1 ${short(half * 2)} 0V0z`;
		f.path(shut ? c.stone : f.night ? c.pane : 'ink', door);
		if (shut) continue;
		if (stocked) goods(f, c, x, wide);
		awning(f, c, x, wide, top);
	}
}
function goods(f: PicPen, c: Hues, x: number, wide: number): void {
	f.rect(c.straw, x - wide * 0.44, -10, wide * 0.88, 10, 1);
	if (f.small) return;
	for (const side of [-1, 0, 1]) {
		const taller = side ? 0 : 2;
		f.rect(side ? c.rust : 'gold', x + side * wide * 0.28 - wide * 0.12, -14 - taller, wide * 0.24, 5 + taller, 0.8);
	}
}
/** Striped, and a little wider at its foot, which hangs in scallops. */
function awning(f: PicPen, c: Hues, x: number, wide: number, top: number): void {
	const stripes = f.small ? 3 : 5;
	const low = top - (f.small ? 15 : 10);
	const spread = (at: number): number => x + (at - x) * 1.14;
	for (let j = 0; j < stripes; j++) {
		const from = x - wide / 2 + (wide * j) / stripes;
		const to = from + wide / stripes;
		const col = j % 2 ? c.white : c.blank ? c.blind : c.rust;
		const [a, b] = [spread(from), spread(to)];
		area(f, col, [
			[from, top],
			[to, top],
			[b, low],
			[a, low]
		]);
		const scallop = `h${short(b - a)}a${short((b - a) / 2)} 3 0 0 1 ${short(a - b)} 0z`;
		f.path(col, `M${short(a)} ${short(-low - 0.3)}${scallop}`);
	}
}

export const FLAT_MARKET_HALL: Flat = roomy(hall, 90);
