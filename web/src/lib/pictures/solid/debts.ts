/** What was borrowed (MA-503), picked by the owner on 1 Jan 2027: the car a loan bought, a signed agreement with its pen, a
 * shopping bag with its price in three tags, a bank card, and a sack of money for any other loan. The homes that are owed
 * on are `homes.ts`'s. A loan's lines are read and a bag's tags filled as far as it is repaid. */
import type * as THREE from 'three';
import type { DebtPicWhat, OwedHomeWhat } from '#lib/wealth/what.ts';
import { clamp } from '#lib/world/flat/motion.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Vec3 } from '#lib/world/types.ts';
import type { Bench, Corner2 } from '../bench.ts';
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
	RUFF,
	SIGNED,
	STRING,
	TAG,
	tagsOf
} from '../debts-shapes.ts';
import type { Paints } from '../paints.ts';
import { momentOf } from '../term.ts';
import type { Solid, SolidLook, SolidPicture } from '../types.ts';
import { CREDIT_CARD } from './debts-card.ts';
import { CAR_LOAN } from './debts-cars.ts';
import { mark } from './debts-marks.ts';

const SIDES = [-1, 1] as const;

/* ---------- a personal loan: the page, and the pen that signed it ---------- */

/** The pen has written the name by here; then it comes to rest against the page. */
const WRITTEN = 0.75;

/** The name as far as it is written, and where the pen's tip is. */
function signature(s: Bench, c: Paints, t: number): Corner2 {
	const done = Math.min(1, t / WRITTEN) * (SIGNED.length - 1);
	return SIGNED.slice(1).reduce<Corner2>(
		(tip, [x, y], i) => {
			const much = clamp(done - i, 0, 1);
			if (!much) return tip;
			const [fx, fy] = SIGNED[i] ?? [x, y];
			const to: Corner2 = [fx + (x - fx) * much, fy + (y - fy) * much];
			s.bar([fx, fy, 0.07], [...to, 0.07], 0.1, { col: c.tone, sides: 4 });
			return to;
		},
		SIGNED[0] ?? [0, 0]
	);
}
/** A fountain pen, standing on its nib. */
function pen(p: Bench, c: Paints): void {
	const round = { sides: 9 };
	p.drum(0.02, 0.2, 0.55, { col: c.gold, sides: 4 })
		.drum(0.22, 0.25, 0.42, { ...round, at: [0, 0.53, 0], col: c.line })
		.drum(0.28, 0.28, 0.12, { ...round, at: [0, 0.95, 0], col: c.gold })
		.drum(0.28, 0.3, 1.25, { ...round, at: [0, 1.07, 0], col: c.tone })
		.drum(0.33, 0.33, 0.12, { ...round, at: [0, 2.32, 0], col: c.gold })
		.drum(0.33, 0.29, 1.35, { ...round, at: [0, 2.44, 0], col: c.deep })
		.drum(0.27, 0.14, 0.16, { ...round, at: [0, 3.79, 0], col: c.gold })
		.box(0.1, 1, 0.08, { at: [0, 2.66, 0.32], col: c.gold });
}
const loan: Solid = (p, c, o) => {
	const q = p.sub([-0.16, 0, 0], 0, 0.5);
	const s = q.sub([0, 0, -0.1], [-0.11, 0, 0]);
	s.cut(PAGE, 0.08, { at: [0.16, 0.02, -0.13], turn: [0, 0, -0.05], col: c.lit });
	s.cut(PAGE, 0.1, { col: c.white }).cut(EAR, 0.15, { col: c.lit });
	mark(s, moneyOf(o), { h: 1.15, deep: 0.08, nib: 0.17, at: [-0.72, 2.28, 0.06], col: c.tone });
	s.box(0.78, 0.17, 0.05, { at: [0.28, 2.98, 0.05], col: c.deep });
	s.box(0.9, 0.12, 0.05, { at: [0.34, 2.62, 0.05], col: c.pale });
	for (const { x, y, long, read } of linesOf(o))
		s.box(long, 0.12, read ? 0.06 : 0.05, { at: [x + long / 2, y, 0.05], col: read ? c.deep : c.pale });
	s.box(2.1, 0.05, 0.05, { at: [-0.1, 0.36, 0.05], col: c.deep });

	const t = momentOf(o);
	const [x, y] = signature(s, c, t);
	const back = Math.max(0, (t - WRITTEN) / (1 - WRITTEN));
	const rest = back * back * (3 - 2 * back);
	const at: Vec3 = [x + (PEN_AT - x) * rest, y * (1 - rest), 0.1 + 0.8 * rest];
	pen(q.sub(at, [0.3 - 0.55 * rest, 0, -0.45 + 0.15 * rest]), c);
};
const loanLow: Solid = (p, c) => {
	const s = p.sub([-0.16, 0, 0], 0, 0.5);
	s.cut(PAGE, 0.12, { col: c.white });
	s.box(0.9, 0.5, 0.05, { at: [-0.62, 2.95, 0.08], col: c.tone });
	s.box(2.3, 0.3, 0.05, { at: [0, 1.8, 0.08], col: c.pale });
	s.box(1.9, 0.3, 0.05, { at: [-0.2, 0.62, 0.08], col: c.tone });
	s.sub([PEN_AT, 0, 0.7], [-0.2, 0, -0.3])
		.drum(0.02, 0.3, 0.9, { col: c.gold, sides: 5 })
		.drum(0.31, 0.3, 3, { at: [0, 0.9, 0], col: c.tone, sides: 5 });
};

