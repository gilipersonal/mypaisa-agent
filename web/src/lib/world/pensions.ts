/** Pensions (MA-503, in place of MA-497's lighthouses): one blue island of places to rest. Each pension is a garden of its
 * own behind its gate, the two largest on stepped mounds at the back, the rest before and beside them round a pool, with
 * a path of stepping stones from the island's edge to every gate. What stands there is its type's own picture
 * (`#lib/pictures/solid/pensions.ts`), and the area of its front is true to its amount. It is laid out on ten units
 * across its half, then scaled. three.js comes in through `Stuff`. */
import type * as THREE from 'three';
import { benchOf } from '#lib/pictures/bench.ts';
import { paintsOf } from '#lib/pictures/paints.ts';
import type { Gated } from '#lib/pictures/pension-shapes.ts';
import { fitOf, heapsOf, pour, pouredOut, sizeOf } from '#lib/pictures/solid/things.ts';
import type { Heaps, Size } from '#lib/pictures/solid/things.ts';
import { lookOf, whatOf } from '#lib/pictures/tone.ts';
import type { Look, What } from '#lib/pictures/types.ts';
import { isle as makeIsle } from './land.ts';
import { FEW, GATE_ASIDE, MANY, settle } from './pension-places.ts';
import type { Placed, Plot } from './pension-places.ts';
import { FIELD, LEAST, TAU, clamp, clearGround, hull, lengthOf, mix, nth, reachOf, rocks, tint } from './things.ts';
import type { Pair } from './things.ts';
import type { Builder, IsleTone, KindMaker, Stuff, ThingModel, Vec3, WorldThing } from './types.ts';

/** How high the island reached when a lighthouse stood on it, at a radius of 5; one alone was taller. The camera frames an
 * island by its highest point, so this keeps it where it has always stood; nothing is drawn there. */
const HEADROOM = { alone: 7.42, more: 6.87 };
const POOL: Plot = { x: 4.9, z: 5.5, w: 3, d: 2.35 };

/** One pension as it is to be drawn. */
interface Rest {
	record: WorldThing;
	what: What;
	size: Size;
	/** Its scale against the others': the area of its front, drawn as finely as it will be, is its part of the largest. */
	scale: number;
	look: Look & Gated;
	fine: Fine;
}
type Fine = 'whole' | 'plain' | 'low';

/** How finely the one at `i` is drawn. */
function fineOf(i: number, count: number, own: number): Fine {
	if (count < FEW) return i < 3 ? 'whole' : 'plain';
	/* Past a hundred a phone can bear no more than the few-cornered ones. */
	const plain = count <= 12 ? count : count <= MANY ? 9 : count <= 100 ? 4 : 0;
	return i < Math.min(plain, own) ? 'plain' : 'low';
}

/** What each is. Of one type no two near each other look alike: another cloth, its gate on the other side. */
function restsOf(s: Stuff, records: readonly WorldThing[], hidden: boolean, own: number): Rest[] {
	const seen = new Map<What, number>();
	return records.map((record, i) => {
		const what = whatOf('pensions', record);
		const fine = fineOf(i, records.length, own);
		const drawn = { plain: fine === 'plain', low: fine === 'low' };
		const look = lookOf(record, hidden);
		// an open gate covers less than a shut one
		const made = { ...drawn, lock: look.lock };
		const nthOfIts = seen.get(what) ?? 0;
		seen.set(what, nthOfIts + 1);
		return {
			record,
			what,
			fine,
			size: sizeOf(s, what, made),
			scale: Math.max(LEAST, lengthOf(record)) * fitOf(s, what, made, 1),
			look: { ...look, ...drawn, look: nthOfIts % 3 }
		};
	});
}

/** Where many stand, a lamp is the one skin's colour, brighter, and not a mesh of its own for each. */
function thrifty(s: Stuff): Heaps {
	const heaps = heapsOf(s);
	const { poured } = heaps;
	const lean: Builder = {
		...poured,
		add(geometry, o = {}) {
			const { col, glow = false, ...rest } = o;
			if (glow && col) poured.add(geometry, { ...rest, col: col.clone().multiplyScalar(1.9) });
			else poured.add(geometry, o);
			return lean;
		}
	};
	return s.night ? { ...heaps, poured: lean } : heaps;
}

/* ---------- the garden ---------- */

/** How far the island goes at an angle that starts at the front. */
type Edge = (angle: number) => number;

