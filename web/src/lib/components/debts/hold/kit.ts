/** What a held island is built with in 3D (MA-505): its colours, stones cut to a round path, and what grows beside it.
 * three.js comes in with the paint, never imported. */
import type * as THREE from 'three';
import { benchOf, type Bench } from '#lib/pictures/bench.ts';
import { paintsOf } from '#lib/pictures/paints.ts';
import type { PicTone } from '#lib/pictures/types.ts';
import { solidOf, type Corner } from '#lib/world/shapes.ts';
import type { Builder, Stuff } from '#lib/world/types.ts';
import { mix } from '../../through/sums.ts';
import type { Pose } from '../../through/types.ts';

export function huesOf(s: Stuff, tone: PicTone) {
	const of = (own: PicTone) => {
		const c = paintsOf(s, own);
		return { ...c, tile: c.tone.clone().lerp(c.line, 0.3) };
	};
	const own = of(tone);
	const green = of('leaf');
	return {
		...own,
		green,
		stone: s.paint('stone', 'pale'),
		sand: s.paint('sand'),
		/** The turf. */
		ground: green.pale.clone().lerp(green.lit, s.night ? 0.7 : 0.55),
		iron: own.ink.clone().lerp(s.paint('stone', 'lit'), s.night ? 0.55 : 0.2)
	};
}
export type Hues = ReturnType<typeof huesOf>;
export type Leaf = Hues['green'];

/** A place to build in, everything in it poured into one heap. */
export const placeIn = (s: Stuff, heap: Builder): Bench => benchOf(s, heap, heap, new s.T.Matrix4());

/** A heap that puts each solid, by its middle, into the heap of its part. */
export function sorted<K extends string>(s: Stuff, where: (middle: THREE.Vector3) => K) {
	const heaps = new Map<K, Builder>();
	const middle = new s.T.Vector3();
	const all: Builder = {
		...s.build(),
		add(geometry, o) {
			geometry.computeBoundingBox();
			geometry.boundingBox?.getCenter(middle);
			const key = where(middle);
			const heap = heaps.get(key) ?? s.build();
			heaps.set(key, heap);
			heap.add(geometry, o);
			return all;
		}
	};
	return { all, done: (key: K): THREE.Group => heaps.get(key)?.done(key) ?? new s.T.Group() };
}

/** A stone of a round path: from radius `a` to `b`, from one angle to another (0 is the front, a quarter turn the right). */
export function wedge(
	s: Stuff,
	[a, b]: readonly [number, number],
	[from, to]: readonly [number, number],
	high: number,
	foot = 0
): THREE.BufferGeometry {
	const at = (r: number, turn: number, y: number): Corner => [Math.sin(turn) * r, y, Math.cos(turn) * r];
	const ring = (y: number): [Corner, Corner, Corner, Corner] => [
		at(a, from, y),
		at(b, from, y),
		at(b, to, y),
		at(a, to, y)
	];
	const [A, B, C, D] = ring(foot + high);
	const [e, f, g, h] = ring(foot);
	return solidOf(s.T, [
		[A, B, C],
		[A, C, D],
		[f, g, C],
		[f, C, B],
		[e, f, B],
		[e, B, A],
		[g, h, D],
		[g, D, C],
		[h, e, A],
		[h, A, D]
	]);
}

/** A garden tree one unit high: a trunk that forks and a crown of facets; `fruit` is how much hangs in it. */
export function gardenTree(place: Bench, c: Leaf, die: () => number, tint: number, fruit = 0): void {
	const p = place.sub([0, 0, 0], die() * 6, 1 / 3);
	const col = c.tile.clone().lerp(c.tone, tint);
	const top = c.tone.clone().lerp(c.lit, 0.4 + tint * 0.5);
	p.drum(0.17, 0.1, 1.5, { col: c.line, sides: 7 })
		.bar([0, 0.95, 0], [0.5, 1.7, 0.1], 0.1, { col: c.line })
		.bar([0, 0.8, 0], [-0.46, 1.6, -0.06], 0.09, { col: c.line });
	const sides = [
		[0.66, 1.84, 0.14, 0.52],
		[-0.64, 1.78, 0.06, 0.56],
		[0.05, 1.74, 0.58, 0.48],
		[0.1, 1.76, -0.58, 0.52]
	] as const;
	for (const [x, y, z, r] of [[0, 2.2, 0, 0.78], ...sides, [0.42, 2.34, -0.24, 0.46], [-0.4, 2.42, 0.2, 0.44]] as const)
		p.ball(r * (0.94 + die() * 0.14), {
			at: [x, y, z],
			turn: [die() * 3, die() * 3, 0],
			scale: [1, 0.88, 1],
			col,
			top,
			rough: 0.05
		});
	for (let i = 0; i < fruit; i++) {
		const [x, y, z, r] = sides[i % sides.length] ?? sides[0];
		const round = Math.atan2(x, z) + (die() - 0.5) * 1.5;
		const up = (die() - 0.62) * 0.9;
		const out = Math.cos(up) * r * 0.95;
		const at = [x + Math.sin(round) * out, y + Math.sin(up) * r * 0.84, z + Math.cos(round) * out] as const;
		p.ball(0.07, { at, fine: 0, col: c.gold });
	}
}

