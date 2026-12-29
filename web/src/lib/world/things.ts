/** What the makers of pensions, cash, investments and deposits share (MA-497): solids sewn from loose corners, turned
 * shapes, the paler steps of a tone, rocks and small trees, and the finding of a place for each thing. three.js is
 * passed in through `Stuff`, never imported as a value. */
import type * as THREE from 'three';
import type { Builder, IsleModel, IsleTone, PaintStep, Stuff, Three, Vec3, WorldThing } from './types.ts';

export const TAU = Math.PI * 2;
/** Half the width of the ground the harbour and the headland are laid out on, before they are scaled to their island. */
export const FIELD = 10;
/** Below this a thing would be too small to see or to press: the one size that is not the amount's. */
export const LEAST = 0.07;

/** A corner of an outline or a ring: [x, z], or [radius, height]. */
export type Pair = readonly [number, number];

export const clamp = (x: number, low: number, high: number): number => (x < low ? low : x > high ? high : x);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** An entry that is known to be there. */
export function nth<V>(list: readonly V[], i: number): V {
	const found = list[i];
	if (found === undefined) throw new RangeError(`Nothing at ${String(i)} of ${String(list.length)}.`);
	return found;
}

/** Its length against the largest on its island: `part` is an area, so that what is seen is true to the amount. */
export const lengthOf = (thing: WorldThing): number => Math.sqrt(clamp(thing.part || 0, 0, 1));

/** The biggest number between two that still passes. */
export function most(low: number, high: number, passes: (x: number) => boolean): number {
	for (let i = 0; i < 20; i++) {
		const middle = (low + high) / 2;
		if (passes(middle)) low = middle;
		else high = middle;
	}
	return low;
}

/* ---------- solids from loose corners ---------- */

/** Triangles sewn into one solid. With `out`, a face is turned to look that way, so that nothing is ever inside out;
 * without it its corners go round against the clock, seen from outside. */
export interface Heap {
	tri(a: Vec3, b: Vec3, c: Vec3, out?: Vec3): Heap;
	quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, out?: Vec3): Heap;
	done(): THREE.BufferGeometry;
}

/** Whether a triangle's face looks away from `out`. */
function away(a: Vec3, b: Vec3, c: Vec3, out: Vec3): boolean {
	const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
	return (uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2] < 0;
}

export function heap(T: Three): Heap {
	const corners: number[] = [];
	const it: Heap = {
		tri(a, b, c, out) {
			if (out && away(a, b, c, out)) corners.push(...a, ...c, ...b);
			else corners.push(...a, ...b, ...c);
			return it;
		},
		quad: (a, b, c, d, out) => it.tri(a, b, c, out).tri(a, c, d, out),
		done() {
			const solid = new T.BufferGeometry();
			solid.setAttribute('position', new T.BufferAttribute(new Float32Array(corners), 3));
			solid.computeVertexNormals();
			return solid;
		}
	};
	return it;
}

/** A long low thing (a bed, a wall, a kerb) between two lines of [x, z] corners, from `foot` up to `head`. */
export function strip(T: Three, left: readonly Pair[], right: readonly Pair[], foot: number, head: number) {
	const solid = heap(T);
	const at = ([x, z]: Pair, y: number): Vec3 => [x, y, z];
	const from = (a: Pair, b: Pair): Vec3 => [a[0] - b[0], 0, a[1] - b[1]];
	const last = left.length - 1;
	for (let i = 0; i < last; i++) {
		const [a, a2, b, b2] = [nth(left, i), nth(left, i + 1), nth(right, i), nth(right, i + 1)];
		solid.quad(at(a, head), at(a2, head), at(b2, head), at(b, head), [0, 1, 0]);
		solid.quad(at(a, foot), at(a2, foot), at(a2, head), at(a, head), from(a, b));
		solid.quad(at(b, foot), at(b2, foot), at(b2, head), at(b, head), from(b, a));
	}
	for (const [end, before] of [
		[0, 1],
		[last, last - 1]
	] as const) {
		const [a, b] = [nth(left, end), nth(right, end)];
		solid.quad(at(a, foot), at(b, foot), at(b, head), at(a, head), from(a, nth(left, before)));
	}
	return solid.done();
}

/** A shape turned from [radius, height] rings, foot to top, every other ring half a step round, so that it reads as cut
 * and not as turned on a lathe; `wobble` moves each corner a little in or out. */
