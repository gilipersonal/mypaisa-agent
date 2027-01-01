/** What was borrowed, drawn flat (MA-503): the same five things as in 3D, and under 64 px in fewer, bolder shapes. The
 * homes that are owed on are `homes.ts`'s. */
import type { DebtPicWhat, OwedHomeWhat } from '#lib/wealth/what.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import { arc } from '../bench.ts';
import type { Corner2 } from '../bench.ts';
import {
	BAG,
	BELLY,
	EAR,
	linesOf,
	moneyOf,
	outline,
	PAGE,
	PEN_AT,
	PER_CENT,
	RATE,
	SIGNED,
	STRING,
	TAG,
	tagsOf
} from '../debts-shapes.ts';
import type { Line } from '../debts-shapes.ts';
import type { PicPen } from '../pen.ts';
import type { Flat, Look } from '../types.ts';
import { creditCard } from './debts-card.ts';
import { carLoan } from './debts-cars.ts';
import { huesOf, look } from './debts-eye.ts';
import type { Hues, Spot } from './debts-eye.ts';

const standing = (line: Line, z: number): Vec3[] => line.map(([x, y]): Vec3 => [x, y, z]);
const level = (from: number, to: number, y: number, z: number): Vec3[] => [
	[from, y, z],
	[to, y, z]
];

/* ---------- a personal loan: the page, and the pen that signed it ---------- */

const personalLoan: Flat = (f, o) => {
	const { deep, shade } = huesOf(f);
	look(f, -0.3, 0.16, (q) => {
		const s = q.sub([0, 0, -0.1], [-0.11, 0, 0]);
		s.sub([0.16, 0.02, -0.13], [0, 0, -0.05]).cut('tone-lit', PAGE, 0);
		s.cut('white', PAGE, 0.05, { deep: 0.14, side: shade }).cut(f.mix('tone-lit', 'white', 0.25), EAR, 0.06);
		if (f.small) {
			s.sign('tone', moneyOf(o), [-0.5, 1.7], 1.55, 0.06, 0.2);
			const name = outline('-1 0.55, -0.7 1.05, -0.45 0.6, -0.1 0.95, 0.15 0.62, 0.5 0.75');
			s.line('tone', standing(name, 0.06), 4.6);
		} else written(s, o, deep);
		pen(q.sub([PEN_AT, 0, 0.9], [-0.25, 0, -0.3]), f.small, deep);
	});
};
function written(s: Spot, o: Look, deep: Hues['deep']): void {
	s.sign('tone', moneyOf(o), [-0.72, 2.28], 1.15, 0.06, 0.17);
	s.line(deep, level(0, 0.58, 3.06, 0.06), 4).line('tone-pale', level(0, 0.7, 2.68, 0.06), 2.8);
	for (const { x, y, long, read } of linesOf(o))
		s.line(read ? deep : 'tone-pale', level(x + 0.05, x + long - 0.05, y + 0.06, 0.06), 2.8);
	s.line(deep, level(-1.15, 0.95, 0.38, 0.06), 1.3).line('tone', standing(SIGNED, 0.06), 2.4);
}
function pen(e: Spot, small: boolean, deep: Hues['deep']): void {
	const k = small ? 1.3 : 1;
	const thick = (from: number, to: number): Corner2 => [from * k, to * k];
	e.rod('gold', [0, 0.55], [0.02, 0.2 * k])
		.rod('tone-dark', [0.5, 0.97], thick(0.22, 0.25))
		.rod('tone', [0.95, 2.34], thick(0.28, 0.3), 'tone-lit')
		.rod(deep, [2.34, 3.8], thick(0.33, 0.29), 'tone')
		.rod('gold', [3.79, 3.95], thick(0.27, 0.15));
	if (small) {
		e.rod('gold', [2.2, 2.5], [0.42, 0.42]);
		return;
	}
	e.rod('gold', [0.95, 1.08], [0.29, 0.29]).rod('gold', [2.3, 2.46], [0.34, 0.34]);
	e.line(
		'gold',
		[
			[0.05, 2.6, 0.32],
			[0.05, 3.6, 0.32]
		],
		2.2
	);
}

