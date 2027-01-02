/** What the loan bought, as the drawn island has it (MA-505): its picture on Debts (MA-503), the lender's key at a home's
 * gate, and what grows round it. */
import { buildOf, type AnyHome } from '#lib/pictures/homes-form.ts';
import type { Build as HomeBuild } from '#lib/pictures/homes-form.ts';
import { flatOf } from '#lib/pictures/flat/pictures.ts';
import { PicPen } from '#lib/pictures/pen.ts';
import type { Look } from '#lib/pictures/types.ts';
import type { HomeWhat } from '#lib/wealth/what.ts';
import { Pen, type Shape } from '#lib/world/flat/pen.ts';
import { HUB } from '../../through/size.ts';
import { clamp, mix } from '../../through/sums.ts';
import type { Vec3 } from '../../through/types.ts';
import { cardWords, FACE, printBack, printFront, shapePaper } from './faces.ts';
import { tagOff } from './falls.ts';
import { faceOf, filled, group, lineOf, oval, placed, stroked, type Frame, type Paints } from './flat-pen.ts';
import type { Model } from './look.ts';
import { CARD, PLOT } from './measure.ts';

/** Behind the thing, the thing, and before it. */
export type FlatStand = (f: Frame) => Shape[];

const HOMES: Record<HomeBuild, HomeWhat> = {
	houseUK: 'house',
	houseIN: 'house',
	flatUK: 'flat',
	flatIN: 'flat',
	villa: 'villa',
	plot: 'plot',
	building: 'building'
};

/** The lender's key and its tag as they hang at the gate, in the key's own units: the same as in the pictures of a home
 * that is owed, but in two, because here the tag comes off. */
function keyShapes(tone: Model['tone'], night: boolean): { key: Shape[]; tag: Shape[] } {
	const pen = (): PicPen => new PicPen({ tone, night, small: false });
	const k = pen();
	const dark = 'tone-dark';
	const gold = night ? k.mix('gold', 'ink', 0.12) : 'gold';
	k.rect(dark, -0.72, -3.5, 0.2, 3.5);
	k.rect(dark, -0.82, -3.6, 0.4, 0.14);
	k.oval('gold', -0.62, -3.72, 0.13);
	k.rect(dark, -0.66, -3.26, 1, 0.15);
	k.line(dark, 'M-0.62 -2.6L-0.1 -3.14', 0.1);
	k.line(dark, 'M0.12 -3.2v0.3', 0.08);
	k.path(gold, 'M0.12 -2.9a0.52 0.52 0 1 1 -0.001 0ZM0.12 -2.64a0.26 0.26 0 1 0 0.001 0Z');
	k.rect(gold, 0.02, -1.9, 0.2, 1.34);
	k.rect(k.mix('gold', dark, 0.35), -0.07, -1.86, 0.38, 0.14);
	k.rect(gold, 0.16, -0.78, 0.42, 0.22);
	k.rect(gold, 0.16, -1.16, 0.32, 0.22);
	const t = pen();
	t.line(dark, 'M0.2 -2.0L0.44 -1.86', 0.05);
	t.group('translate(0.42 -2.02) rotate(-17)', () => {
		t.path('tone', 'M-0.18 0H0.18L0.44 0.26V1.22H-0.44V0.26Z');
		t.path('white', 'M-0.15 0.06H0.15L0.37 0.29V1.15H-0.37V0.29Z');
		t.path(dark, 'M-0.28 0.679L0 0.466L0.28 0.679ZM-0.28 1.06h0.56v-0.078h-0.56Z');
		for (const x of [-0.235, -0.045, 0.146]) t.rect(dark, x, 0.713, 0.09, 0.246);
		t.oval(dark, 0, 0.17, 0.055);
	});
	return { key: k.shapes, tag: t.shapes };
}

/* ---------- what grows ---------- */

/** One high, its foot at 0. */
const treeOf = (c: Paints): Shape[] => [
	stroked(c.pen.c('leaf-dark'), 'M0 0V-.52M0 -.3L.17 -.56M0 -.26L-.15 -.52', 0.07),
	oval(c.leafDeep, -0.2, -0.56, 0.18, 0.16),
	oval(c.leafDeep, 0.21, -0.58, 0.17, 0.15),
	oval(c.leaf, 0, -0.68, 0.25, 0.23),
	oval(c.leafLit, 0.08, -0.77, 0.15, 0.12)
];
const bushOf = (c: Paints): Shape[] => [
	oval(c.leafDeep, -0.7, -0.35, 0.66, 0.5),
	oval(c.leafDeep, 0.75, -0.38, 0.72, 0.52),
	oval(c.leaf, 0, -0.5, 1, 0.75),
	oval(c.leafLit, 0.15, -0.8, 0.55, 0.36)
];