/** The island's edge, read once all the way round: a place for each asks for it many thousands of times. */
function rimOf(reach: Edge): Edge {
	const count = 180;
	const rim = Array.from({ length: count }, (_, i) => reach((i / count) * TAU));
	return (angle) => {
		const at = (((angle / TAU) % 1) + 1) * count;
		const i = Math.floor(at);
		return mix(nth(rim, i % count), nth(rim, (i + 1) % count), at - i);
	};
}
/** A point brought in to `keep` of the way to the island's edge, where it lies farther out. */
function keptIn([x, z]: Pair, edge: Edge, keep: number): Pair {
	const f = Math.min(1, (edge(Math.atan2(x, z)) * keep) / Math.hypot(x, z));
	return [x * f, z * f];
}

/** The ground under each: a soft lawn, and for the two largest of a few a mound with steps. Answers how high each is. */
function lawns(s: Stuff, b: Builder, tone: IsleTone, put: readonly Placed[], edge: Edge): number[] {
	const few = put.length < FEW;
	const top = tint(s, tone, 'wash');
	const bed = ({ x, z, w, d }: Plot, y: number, h: number, col: THREE.Color, seed: number): void => {
		const outline = Array.from({ length: 18 }, (_, i): Pair => {
			const a = ((i + 0.5) / 18) * TAU;
			const [cos, sin] = [Math.cos(a), Math.sin(a)];
			const square = Math.pow(Math.pow(Math.abs(cos), 3) + Math.pow(Math.abs(sin), 3), -1 / 3);
			const k = square * (1 + 0.025 * Math.sin(a * 3 + seed));
			return keptIn([x + cos * k * w, z + sin * k * d], edge, 0.955);
		});
		b.slab(outline, h, { at: [0, y, 0], col, top });
	};
	return put.map(({ x, z, w, d }, i) => {
		if (put.length > 12) return 0;
		const rise = few ? [4, 2][i] : undefined;
		if (rise === undefined) {
			const wide = few ? 0.42 : 0.2;
			bed({ x, z: z + 0.05, w: w + wide, d: d + wide }, 0, 0.07, tint(s, tone, 'pale'), i + 2);
			return 0.07;
		}
		for (let step = 0; step < rise; step++) {
			const out = rise - 1 - step;
			const plot = { x, z: z + 0.05 + 0.03 * (rise - step), w: w + 0.38 + out * 0.22, d: d + 0.38 + out * 0.26 };
			bed(plot, step * 0.32 - 0.01, 0.33, tint(s, tone, step % 2 ? 'pale' : 'lit'), step + 1 + i);
		}
		return rise * 0.32;
	});
}

/** A pool with a sandy edge in two blues, a boat at rest on it, and rocks at its far side. */
function water(s: Stuff, b: Builder, tone: IsleTone, die: () => number, { x, z }: Plot, edge: Edge): void {
	const shore = (wide: number, deep: number, keep: number): Pair[] =>
		Array.from({ length: 18 }, (_, i): Pair => {
			const a = (i / 18) * TAU;
			const k = 1 + 0.12 * Math.sin(a * 2 + 0.7) + 0.05 * Math.sin(a * 5);
			return keptIn([x + Math.sin(a) * k * wide, z - Math.cos(a) * k * deep], edge, keep);
		});
	const wet = shore(2.6, 2, 0.9);
	const middle = wet.map(([wx, wz]): Pair => [mix(wx, x, 0.28), mix(wz, z, 0.28)]);
	b.slab(shore(3.05, 2.45, 0.95), 0.08, { col: s.paint('sand', 'pale') });
	b.slab(wet, 0.11, { col: s.paint('water', 'lit') });
	b.slab(middle, 0.135, { col: s.paint('water') });
	const boat = hull(s.T, false);
	const lies = { at: [x + 0.3, 0.16, z + 0.1], turn: [0, -0.5, 0], scale: 1.7 } as const;
	b.add(boat.planks, { ...lies, col: s.paint(tone) });
	b.add(boat.rail, { ...lies, col: s.paint(tone) });
	b.add(boat.deck, { ...lies, col: s.paint('sand', 'lit') });
	rocks(s, b, die, { x: x + 2.5, z: z - 1.3, r: 0.5, count: 4, tone });
	rocks(s, b, die, { x: x + 1.5, z: z + 1.3, r: 0.3, count: 2, tone });
}