/* ---------- buy now, pay later: the shopping, and its price in three tags ---------- */

const bnpl: Flat = (f, o) => {
	const hues = huesOf(f);
	look(f, -0.34, 0.2, (q) => {
		bag(q, f, hues);
		tags(q, f, hues, o);
	});
};
function bag(q: Spot, f: PicPen, { deep, shade }: Hues): void {
	const { h } = BAG;
	const [x, z] = [BAG.w / 2, BAG.d / 2];
	/** Where its sides are folded in, at the top. */
	const fold = x * 0.8;
	const handle = (side: 1 | -1, colour: Hues['shade'] | 'cream', wide: number): void => {
		const loop = arc(0, 0, 1, PI, 0, 14).map(([cx, cy]): Vec3 => [cx * 0.62, h - 0.12 + cy * 0.95, side * z]);
		q.line(colour, loop, wide);
	};
	q.face(f.mix(deep, 'tone-dark', 0.3), [
		[-x, 0, -z],
		[-x, 0, 0],
		[-fold, h, 0],
		[-x, h, -z]
	]);
	q.face(f.mix(deep, 'tone', 0.3), [
		[-x, 0, 0],
		[-x, 0, z],
		[-x, h, z],
		[-fold, h, 0]
	]);
	q.face('tone-dark', [
		[-x, h, -z],
		[x, h, -z],
		[fold, h, 0],
		[x, h, z],
		[-x, h, z],
		[-fold, h, 0]
	]);
	handle(-1, shade, f.small ? 5 : 3.4);
	tissue(q, shade);
	q.cut('tone', outline(`${String(-x)} 0, ${String(x)} 0, ${String(x)} ${String(h)}, ${String(-x)} ${String(h)}`), z);
	if (!f.small) q.box(f.mix('tone', 'tone-lit', 0.45), [0, h - 0.3], [BAG.w, 0.3], z);
	handle(1, 'cream', f.small ? 6 : 3.8);
}
/** Two sheets of tissue paper, pulled up in points. */
function tissue(q: Spot, shade: Hues['shade']): void {
	const { h } = BAG;
	const far = '-1.02 0.4, -0.72 0.26, -0.5 0.6, -0.12 0.3, 0.22 0.54, 0.5 0.24, 0.86 0.38';
	q.face(shade, [[-0.95, h - 0.1, -0.28], ...lifted(far, -0.3), [0.8, h - 0.1, -0.28]]);
	const near = '-0.96 0.26, -0.66 0.16, -0.36 0.4, 0.02 0.16, 0.3 0.34, 0.62 0.22, 1 0.46';
	q.face('white', [[-0.9, h - 0.3, 0.2], ...lifted(near, 0.2), [0.95, h - 0.3, 0.2]]);

	function lifted(points: string, z: number): Vec3[] {
		return outline(points).map(([x, y]): Vec3 => [x, h + y, z]);
	}
}
/** Small, the three hang level, a little wider apart and with no sign, so that three stay three. */
function tags(q: Spot, f: PicPen, { deep }: Hues, o: Look): void {
	const { small } = f;
	const z = BAG.d / 2;
	q.line('cream', standing(STRING, z + 0.05), small ? 0.1 : 1.5);
	const [foot, strip] = small ? [-1.36, 0.34] : [-1.32, 0.22];
	for (const { at, lean, paid } of tagsOf(o)) {
		const tag = small
			? q.sub([at[0] * 1.06, at[1] + 0.1, z + 0.1], [0, 0, 0], 1.06)
			: q.sub([...at, z + 0.1], [0, 0, lean]);
		tag.cut('white', TAG, 0, { deep: 0.06, side: 'tone-pale' });
		tag.disc('tone-dark', [0, small ? -0.24 : -0.12], small ? 0.13 : 0.08, 0.02, 10);
		if (!small) tag.sign(deep, moneyOf(o), [0, paid === null ? -1.1 : -0.96], 0.68, 0.02, 0.18);
		if (paid === null) continue;
		tag.box('tone-pale', [0, foot], [0.56, strip], 0.02);
		if (paid) tag.box(deep, [-0.28 * (1 - paid), foot], [0.56 * paid, strip], 0.03);
	}
}