/* ---------- buy now, pay later: the shopping, and its price in three tags ---------- */

const bag: Solid = (p, c, o) => {
	const { T } = o.s;
	const { w, h, d } = BAG;
	const [x, z] = [w / 2, d / 2];
	const q = p.sub([0, 0, 0], 0, 0.5);
	/* Its sides are folded in towards the top. */
	const sides: Corner2[] = [
		[-x, -z],
		[x, -z],
		[x, 0],
		[x, z],
		[-x, z],
		[-x, 0]
	];
	const warp = (v: THREE.Vector3): void => {
		if (Math.abs(v.z) < 0.01) v.x *= 1 - (0.2 * v.y) / h;
	};
	q.lay(sides, h, { col: c.deep, top: c.tone, warp });
	const mouth = sides.map(([cx, cz]): Corner2 => [cx - Math.sign(cx) * (cz ? 0.07 : 0.36), cz - Math.sign(cz) * 0.07]);
	q.lay(mouth, 0.02, { at: [0, h, 0], col: c.line });
	/* Tissue paper, two sheets pulled up in points. */
	const back = '-0.95 0, 0.75 0, 0.86 0.34, 0.5 0.22, 0.22 0.5, -0.12 0.26, -0.5 0.56, -0.72 0.24, -1.02 0.36';
	q.cut(outline(back), 0.06, { at: [0, h - 0.05, -0.28], turn: [-0.16, 0, 0], col: c.shade });
	const near = '-0.9 0, 0.9 0, 1 0.44, 0.62 0.2, 0.3 0.32, 0.02 0.14, -0.36 0.36, -0.66 0.16, -0.96 0.24';
	q.cut(outline(near), 0.06, { at: [0.05, h - 0.05, 0.14], turn: [0.14, 0, 0], col: c.white });
	for (const side of SIDES)
		q.add(new T.TorusGeometry(0.62, 0.08, 5, 10, PI), {
			at: [0, h - 0.1, side * z],
			scale: [1, 1.5, 1],
			turn: [side * 0.1, 0, 0],
			col: c.wall
		});
	tags(q.sub([0, 0, z]), c, o);
};
/** They swing in on their string one after another; the strip at a tag's foot fills as its part is paid. */
function tags(p: Bench, c: Paints, o: SolidLook): void {
	STRING.slice(1).forEach(([x, y], i) => {
		const [fx, fy] = STRING[i] ?? [x, y];
		p.bar([fx, fy, 0.06], [x, y, 0.06], 0.06, { col: c.wall, sides: 4 });
	});
	const t = momentOf(o);
	tagsOf(o).forEach(({ at: [x, y], lean, paid }, i) => {
		const u = clamp(t * 1.6 - i * 0.3, 0, 1);
		const swing = Math.sin(u * 11) * 0.5 * (1 - u) * (1 - u);
		const tag = p.sub([x, y, 0.1 + (i % 2) * 0.05], [-0.7 * (1 - u), 0, lean + swing]);
		tag.cut(TAG, 0.08, { col: c.white }).disc(0.07, 0.1, { at: [0, -0.1, 0], col: c.line, sides: 6 });
		mark(tag, moneyOf(o), {
			h: 0.66,
			deep: 0.05,
			nib: 0.18,
			at: [0, paid === null ? -1.08 : -0.96, 0.05],
			col: c.deep
		});
		if (paid === null) return;
		tag.box(0.54, 0.2, 0.05, { at: [0, -1.3, 0.04], col: c.pale });
		if (paid) tag.box(0.54 * paid, 0.2, 0.07, { at: [-0.27 * (1 - paid), -1.3, 0.04], col: c.deep });
	});
}
const bagLow: Solid = (p, c) => {
	const q = p.sub([0, 0, 0], 0, 0.5);
	const handle = outline('-0.7 0, -0.5 0, -0.42 0.8, 0.42 0.8, 0.5 0, 0.7 0, 0.56 1, -0.56 1');
	q.box(BAG.w, BAG.h, BAG.d, { col: c.deep, top: c.tone }).cut(handle, 0.14, { at: [0, BAG.h, 0.6], col: c.wall });
	for (const [x, y] of outline('-0.84 0.95, 0 0.75, 0.84 0.95'))
		q.box(0.66, 1.3, 0.06, { at: [x, y, BAG.d / 2 + 0.02], col: c.white });
};