export function gem(T: Three, rings: readonly Pair[], sides: number, wobble = 0, die: () => number = () => 0.5) {
	const solid = heap(T);
	const corners = rings.map(([r, y], ring) =>
		Array.from({ length: sides }, (_, side): Vec3 => {
			const angle = ((side + (ring % 2 ? 0.5 : 0)) / sides) * TAU;
			const far = r * (1 + (wobble && r ? (die() - 0.5) * 2 * wobble : 0));
			return [Math.sin(angle) * far, y, Math.cos(angle) * far];
		})
	);
	for (let ring = 0; ring < rings.length - 1; ring++) {
		const [low, high] = [nth(corners, ring), nth(corners, ring + 1)];
		const [r0, r1] = [nth(rings, ring)[0], nth(rings, ring + 1)[0]];
		for (let side = 0; side < sides; side++) {
			const next = (side + 1) % sides;
			const [a, b, c, d] = [nth(low, side), nth(low, next), nth(high, next), nth(high, side)];
			const angle = ((side + 0.5) / sides) * TAU;
			const out: Vec3 = [Math.sin(angle), (r0 - r1) * 2, Math.cos(angle)];
			/* The corner of the ring that is half a step round lies between two of the other's. */
			if (r0) solid.tri(a, b, ring % 2 ? c : d, out);
			if (r1) solid.tri(ring % 2 ? a : b, c, d, out);
		}
	}
	return solid.done();
}

/** The same rings shaded round: a corner's normal follows the outline, so that a jar with few sides still looks thrown
 * on a wheel. Add it with `soft`. */
export function thrown(T: Three, rings: readonly Pair[], sides: number): THREE.BufferGeometry {
	const corners: number[] = [];
	const normals: number[] = [];
	const lean = rings.map((ring, i): Pair => {
		const [a, b] = [rings[i - 1] ?? ring, rings[i + 1] ?? ring];
		const [dr, dy] = [b[0] - a[0], b[1] - a[1]];
		const long = Math.hypot(dr, dy) || 1;
		return [dy / long, -dr / long];
	});
	const put = (ring: number, side: number): void => {
		const [sin, cos] = [Math.sin((side / sides) * TAU), Math.cos((side / sides) * TAU)];
		const [[r, y], [out, up]] = [nth(rings, ring), nth(lean, ring)];
		corners.push(sin * r, y, cos * r);
		normals.push(sin * out, up, cos * out);
	};
	for (let ring = 0; ring < rings.length - 1; ring++) {
		for (let side = 0; side < sides; side++) {
			if (nth(rings, ring)[0]) {
				put(ring, side);
				put(ring, side + 1);
				put(ring + 1, side + 1);
			}
			if (nth(rings, ring + 1)[0]) {
				put(ring, side);
				put(ring + 1, side + 1);
				put(ring + 1, side);
			}
		}
	}
	const solid = new T.BufferGeometry();
	solid.setAttribute('position', new T.BufferAttribute(new Float32Array(corners), 3));
	solid.setAttribute('normal', new T.BufferAttribute(new Float32Array(normals), 3));
	return solid;
}

/** How far out an outline of [radius, height] comes at a height. */
export function wideAt(outline: readonly Pair[], y: number): number {
	for (let i = 1; i < outline.length; i++) {
		const [a, b] = [nth(outline, i - 1), nth(outline, i)];
		if (y <= b[1]) return mix(a[0], b[0], (y - a[1]) / (b[1] - a[1] || 1));
	}
	return nth(outline, outline.length - 1)[0];
}

/** The part of an outline between two heights. */
export function between(outline: readonly Pair[], y0: number, y1: number): Pair[] {
	const inner = outline.filter(([, y]) => y > y0 + 0.004 && y < y1 - 0.004);
	return [[wideAt(outline, y0), y0], ...inner, [wideAt(outline, y1), y1]];
}

/** The area an outline covers, seen from the front. */
export const faceOf = (outline: readonly Pair[]): number =>
	outline.slice(1).reduce((sum, [r, y], i) => {
		const [r0, y0] = nth(outline, i);
		return sum + (r + r0) * (y - y0);
	}, 0);

/* ---------- the ground and its paint ---------- */

/** The paler steps of blue and green keep their own hue, so that a blue meadow is blue and not grey: the same token, only
 * lighter. How strong the hue stays, and how far it goes to white. */
const CLEAR: Partial<Record<PaintStep, Pair>> = { lit: [0.74, 0.2], pale: [0.72, 0.54], wash: [0.66, 0.74] };

