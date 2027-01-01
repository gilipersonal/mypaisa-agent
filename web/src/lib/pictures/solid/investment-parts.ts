/** What the pictures of investments are built of (MA-503): their colours, a solid that turns green at the height its gain
 * began, the steel frame of what it fell by, and the small company building that stands by the dozen in a fund. */
import type * as THREE from 'three';
import type { Vec3 } from '#lib/world/types.ts';
import type { Bench, Corner2 } from '../bench.ts';
import { gainOf, half, levelOf, type InvestmentLook } from '../gain.ts';
import type { Paints } from '../paints.ts';
import type { SolidLook } from '../types.ts';

const PI = Math.PI;

/** What these pictures are told besides; only an island of many says the last. */
export interface SolidInvestmentLook extends SolidLook, InvestmentLook {
	/** One of a great crowd: a block with one band of glass, and a post for what it fell by. */
	tiny?: boolean | undefined;
}

/** How one part is painted. */
export interface Skin {
	col: THREE.Color;
	top?: THREE.Color;
	glow?: boolean;
}

export const mix = (from: THREE.Color, to: THREE.Color, much: number): THREE.Color => from.clone().lerp(to, much);

/** Its colours and what it says of its gain. */
export function dressOf(c: Paints, o: SolidInvestmentLook) {
	const { s } = o;
	const { night } = s;
	/** Gold under the blue light of the night turns to olive, so it is warmed before it is used. */
	const warm = (colour: THREE.Color): THREE.Color => {
		const warmer = colour.clone();
		if (!night) return warmer;
		warmer.r *= 1.6;
		warmer.b *= 0.55;
		return warmer;
	};
	const gain = gainOf(o);
	const [gold, ochre, tone, deep, lit] = [warm(c.gold), warm(c.paint), warm(c.tone), warm(c.deep), warm(c.lit)];
	const green = s.paint('c3');
	const leaf = night ? mix(green, gold, 0.08) : mix(s.paint('leaf'), green, 0.45);
	const straw = night
		? mix(s.paint('c4', 'pale'), s.paint('sand'), 0.35)
		: mix(s.paint('sand'), s.paint('c4', 'lit'), 0.3);
	const stone = mix(c.wall, c.pale, 0.25);
	const blind = mix(c.pale, lit, 0.35);
	const leafTop = night ? mix(green, c.white, 0.22) : mix(leaf, gold, 0.1);
	const leafPane = night ? mix(green, c.white, 0.5) : mix(s.paint('leaf'), c.white, 0.56);
	return {
		...c,
		...gain,
		s,
		gold,
		ochre,
		deep,
		lit,
		stone,
		leaf,
		leafTop,
		rust: mix(tone, ochre, 0.18),
		steel: night ? c.pale : c.line,
		straw,
		wicker: mix(straw, s.paint('c4'), 0.5),
		/** What rose. */
		fresh: { col: leaf, top: leafTop },
		/** Its windows: lit at night, and behind blinds where no gain is on record. */
		panes: gain.blank ? { col: blind } : { col: c.cab, glow: true },
		freshPanes: { col: leafPane, glow: true }
	} as const;
}
export type Dress = ReturnType<typeof dressOf>;

/* ---------- solids in two colours that meet at a level ---------- */

/** Less than this is not worth a solid of its own. */
const THIN = 0.004;

/** Lays a piece `high` high from `foot` in one colour up to the level and in another over it. */
export function parted(
	foot: number,
	high: number,
	level: number,
	[low, fresh]: readonly [Skin, Skin],
	lay: (foot: number, high: number, skin: Skin) => void
): void {
	const head = foot + high;
	if (level > foot + THIN) lay(foot, Math.min(high, level - foot), low);
	if (level < head - THIN) {
		const from = Math.max(foot, level);
		lay(from, head - from, fresh);
	}
}
export function partedBox(
	p: Bench,
	[w, h, d]: Vec3,
	[x, y, z]: Vec3,
	level: number,
	skins: readonly [Skin, Skin]
): void {
	parted(y, h, level, skins, (foot, high, skin) => p.box(w, high, d, { at: [x, foot, z], ...skin }));
}
export function partedCut(
	p: Bench,
	corners: readonly Corner2[],
	d: number,
	at: Vec3,
	level: number,
	[low, fresh]: readonly [Skin, Skin]
): void {
	const own = level - at[1];
	for (const [over, skin] of [
		[false, low],
		[true, fresh]
	] as const) {
		const part = half(corners, own, over);
		if (part.length > 2 && part.some(([, y]) => Math.abs(y - own) > THIN)) p.cut(part, d, { at, ...skin });
	}
}

/** The four corners of a plan, as signs. */
export const CORNERS = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1]
] as const;
export const SIDES = [-1, 1] as const;

/** What it fell by: posts and rings, and nothing in them. `thick` under 0.03 is for the small ones, with one ring seen
 * from the front and the right. */