/** Everything on the island but the pensions, in the field's units. */
function garden(s: Stuff, tone: IsleTone, put: readonly Placed[], pool: Plot | null, edge: Edge) {
	const heaps = heapsOf(s);
	const b = heaps.poured;
	const c = paintsOf(s, tone);
	const p = benchOf(s, b, heaps.lit, new s.T.Matrix4());
	const die = s.dice('garden');
	const few = put.length < FEW;
	const cream = s.paint('cream');
	const stones: Pair[] = [];
	const far = (x: number, z: number): number => Math.hypot(x, z) / edge(Math.atan2(x, z));
	const taken = (x: number, z: number, room: number): boolean =>
		put.some((own) => Math.abs(x - own.x) < own.w + room && Math.abs(z - own.z) < own.d + room) ||
		(pool !== null && ((x - pool.x) / (3.3 + room)) ** 2 + ((z - pool.z) / (2.7 + room)) ** 2 < 1);
	const byStone = (x: number, z: number, room: number): boolean =>
		stones.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < room);

	const high = lawns(s, b, tone, put, edge);
	if (pool) water(s, b, tone, die, pool, edge);
	if (few && put.length) {
		paths();
		lanterns();
	}
	edges();
	if (few) flowers();
	return { node: b.done('garden'), high };

	/** One way in from the front, and a branch from it to every gate. */
	function paths(): void {
		const way: Pair = [put.length === 1 ? 0.6 : 0.9, edge(0.1) * 0.92];
		for (const [i, own] of put.entries()) {
			const gate: Pair = [own.x + own.side * GATE_ASIDE * own.scale, own.z + own.d + (i ? 0.65 : 1.05)];
			const bend: Pair = [mix(gate[0], way[0], 0.25), mix(gate[1], way[1], 0.72)];
			const count = Math.max(2, Math.round(Math.hypot(gate[0] - way[0], gate[1] - way[1]) / 0.3));
			for (let j = 0; j <= count; j++) {
				const t = j / count;
				const along = (a: number, m: number, z: number): number =>
					(1 - t) * (1 - t) * a + 2 * (1 - t) * t * m + t * t * z;
				stone(along(gate[0], bend[0], way[0]), along(gate[1], bend[1], way[1]));
			}
		}
	}
	function stone(x: number, z: number): void {
		if (far(x, z) > 0.93 || taken(x, z, 0.16) || byStone(x, z, 0.72)) return;
		stones.push([x, z]);
		b.drum(0.36, 0.32, 0.08, {
			at: [x, 0, z],
			scale: [1.2, 1, 0.86],
			sides: 7,
			turn: [0, stones.length, 0],
			col: cream
		});
	}
	/** Beside the way, lit at night. */
	function lanterns(): void {
		let lit = 0;
		for (const [i, [sx, sz]] of stones.entries()) {
			if (i % 4 !== 1 || lit > 6) continue;
			const z = sz + 0.1;
			const x = [sx + 0.75, sx - 0.75].find((at) => !taken(at, z, 0.3) && far(at, z) <= 0.9 && !byStone(at, z, 0.5));
			if (x === undefined) continue;
			lit++;
			p.sub([x, 0, z], 0.4)
				.drum(0.15, 0.13, 0.08, { col: c.line, sides: 6 })
				.drum(0.1, 0.12, 0.3, { at: [0, 0.08, 0], col: c.gold, sides: 6, glow: true })
				.drum(0.17, 0.02, 0.15, { at: [0, 0.37, 0], col: c.line, sides: 6 });
		}
	}

	/** Round bushes, small trees and rocks where nothing stands, never before a gate. */
	function edges(): void {
		const before = (x: number, z: number): boolean =>
			few && put.some((own) => z > own.z && z < own.z + own.d + 3 && Math.abs(x - own.x) < own.w + 0.3);
		const wanted = few ? 10 : put.length > MANY ? 4 : 7;
		for (let i = 0, laid = 0; i < 70 && laid < wanted; i++) {
			const angle = i * 2.39996 + 0.8;
			const out = edge(angle) * (0.84 + die() * 0.06);
			const [x, z] = [Math.sin(angle) * out, Math.cos(angle) * out];
			if (taken(x, z, 0.55) || byStone(x, z, 0.9) || before(x, z)) continue;
			laid++;
			if (laid % 3 === 0) rocks(s, b, die, { x, z, r: 0.36 + die() * 0.2, count: 3, tone });
			else bush(x, z, 1.5 + die() * 0.7, z < 1 && laid % 3 === 1);
		}
	}
	function bush(x: number, z: number, h: number, tall: boolean): void {
		const leaf = { col: c.deep, top: tint(s, tone, 'lit'), rough: 0.05 };
		if (!tall) {
			p.ball(h * 0.3, { at: [x, h * 0.16, z], scale: [1.25, 0.85, 1], turn: [0, die() * 6, 0], ...leaf });
			return;
		}
		p.drum(h * 0.055, h * 0.04, h * 0.5, { at: [x, 0, z], sides: 5, col: c.line });
		p.ball(h * 0.33, { at: [x, h * 0.66, z], scale: [1, 0.95, 1], turn: [die(), die() * 6, 0], ...leaf });
	}
	/** Seven small bunches, four heads in each. */
	function flowers(): void {
		for (let i = 0, laid = 0; i < 90 && laid < 7; i++) {
			const [x, z] = [(die() * 2 - 1) * 8.4, (die() * 2 - 1) * 8.4];
			if (far(x, z) > 0.84 || taken(x, z, 0.4) || byStone(x, z, 0.75)) continue;
			laid++;
			for (let head = 0; head < 4; head++) {
				const [dx, dz] = head ? [Math.sin(head * 1.9) * 0.24, Math.cos(head * 1.9) * 0.2] : [0, 0];
				b.add(new s.T.OctahedronGeometry(0.1), {
					at: [x + dx, 0.1 + (head % 2) * 0.06, z + dz],
					col: laid % 2 ? cream : c.gold
				});
			}
		}
	}
}