export function tint(s: Stuff, tone: IsleTone, step: PaintStep): THREE.Color {
	const clear = CLEAR[step];
	if (!clear || (tone !== 'c2' && tone !== 'c3')) return s.paint(tone, step);
	const colour = s.paint(tone);
	const { h, s: strong, l } = colour.getHSL({ h: 0, s: 0, l: 0 }, s.T.SRGBColorSpace);
	const calm = tone === 'c3' ? 0.62 : 1;
	return colour.setHSL(h, (Math.max(strong, 0.7) * clear[0] * calm) / 0.72, mix(l, 1, clear[1]), s.T.SRGBColorSpace);
}

/** An island comes in the family's warm greys; its ground is brought to the same clear hue as the things on it. */
export function clearGround(s: Stuff, node: THREE.Object3D, tone: IsleTone): void {
	const space = s.T.SRGBColorSpace;
	const { h } = s.paint(tone).getHSL({ h: 0, s: 0, l: 0 }, space);
	const least = tone === 'c2' ? 0.68 : 0.36;
	const colour = new s.T.Color();
	const now = { h: 0, s: 0, l: 0 };
	node.traverse((part) => {
		if (!(part instanceof s.T.Mesh)) return;
		const corners = (part.geometry as THREE.BufferGeometry).getAttribute('color');
		for (let i = 0; i < corners.count; i++) {
			colour.setRGB(corners.getX(i), corners.getY(i), corners.getZ(i)).getHSL(now, space);
			if (now.l < 0.34) continue;
			colour.setHSL(h, Math.max(now.s, least), now.l, space);
			corners.setXYZ(i, colour.r, colour.g, colour.b);
		}
		corners.needsUpdate = true;
	});
}

/** How far the island goes in the field's own units, at an angle that starts at the front and turns to the right. */
export const reachOf =
	(isle: IsleModel, r: number) =>
	(angle: number): number =>
		(isle.edge(Math.PI / 2 - angle) * FIELD) / r;

/** A few rocks lying together, the first the largest. `on` is the height of what they lie on. */
export function rocks(
	s: Stuff,
	b: Builder,
	die: () => number,
	o: { x: number; z: number; r: number; count: number; tone: IsleTone; on?: number }
): void {
	for (let i = 0; i < o.count; i++) {
		const angle = die() * 6.3;
		const k = o.r * (1 - (i / o.count) * 0.62) * (0.8 + die() * 0.35);
		b.add(new s.T.DodecahedronGeometry(1), {
			at: [
				o.x + Math.sin(angle) * o.r * (i ? 0.95 : 0),
				(o.on ?? 0) + k * 0.22,
				o.z + Math.cos(angle) * o.r * (i ? 0.7 : 0)
			],
			scale: [k, k * (0.55 + die() * 0.3), k * 0.85],
			turn: [die(), die() * 6, die()],
			col: tint(s, o.tone, i % 2 ? 'base' : 'deep'),
			top: tint(s, o.tone, i % 2 ? 'pale' : 'lit'),
			rough: 0.06
		});
	}
}

/** A small tree for the edges, `h` high: tall and pointed, or a round bush. */
export function shrub(
	s: Stuff,
	b: Builder,
	die: () => number,
	o: { x: number; z: number; h: number; tone: IsleTone; tall?: boolean; on?: number }
): void {
	const { x, z, h } = o;
	const on = o.on ?? 0;
	const y = on + (o.tall ? h * 0.2 : h * 0.42);
	const leaf = { col: s.paint(o.tone, 'deep'), top: tint(s, o.tone, 'lit'), rough: 0.05 };
	b.drum(h * 0.055, h * 0.04, h * 0.5, { at: [x, on, z], sides: 5, col: s.paint(o.tone, 'dark') });
	if (o.tall) {
		const outline: Pair[] = [
			[0.001, 0],
			[h * 0.17, h * 0.1],
			[h * 0.19, h * 0.3],
			[h * 0.11, h * 0.62],
			[0.001, h * 0.92]
		];
		b.turned(outline, { at: [x, y, z], sides: 7, turn: [0, die() * 6, 0], ...leaf });
	} else {
		b.ball(h * 0.33, { at: [x, y + h * 0.24, z], scale: [1, 0.92, 1], turn: [die(), die() * 6, die()], ...leaf });
	}
}