interface Plant {
	kids: Shape[];
	x: number;
	z: number;
	k: number;
	/** How large it is on the first day, as a part of its full size. */
	from: number;
}
const grown = (f: Frame, age: number, { kids, x, z, k, from }: Plant): Shape => {
	const at = f.on([x, PLOT, z]);
	return placed(kids, at, at.k * k * mix(from, 1, Math.pow(clamp(age, 0, 1), 0.7)), 'thing');
};
type Spot = readonly [x: number, z: number, k: number];
const GARDEN: Record<Model['build']['scene'], { trees: readonly Spot[]; bushes: readonly Spot[] }> = {
	home: {
		trees: [
			[-1.3, -3, 2.6],
			[1.95, -2.55, 3.3],
			[-2.95, -0.9, 2.9]
		],
		bushes: [
			[3.1, -0.5, 0.3],
			[-3.1, 0.75, 0.3],
			[-1.75, 2.25, 0.28],
			[1.6, 2.3, 0.25]
		]
	},
	car: {
		trees: [
			[1.5, -2.75, 3.6],
			[-2.1, -2.5, 2.5]
		],
		bushes: [
			[3.3, -1, 0.28],
			[-3.15, 0.95, 0.26],
			[2.95, 1.35, 0.32]
		]
	},
	letter: {
		trees: [
			[-2.75, -1.55, 2.5],
			[2.9, -1.3, 1.7]
		],
		bushes: [
			[-3, 0.1, 0.32],
			[3.05, 0.15, 0.3],
			[1.9, 0.9, 0.22]
		]
	},
	card: {
		trees: [],
		bushes: [
			[-3, -1.1, 0.36],
			[2.8, -1.6, 0.36],
			[-2.75, 1.5, 0.34],
			[2.7, 1.6, 0.32]
		]
	}
};

/* ---------- a home's fence ---------- */

function fence(f: Frame, c: Paints): Shape[] {
	const r = HUB - 0.24;
	const k = f.on([0, 0, r]).k;
	const run = (from: number, to: number): string => {
		const count = Math.round((Math.abs(to - from) * r) / 0.26);
		const at = (i: number, y: number) =>
			f.on([Math.sin(mix(from, to, i / count)) * r, PLOT + y, Math.cos(mix(from, to, i / count)) * r]);
		const all = Array.from({ length: count + 1 }, (_, i) => i);
		return [
			...all.map((i) => lineOf([at(i, 0), at(i, 0.44)])),
			lineOf(all.map((i) => at(i, 0.13))),
			lineOf(all.map((i) => at(i, 0.3)))
		].join('');
	};
	return [stroked(c.wall, run(0.17, 1) + run(-0.17, -1.5), k * 0.07, 'thing')];
}

/* ---------- a card ---------- */