/* ---------- any other loan: a sack of money, and the tag with its rate ---------- */

/** How many folds its cloth has. */
const FOLDS = 12;
/** Gathered where it is tied, and a little flatter than it is wide. */
function gathered(v: THREE.Vector3): void {
	if (v.y > 1.55 && Math.hypot(v.x, v.z) > 0.05) {
		const fold = Math.round((Math.atan2(v.z, v.x) / TAU) * FOLDS);
		const out = fold % 2 ? 0.86 : 1.12;
		v.x *= out;
		v.z *= out;
	}
	v.z *= 0.86;
}
const sack: Solid = (p, c, o) => {
	const { T, night } = o.s;
	const q = p.sub([0, 0, 0], 0, 0.62);
	const jute = c.wall.clone().lerp(o.s.paint('c4'), 0.3);
	const dark = jute.clone().lerp(c.ink, 0.28);
	const spun = (line: readonly Corner2[]) =>
		new T.LatheGeometry(
			line.map(([x, y]) => new T.Vector2(x, y)),
			FOLDS
		);
	q.add(spun(BELLY), { col: dark, top: jute, rough: 0.05, warp: gathered });
	q.add(spun(RUFF), { col: dark, top: jute.clone().lerp(c.white, 0.4), rough: 0.05, warp: gathered });
	q.add(new T.TorusGeometry(0.36, 0.1, 5, 10).rotateX(PI / 2), { at: [0, 2.14, 0], scale: [1, 1, 0.9], col: c.tone });
	/* The sign lies on its belly, so it is as round as that. */
	mark(q.sub([-0.22, 0.28, 1.12], [-0.08, -0.14, 0]), moneyOf(o), {
		h: 1.3,
		deep: 0.36,
		nib: 0.17,
		col: night ? c.line : c.deep,
		warp: (v) => {
			v.z -= 0.26 * v.x * v.x + 0.2 * Math.pow(v.y - 0.5, 2);
		}
	});
	q.bar([0.3, 2.12, 0.16], [1.1, 1.76, 0.86], 0.09, { col: c.tone, sides: 4 });
	const tag = q.sub([1.1, 1.86, 0.86], [-0.14, 0.12, 0.12], 1.46);
	tag
		.cut(RATE, 0.1, { col: c.deep, top: c.tone, bevel: 0.02 })
		.disc(0.08, 0.13, { at: [0, -0.08, 0], col: c.gold, sides: 8 });
	mark(tag, PER_CENT, { h: 0.8, deep: 0.07, nib: 0.18, at: [0, -1.12, 0.06], col: c.white });
	/* Two coins that fell out. */
	q.drum(0.42, 0.42, 0.15, { at: [-1.2, 0, 1], col: c.gold, sides: 12 });
	q.drum(0.42, 0.42, 0.15, { at: [-1.06, 0.15, 1.06], col: c.gold.clone().lerp(c.white, 0.25), sides: 12 });
};
const sackLow: Solid = (p, c, { s }) => {
	const jute = c.wall.clone().lerp(s.paint('c4'), 0.3);
	p.sub([0, 0, 0], 0, 0.62)
		.drum(1, 1.34, 0.7, { col: jute.clone().lerp(c.ink, 0.28), sides: 7 })
		.drum(1.34, 0.36, 1.46, { at: [0, 0.7, 0], col: jute, sides: 7 })
		.drum(0.36, 0.8, 0.56, { at: [0, 2.16, 0], col: c.wall, sides: 6 })
		.box(0.5, 0.8, 0.1, { at: [-0.1, 0.5, 1.2], col: c.deep })
		.box(1.2, 1.7, 0.1, { at: [1.1, 0.1, 1], turn: [0, 0.12, 0.12], col: c.deep });
};

/* ---------- all of them ---------- */

/** Gold turns olive under the blue light of the night, so it is warmed before anything is built. */
function atDusk(c: Paints, night: boolean): Paints {
	if (!night) return c;
	const gold = c.gold.clone();
	return { ...c, gold: gold.setRGB(gold.r * 1.6, gold.g * 1.08, gold.b * 0.55) };
}
const byLight =
	(build: Solid): Solid =>
	(p, c, o) => {
		build(p, atDusk(c, o.s.night), o);
	};
const picture = ({ draw, low = draw, ...more }: SolidPicture): SolidPicture => ({
	draw: byLight(draw),
	low: byLight(low),
	...more
});
/** It moves as evenly as the moment passes. */
const evenly = (t: number): number => t;

export const DEBTS: Record<Exclude<DebtPicWhat, OwedHomeWhat>, SolidPicture> = {
	car_loan: picture(CAR_LOAN),
	personal_loan: picture({ draw: loan, low: loanLow, move: evenly }),
	bnpl: picture({ draw: bag, low: bagLow, move: evenly }),
	credit_card: picture(CREDIT_CARD),
	other_loan: picture({ draw: sack, low: sackLow })
};