/** The hull of a boat one unit long, its bow at +x: the planks, the rail and the deck, each to be painted. */
export function hull(
	T: Three,
	fine: boolean
): { planks: THREE.BufferGeometry; rail: THREE.BufferGeometry; deck: THREE.BufferGeometry } {
	/* Along the boat: how far, half its width there, and how high its side is. */
	const ribs: Vec3[] = fine
		? [
				[-0.5, 0.105, 0.15],
				[-0.3, 0.155, 0.128],
				[-0.05, 0.172, 0.12],
				[0.2, 0.14, 0.134],
				[0.38, 0.075, 0.158],
				[0.52, 0.004, 0.19]
			]
		: [
				[-0.5, 0.11, 0.15],
				[-0.05, 0.172, 0.12],
				[0.3, 0.11, 0.145],
				[0.52, 0.004, 0.19]
			];
	const [planks, rail, deck] = [heap(T), heap(T), heap(T)];
	const keel = ([x, wide]: Vec3, side: number): Vec3 => [x * 0.93, -0.02, side * wide * 0.66];
	const wale = ([x, wide, high]: Vec3, side: number): Vec3 => [x, high * 0.72, side * wide * 0.95];
	const edge = ([x, wide, high]: Vec3, side: number): Vec3 => [x, high, side * wide * 1.04];
	const floor = ([x, wide, high]: Vec3, side: number): Vec3 => [x, high * 0.95, side * wide];
	for (let i = 0; i < ribs.length - 1; i++) {
		const [a, b] = [nth(ribs, i), nth(ribs, i + 1)];
		planks
			.quad(keel(a, 1), keel(b, 1), wale(b, 1), wale(a, 1))
			.quad(keel(b, -1), keel(a, -1), wale(a, -1), wale(b, -1));
		rail.quad(wale(a, 1), wale(b, 1), edge(b, 1), edge(a, 1)).quad(wale(b, -1), wale(a, -1), edge(a, -1), edge(b, -1));
		deck.quad(floor(a, 1), floor(b, 1), floor(b, -1), floor(a, -1));
	}
	const stern = nth(ribs, 0);
	planks.quad(keel(stern, -1), keel(stern, 1), wale(stern, 1), wale(stern, -1));
	rail.quad(wale(stern, -1), wale(stern, 1), edge(stern, 1), edge(stern, -1));
	return { planks: planks.done(), rail: rail.done(), deck: deck.done() };
}

/** Puts a thing where it stands, in a node of its own that is free to be lifted and lit. */
export function stand(s: Stuff, inner: THREE.Object3D, at: Vec3, scale: number | Vec3, turn: number): THREE.Group {
	const out = new s.T.Group();
	if (typeof scale === 'number') inner.scale.setScalar(scale);
	else inner.scale.set(...scale);
	inner.rotation.y = turn;
	out.add(inner);
	out.position.set(...at);
	return out;
}

/** No two alike: each record keeps a look of its own from its id, and one a near neighbour already wears is passed
 * over. The first, the largest, always wears the first. */
export function looks(s: Stuff, things: readonly WorldThing[], count: number): number[] {
	const worn: number[] = [];
	things.forEach((thing, i) => {
		let look = i ? Math.floor(s.dice(thing.id)() * count) : 0;
		const near = worn.slice(-(count - 1));
		for (let tries = 0; near.includes(look) && tries < count; tries++) look = (look + 1) % count;
		worn.push(look);
	});
	return worn;
}

/* ---------- a place for each ---------- */

/** What a thing asks for: its length, and at a length of 1 the ground, the half width and the height it takes. */
export interface Asks {
	size: number;
	foot: number;
	wide: number;
	high: number;
}

export interface Placed {
	x: number;
	z: number;
	/** How large it is drawn. */
	size: number;
	foot: number;
	wide: number;
	high: number;
}

export interface Ground {
	/** The size the largest is tried at first. */
	from: number;
	/** How far the ground goes at an angle that starts at the front. */
	edge: (angle: number) => number;
	/** What else stands there: x, z and how far round it. */
	blocks?: readonly Vec3[];
	/** How much clear ground each asks for, against its own foot. */
	room: number;
	/** How thin a foot is across its heading, and that heading: a boat is long. */
	squash?: number;
	turn?: number;
	/** Where the first ones like to stand, as parts of the ground. */
	slots?: readonly Pair[];
}

/** The camera's usual height over the ground, which is what may hide one thing behind another. */
const LOOKING_DOWN = 0.36;
/** The places tried for one thing, a sunflower's seeds: even, and never in rows. More when there are more things than
 * they could hold. */