/* ---------- any other loan: a sack of money, and the tag with its rate ---------- */

const otherLoan: Flat = (f, o) => {
	const { small, night } = f;
	const { deep } = huesOf(f);
	const jute = f.mix('cream', 'c4', 0.16);
	const dim = f.mix(jute, 'ink', night ? 0.16 : 0.1);
	const dark = f.mix(jute, 'ink', night ? 0.34 : 0.24);
	look(f, 0, 0.1, (q) => {
		/* Its mouth, the far edge first. */
		q.cut(dark, outline('-0.86 2.74, -0.44 2.62, 0 2.56, 0.44 2.62, 0.86 2.74, 0.46 2.86, 0 2.82, -0.46 2.88'), 0);
		const mouth = '0.34 2.14, 0.52 2.42, 0.86 2.74, 0.42 2.6';
		q.cut(jute, outline(`-0.34 2.14, ${mouth}, 0 2.68, -0.42 2.58, -0.86 2.74, -0.52 2.42`), 0);
		q.cut(dim, outline(`0.06 2.14, ${mouth}`), 0);
		/* Its belly, lit from the left. */
		const belly = (from: number, to: number): Corner2[] => {
			const half = BELLY.slice(1);
			const edge = (much: number): Corner2[] => half.map(([x, y]): Corner2 => [x * much, y]);
			return [...edge(from), ...edge(to).reverse()];
		};
		q.cut(jute, belly(-1, 1), 0).cut(f.mix(jute, 'white', 0.45), belly(-1, -0.42), 0);
		q.cut(dim, belly(0.3, 1), 0).cut(dark, belly(0.74, 1), 0);
		if (!small)
			for (const fold of ['-0.2 2.06, -0.5 1.62', '0.08 2.06, 0.1 1.62', '0.24 2.06, 0.62 1.62'])
				q.line(dark, standing(outline(fold), 0), 1.4);
		q.line('tone', standing(outline('-0.38 2.16, 0 2.1, 0.38 2.16'), 0), small ? 7 : 5.4);
		q.sign(night ? 'tone-dark' : deep, moneyOf(o), [-0.34, 0.24], small ? 1.45 : 1.3, 0, small ? 0.19 : 0.17);
		q.line('tone', standing(outline('0.3 2.12, 1.02 1.74'), 0), small ? 3 : 1.8);
		rate(q.sub([1.08, 1.8, 0], [0, 0, 0.12], small ? 1.6 : 1.44), small, deep);
		coins(q, f);
	});
};
function rate(tag: Spot, small: boolean, deep: Hues['deep']): void {
	tag.cut(deep, RATE, 0.05);
	if (!small) {
		tag.disc('gold', [0, -0.1], 0.09, 0.06, 10).sign('white', PER_CENT, [0, -1.1], 0.8, 0.06, 0.16);
		return;
	}
	tag
		.line('white', standing(outline('-0.2 -1.04, 0.2 -0.26'), 0.06), 4.6)
		.disc('white', [-0.22, -0.42], 0.16, 0.06, 12)
		.disc('white', [0.22, -0.9], 0.16, 0.06, 12);
}
/** Two coins that fell out, one on the other. */
function coins(q: Spot, f: PicPen): void {
	const r = 0.44;
	const lying = (x: number, y: number, from: number, to: number, sides: number): Corner2[] =>
		arc(x, 0, r, from, to, sides).map(([cx, cy]): Corner2 => [cx, y + cy * 0.3]);
	for (const [x, y, face] of [
		[-1.2, 0, 'gold'],
		[-1.06, 0.17, f.mix('gold', 'white', 0.3)]
	] as const) {
		const edge: Corner2[] = [...lying(x, y, PI, TAU, 10), [x + r, y + 0.16], [x - r, y + 0.16]];
		q.cut(f.mix('gold', 'c4', 0.45), edge, 0).cut(face, lying(x, y + 0.16, 0, TAU, 20), 0);
	}
}

export const DEBTS: Record<Exclude<DebtPicWhat, OwedHomeWhat>, Flat> = {
	car_loan: carLoan,
	personal_loan: personalLoan,
	bnpl,
	credit_card: creditCard,
	other_loan: otherLoan
};