/** It is turned by narrowing it; its far side is a little darker. */
function card(m: Model, c: Paints, night: boolean): FlatStand {
	const made = new Map<string, Shape[]>();
	const sideOf = (back: boolean, hidden: boolean): Shape[] => {
		const key = `${String(back)} ${String(hidden)}`;
		const there = made.get(key);
		if (there) return there;
		const sheet = shapePaper();
		if (m.held.card) (back ? printBack : printFront)(sheet.paper, cardWords(m.d, m.held.card, hidden, m.known), night);
		const pen = new Pen();
		const rx = (CARD.r / CARD.w) * FACE.w;
		pen.within({ tag: 'rect', at: { width: FACE.w, height: FACE.h, rx } }, (p) => {
			p.shapes.push(...sheet.shapes);
		});
		made.set(key, pen.shapes);
		return pen.shapes;
	};
	return (f) => {
		const facing = Math.cos(f.turn);
		const middle = f.on([0, CARD.foot + CARD.h / 2, 0]);
		const wide = CARD.w * middle.k * Math.max(0.02, Math.abs(facing));
		const high = CARD.h * middle.k;
		const [x, y] = [middle.x - wide / 2, middle.y - high / 2];
		const scale = `scale(${(wide / FACE.w).toFixed(5)} ${(high / FACE.h).toFixed(5)})`;
		const edge = Math.sin(f.turn) * 0.16 * middle.k;
		const rx = (CARD.r / CARD.w) * FACE.w;
		const slab = (fill: string, opacity: number): Shape => ({
			tag: 'rect',
			at: { width: FACE.w, height: FACE.h, rx, fill, opacity },
			kids: []
		});
		const foot = (w: number, low: number, tall: number, fill: string): Shape => {
			const at = [
				[-w, low],
				[w, low],
				[w, low + tall],
				[-w, low + tall]
			].map(([px = 0, py = 0]) => f.on([px, py, 0.6]));
			return filled(fill, faceOf(at), 'thing');
		};
		return [
			foot(1.95, PLOT, 0.3, c.stone),
			foot(1.65, 0.38, 0.34, c.wall),
			group([slab(c.stone, 1)], { transform: `translate(${(x + edge).toFixed(1)} ${y.toFixed(1)}) ${scale}` }, 'thing'),
			group(
				[...sideOf(facing < 0, f.pose.hidden > 0.5), slab(c.ink, 0.34 * (1 - Math.abs(facing)))],
				{ transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) ${scale}` },
				'thing'
			)
		];
	};
}

/* ---------- the thing ---------- */

/** A block of flats, or a home being built, is as high as its picture goes: it stands a little smaller. */
const isBlock = (m: Model): boolean => /^(flat|building)/.test(buildOf(m.held.what as AnyHome, m.look(false)));

/** How wide each picture's box of a hundred is on the island, and where its foot is. */
const LAID: Record<'home' | 'block' | 'car' | 'letter', { at: Vec3; wide: number }> = {
	home: { at: [-0.5, PLOT, 0.55], wide: 5.4 },
	block: { at: [-0.5, PLOT, 0], wide: 4.5 },
	car: { at: [0.05, PLOT, 0.3], wide: 5.2 },
	letter: { at: [-0.1, PLOT, -0.1], wide: 4.4 }
};
const KEY: { at: Vec3; k: number } = { at: [2.72, PLOT, 0.92], k: 0.78 };

function pictureOf(m: Model, said: Look, night: boolean): Shape[] {
	const look = { ...said, night, small: false, tone: m.tone };
	if (m.build.scene !== 'home') return flatOf(m.held.what, look);
	const build = buildOf(m.held.what as AnyHome, look);
	const country = build.endsWith('IN') ? 'IN' : build.endsWith('UK') ? 'UK' : look.country;
	return flatOf(HOMES[build], { ...look, ...(country && { country }) });
}

export function flatStand(c: Paints, m: Model, night: boolean): FlatStand {
	const { scene } = m.build;
	const { trees, bushes } = GARDEN[scene];
	const [tree, bush] = [treeOf(c), bushOf(c)];
	const plants: Plant[] = [
		...trees.map(([x, z, k]) => ({ kids: tree, x, z, k: k * 1.05, from: scene === 'home' ? 0.42 : 1 })),
		...bushes.map(([x, z, k]) => ({ kids: bush, x, z, k, from: scene === 'home' ? 0.4 : 1 }))
	].sort((a, b) => a.z - b.z);
	const grow = (f: Frame, which: (z: number) => boolean): Shape[] =>
		plants.filter(({ z }) => which(z)).map((plant) => grown(f, scene === 'home' ? m.held.age(f.pose.pos) : 1, plant));
	const front = scene === 'card' ? card(m, c, night) : picture(m, night);
	return (f) => [
		...grow(f, (z) => z < 0),
		...front(f),
		...(scene === 'home' ? fence(f, c) : []),
		...grow(f, (z) => z >= 0)
	];
}

/** A picture has one side: as the island leans it is pushed a little, and no more. */
function picture(m: Model, night: boolean): FlatStand {
	const { scene } = m.build;
	const laid = LAID[scene === 'card' ? 'letter' : scene === 'home' && isBlock(m) ? 'block' : scene];
	const made = new Map<number | undefined, Shape[]>();
	const hung = scene === 'home' ? keyShapes(m.tone, night) : null;
	const shapes = (look: Look): Shape[] => {
		const there = made.get(look.full) ?? pictureOf(m, look, night);
		made.set(look.full, there);
		return there;
	};
	return (f) => {
		const [x, y, z] = laid.at;
		const lean = m.held.dial.whole ? Math.sin(f.turn) * 0.12 : f.pose.sway * 0.4;
		const at = f.on([x + lean, y, z]);
		const own = placed(shapes(m.look(f.pose.hidden > 0.5, f.pose.pos)), at, (at.k * laid.wide) / 100, 'thing');
		if (!hung) return [own];
		const gate = f.on([KEY.at[0] + lean, KEY.at[1], KEY.at[2]]);
		const k = gate.k * KEY.k;
		const e = tagOff(f.pose.free);
		const tag = placed(hung.tag, { x: gate.x + e * 0.8 * k, y: gate.y + e * 1.4 * k }, k, 'key');
		return [own, placed(hung.key, gate, k, 'key'), group([tag], { opacity: clamp(1 - e * e, 0, 1) })];
	};
}