/* ---------- the island ---------- */

/** A point with a place and no picture, for the camera to make room for. */
function roomAt(s: Stuff, y: number): THREE.Object3D {
	const geometry = new s.T.BufferGeometry();
	geometry.setAttribute('position', new s.T.BufferAttribute(new Float32Array([0, y, 0]), 3));
	return Object.assign(new s.T.Object3D(), { name: 'room', geometry });
}

export const pensions: KindMaker = (s, { things: records, r, tone, seed = 'pensions', hidden = false }) => {
	const node = new s.T.Group();
	node.name = 'pensions';
	const land = makeIsle(s, { tone, r, seed });
	clearGround(s, land.node, tone);
	node.add(land.node);

	const unit = r / FIELD;
	const edge = rimOf(reachOf(land, r));
	const count = records.length;
	const [few, many] = [count < FEW, count > MANY];
	/** How many have a node of their own; the rest share one bed. */
	const own = many ? 10 : count;
	const rests = restsOf(s, records, hidden, own);
	const pool = count < 20 ? POOL : null;
	const put = settle(
		rests.map(({ what, scale, size: { w, h, d }, look }) => ({
			scale,
			w,
			h,
			d,
			side: look.look === 1 ? -1 : 1,
			wet: what === 'sipp'
		})),
		{
			from: count === 1 ? 7.4 : few ? 6.6 : many ? 3.4 : 4.6,
			edge,
			pool,
			gap: few ? 1 : many ? 0.55 : 0.7
		}
	);
	const scene = garden(s, tone, put, pool, edge);
	scene.node.scale.setScalar(unit);
	node.add(scene.node);

	const things: Record<string, ThingModel> = {};
	const crowd = thrifty(s);
	rests.forEach(({ record, what, size, look, fine }, i) => {
		const place = nth(put, i);
		const at: Vec3 = [place.x * unit, nth(scene.high, i) * unit, place.z * unit];
		const scale = place.scale * unit;
		const turn = -clamp((place.x / FIELD) * 0.3, -0.2, 0.2) * (few ? 1 : 0.4);
		const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
		/* A thing is laid by the middle of what it covers, whichever side its gate is on: in a crowd always the right. */
		const dx = (-(size.x0 + size.x1) / 2) * scale * (fine === 'low' ? 1 : place.side);
		const dz = (-(size.z0 + size.z1) / 2) * scale;
		const off: Vec3 = [cos * dx + sin * dz, 0, cos * dz - sin * dx];
		const shown = { ...look, side: place.side };
		const model = { at, h: place.h * unit, r: place.w * unit };
		if (i >= own) {
			pour(s, crowd, what, shown, { at: [at[0] + off[0], at[1], at[2] + off[2]], turn, scale });
			things[record.id] = { ...model, node: null };
			return;
		}
		const heaps = count > 5 ? thrifty(s) : heapsOf(s);
		pour(s, heaps, what, shown, { at: off, turn, scale });
		const one = pouredOut(s, heaps, record.id);
		one.position.set(...at);
		node.add(one);
		things[record.id] = { ...model, node: one };
	});
	if (count > own) node.add(pouredOut(s, crowd, 'bed'));
	if (count) node.add(roomAt(s, ((count === 1 ? HEADROOM.alone : HEADROOM.more) * r) / 5));
	return { node, hooks: land.hooks, things };
};