export function gardenBush(p: Bench, c: Leaf, w: number, die: () => number): void {
	const clumps = [
		[0, 0, 0, 1],
		[0.75, -0.02, 0.1, 0.72],
		[-0.7, -0.03, 0.05, 0.66],
		[0.1, -0.02, 0.6, 0.62]
	] as const;
	clumps.forEach(([x, , z, r], i) => {
		p.ball(w * r, {
			at: [x * w, w * 0.55 * r, z * w],
			turn: [die() * 3, die() * 6, 0],
			scale: [1.05, 0.85, 1],
			fine: i || w < 0.2 ? 0 : 1,
			col: c.tile,
			top: c.lit,
			rough: 0.05
		});
	});
}

/** A picket fence `high` along a round edge, from one angle to another. */
export function roundFence(p: Bench, c: Hues, r: number, from: number, to: number, high: number): void {
	const count = Math.max(2, Math.round((Math.abs(to - from) * r) / 0.23));
	const k = high / 0.54;
	const turn = (i: number): number => mix(from, to, Math.min(count, i) / count);
	for (let i = 0; i <= count; i++) {
		const a = turn(i);
		const post = p.sub([Math.sin(a) * r, 0, Math.cos(a) * r], a);
		post.cut(
			[
				[-0.05, 0],
				[0.05, 0],
				[0.05, 0.42 * k],
				[0, 0.54 * k],
				[-0.05, 0.42 * k]
			],
			0.035,
			{ at: [0, 0, 0.0175], col: c.wall }
		);
		if (i % 6 === 0 || i === count)
			post
				.box(0.09, 0.6 * k, 0.09, { at: [0, 0, -0.03], col: c.wash })
				.box(0.13, 0.04, 0.13, { at: [0, 0.6 * k, -0.03], col: c.tone });
	}
	const at = (i: number, y: number) => [Math.sin(turn(i)) * (r - 0.03), y * k, Math.cos(turn(i)) * (r - 0.03)] as const;
	for (let i = 0; i < count; i += 2)
		for (const y of [0.14, 0.33]) p.bar(at(i, y), at(i + 2, y), 0.045, { col: c.shade, sides: 4 });
}

/** Flat stones one after another, their middles at [x, z]. */
export function stepping(p: Bench, c: Hues, list: readonly (readonly [number, number])[]): void {
	list.forEach(([x, z], i) => {
		p.drum(0.27, 0.28, 0.05, {
			at: [x, 0, z],
			turn: [0, i * 1.7, 0],
			scale: [1.12, 1, 0.74],
			sides: 7,
			col: c.wash.clone().lerp(c.sand, (i % 3) * 0.16)
		});
	});
}

/** Small flowers scattered between two circles. */
export function flowers(
	p: Bench,
	die: () => number,
	count: number,
	[near, far]: readonly [number, number],
	cols: readonly THREE.Color[]
): void {
	for (let i = 0; i < count; i++) {
		const [round, r] = [die() * Math.PI * 2, mix(near, far, die())];
		const size = 0.07 + die() * 0.035;
		const col = cols[i % cols.length];
		if (col) p.ball(size, { at: [Math.sin(round) * r, 0.04 + die() * 0.06, Math.cos(round) * r], fine: 0, col });
	}
}

/* ---------- what a mesh is painted with ---------- */

/** Gives each part skins of its own, so that one can step back while another is looked at, or be cut off at a height. */
export class Wardrobe {
	readonly #s: Stuff;
	readonly #sets = new Map<string, { part: string; skins: THREE.Material[] }>();
	constructor(s: Stuff) {
		this.#s = s;
	}
	/** `node`, its meshes in the skins of `part`, which is also what a press on one of them says. */
	dress<N extends THREE.Object3D>(node: N, part: string, cut?: THREE.Plane): N {
		const skins = this.#skins(part, cut);
		node.traverse((one) => {
			if (!(one instanceof this.#s.T.Mesh)) return;
			const mesh = one as THREE.Mesh;
			const own = this.#s.skins.findIndex((skin) => skin === mesh.material);
			mesh.material = skins[own] ?? mesh.material;
			mesh.userData.part = part;
		});
		return node;
	}
	#skins(part: string, cut?: THREE.Plane): THREE.Material[] {
		const key = cut ? `${part}, cut` : part;
		const there = this.#sets.get(key);
		if (there) return there.skins;
		const skins = this.#s.skins.map((skin) => {
			const own = skin.clone();
			if (cut) {
				own.clippingPlanes = [cut];
				own.clipShadows = true;
			}
			return own;
		});
		this.#sets.set(key, { part, skins });
		return skins;
	}
	free(): void {
		for (const { skins } of this.#sets.values()) for (const skin of skins) skin.dispose();
	}
	/** What is not looked at steps back a little. */
	light({ lit }: Pose): void {
		for (const { part, skins } of this.#sets.values()) {
			const shade = 1 - 0.34 * Math.max(0, -lit(part));
			for (const skin of skins)
				if ('color' in skin && skin.color instanceof this.#s.T.Color) skin.color.setScalar(shade);
		}
	}
}