export function frame(p: Bench, k: Dress, o: { w: number; d: number; h: number; at: Vec3; thick: number }): void {
	const { w, d, h, thick } = o;
	const [x, foot, z] = o.at;
	if (h < 0.01) return;
	const col = k.steel;
	const few = thick < 0.03;
	for (const [cx, cz] of CORNERS)
		p.box(thick, h, thick, { at: [x + (cx * (w - thick)) / 2, foot, z + (cz * (d - thick)) / 2], col });
	const rings = few ? 1 : Math.max(1, Math.round(h / 0.34));
	for (let i = 1; i <= rings; i++) {
		const y = foot + (h * i) / rings - thick;
		for (const side of few ? ([1] as const) : SIDES) {
			p.box(w, thick, thick, { at: [x, y, z + (side * (d - thick)) / 2], col });
			p.box(thick, thick, d, { at: [x + (side * (w - thick)) / 2, y, z], col });
		}
	}
}

/* ---------- a small company, one of many ---------- */

export type Roof = 'flat' | 'spire' | 'gable' | 'dome';
/** Where it stands, its width and height, its roof and its paint. */
export type Firm = readonly [x: number, z: number, w: number, h: number, roof: Roof, paint: 'rust' | 'ochre' | 'wall'];

/** Small buildings standing on `foot`. The part that rose is of what stands over it. */
export function firms(p: Bench, k: Dress, foot: number, plain: boolean, all: readonly Firm[]): void {
	for (const [x, z, w, h, roof, paint] of all) {
		const own = p.sub([x, 0, z]);
		const d = w * 0.86;
		if (k.empty) {
			frame(own, k, { w, d, h, at: [0, foot, 0], thick: 0.03 });
			continue;
		}
		const level = levelOf(foot + h, h, k.up);
		partedBox(own, [w, h + 0.2, d], [0, foot - 0.2, 0], level, [firmSkin(k, paint), k.fresh]);
		firmWindows(own, k, { w, d, h, foot, level, plain });
		if (k.down) frame(own, k, { w, d, h: h * k.down, at: [0, foot + h, 0], thick: 0.026 });
		else firmRoof(own.sub([0, foot + h, 0]), k, w, d, roof);
	}
}

function firmSkin(k: Dress, paint: Firm[5]): Skin {
	if (k.blank) return { col: k.stone, top: k.white };
	if (paint === 'wall') return { col: mix(k.wall, k.pale, 0.3), top: k.white };
	return { col: mix(k[paint], k.deep, 0.3), top: k[paint] };
}

/** Its windows one by one, on the three sides that are seen: in bands a small building reads as a layer cake. */
function firmWindows(
	p: Bench,
	k: Dress,
	o: { w: number; d: number; h: number; foot: number; level: number; plain: boolean }
): void {
	const { w, d, h, foot, level, plain } = o;
	const floors = Math.max(2, Math.round(h / (plain || k.down ? 0.42 : 0.24)));
	const high = (h / floors) * 0.56;
	const walls = [
		{ x: 0, z: d / 2, wide: w, turn: 0, across: SIDES },
		{ x: -w / 2, z: 0, wide: d, turn: -PI / 2, across: plain ? [0] : SIDES },
		{ x: w / 2, z: 0, wide: d, turn: PI / 2, across: plain ? [0] : SIDES }
	];
	for (let i = 0; i < floors; i++) {
		const skin = foot + (h * (i + 0.52)) / floors > level ? k.freshPanes : k.panes;
		for (const { x, z, wide, turn, across } of walls) {
			const wall = p.sub([x, foot + (h * (i + 0.24)) / floors, z], turn);
			for (const side of across)
				wall.add(new k.s.T.PlaneGeometry(wide * 0.27, high).translate(0, high / 2, 0), {
					at: [side * wide * 0.225, 0, 0.008],
					...skin
				});
		}
	}
}

function firmRoof(p: Bench, k: Dress, w: number, d: number, roof: Roof): void {
	const bright = k.up ? k.leafTop : k.blank ? k.stone : k.gold;
	switch (roof) {
		case 'spire':
			p.drum(w * 0.5, 0, w * 0.95, { sides: 4, turn: [0, PI / 4, 0], col: bright });
			break;
		case 'gable': {
			const eaves = w / 2 + 0.03;
			const col = k.up ? k.leaf : k.blank ? k.stone : k.rust;
			p.cut(
				[
					[-eaves, 0],
					[eaves, 0],
					[0, w * 0.5]
				],
				d + 0.05,
				{ col }
			);
			break;
		}
		case 'dome':
			p.drum(w * 0.46, w * 0.3, w * 0.24, { sides: 8, col: bright });
			p.drum(w * 0.3, 0, w * 0.16, { at: [0, w * 0.24, 0], sides: 8, col: bright });
			break;
		case 'flat':
			p.box(w + 0.05, 0.045, d + 0.05, { at: [0, -0.01, 0], col: k.white });
	}
}

/** The few blocks that stand for the companies in a crowd: [x, z, width, height]. */
export function blocksLow(
	p: Bench,
	k: Dress,
	foot: number,
	all: readonly (readonly [x: number, z: number, w: number, h: number, col?: THREE.Color])[]
): void {
	for (const [x, z, w, h, col = k.ochre] of all)
		partedBox(p, [w, h, w], [x, foot, z], levelOf(foot + h, h, k.up), [{ col: k.blank ? k.stone : col }, k.fresh]);
}