function spotsFor(count: number): Vec3[] {
	const spots = Math.max(420, count * 2);
	return Array.from({ length: spots }, (_, i): Vec3 => {
		const angle = i * 2.39996 + 0.3;
		const far = Math.sqrt((i + 0.5) / spots);
		return [Math.sin(angle) * far, Math.cos(angle) * far, angle];
	});
}

/** Finds a place for each, largest first: none on another, the small before the large, none of the large hidden from the
 * front. All shrink together, on one scale, until all fit. */
export function settle(asks: readonly Asks[], ground: Ground): Placed[] {
	const count = asks.length;
	const everywhere = spotsFor(count);
	const { room, blocks = [], squash = 1, turn = 0 } = ground;
	const asked = asks.reduce((sum, a) => sum + (a.foot * a.size * (1 + room)) ** 2 / squash, 0);
	const cover = (count > 40 ? 0.42 : 0.6) * FIELD * FIELD;
	const [tall, flat] = [Math.cos(LOOKING_DOWN), Math.sin(LOOKING_DOWN)];
	const [along, across] = [Math.cos(turn), Math.sin(turn)];

	const apart = (x: number, z: number, q: Placed): number => {
		const [dx, dz] = [x - q.x, z - q.z];
		return Math.hypot(dx * along - dz * across, (dx * across + dz * along) * squash);
	};

	/** The cheapest of the places for one thing, given those already standing. */
	function place(ask: Asks, i: number, scale: number, put: readonly Placed[], slot: Pair | undefined): Placed | null {
		const size = scale * ask.size;
		const [foot, wide, high] = [ask.foot * size, ask.wide * size, ask.high * size];
		/* How far forward it would like to stand: the largest at the back, the smallest at the front. */
		const like = count < 3 ? -0.08 : mix(-0.42, 0.5, Math.pow(i / (count - 1), 0.8));
		const spots: readonly Vec3[] = slot ? [[slot[0], slot[1], Math.atan2(slot[0], slot[1])]] : everywhere;
		let best: Placed | null = null;
		let least = Infinity;
		for (const [px, pz, angle] of spots) {
			const edge = ground.edge(angle);
			const [x, z] = [px * edge, pz * edge];
			if (Math.hypot(x, z) + foot * 0.92 > edge) continue;
			if (blocks.some(([bx, bz, br]) => Math.hypot(x - bx, z - bz) < br + foot * 0.8)) continue;
			let cost = 0;
			let near = Infinity;
			for (const q of put) {
				const gap = apart(x, z, q) - foot - q.foot;
				if (gap < 0.12 + room * (foot + q.foot)) {
					near = -1;
					break;
				}
				near = Math.min(near, gap);
				const both = Math.min(x + wide, q.x + q.wide) - Math.max(x - wide, q.x - q.wide);
				if (both <= 0) continue;
				/* Standing before a larger one costs more than standing behind it. */
				if (z > q.z)
					cost += ((2.6 * both) / (2 * q.wide)) * clamp((high * tall - z * flat + q.z * flat) / (q.high * tall), 0, 1);
				else cost += ((1.7 * both) / (2 * wide)) * clamp((q.high * tall - q.z * flat + z * flat) / (high * tall), 0, 1);
			}
			if (near < 0) continue;
			cost += 0.75 * (z / FIELD - like) ** 2 + 1.1 * Math.exp(-near / (0.9 + 0.35 * foot));
			cost += i === 0 ? 0.9 * (x / FIELD + 0.14) ** 2 : 0.05 * (x / FIELD) ** 2;
			if (cost < least) {
				least = cost;
				best = { x, z, size, foot, wide, high };
			}
		}
		return best;
	}

	function lay(scale: number, slots: readonly Pair[]): Placed[] | null {
		const put: Placed[] = [];
		for (const [i, ask] of asks.entries()) {
			const found = place(ask, i, scale, put, slots[i]);
			if (!found) return null;
			put.push(found);
		}
		return put;
	}

	let scale = Math.min(ground.from, Math.sqrt(cover / (asked || 1)));
	for (let tries = 1; ; tries++) {
		/* After a dozen tries the places they like give way, or nothing would ever be large. */
		const put = lay(scale, tries > 13 ? [] : (ground.slots ?? []));
		if (put) return put;
		scale *= count > 40 ? 0.9 : 0.94;
	}
}
