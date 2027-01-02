/** Where each pension's garden stands on its island (MA-503), on ten units across its half: the largest at the back, none
 * on another, and no gate behind what stands before it. All shrink together, on one scale, until all fit. */
import { FIELD, clamp, mix } from './things.ts';
import type { Pair } from './things.ts';

/** Fewer than this stand like a garden each, and are looked at from more than one side before they are settled. */
export const FEW = 8;
/** More than this are a crowd. */
export const MANY = 40;

/** What a garden asks for: its scale against the others', and its sizes before any scale. */
export interface Asks {
	scale: number;
	w: number;
	h: number;
	d: number;
	/** Its gate's side, 1 the right and -1 the left, unless it is seen better on the other. */
	side: 1 | -1;
	/** It likes to lie by the water. */
	wet: boolean;
}
/** The middle of a piece of ground, and half its width and depth. */
export interface Plot {
	x: number;
	z: number;
	w: number;
	d: number;
}
export interface Placed extends Plot {
	h: number;
	scale: number;
	side: 1 | -1;
}
export interface Ground {
	/** The scale that is tried first. */
	from: number;
	/** How far the ground goes at an angle that starts at the front. */
	edge: (angle: number) => number;
	pool: Plot | null;
	/** How much air each asks for round it. */
	gap: number;
}

/** A gate's middle is this far to the side of its garden's, before its scale. */
export const GATE_ASIDE = 0.62;
/** The camera's usual height over the ground, which is what may hide one thing behind another. */
const [TALL, FLAT] = [Math.cos(0.36), Math.sin(0.36)];

/** A sunflower's seeds: even, and never in rows. */
function spotsFor(count: number): Pair[] {
	const spots = count > MANY ? Math.max(900, count * 2) : 620;
	return Array.from({ length: spots }, (_, i): Pair => {
		const angle = i * 2.39996 + 0.3;
		const far = Math.sqrt((i + 0.5) / spots) * FIELD * 1.2;
		return [Math.sin(angle) * far, Math.cos(angle) * far];
	});
}

/** How far apart two plots lie; below 0 where one is on the other. */
function apart(a: Plot, b: Plot): number {
	const [dx, dz] = [Math.abs(a.x - b.x) - a.w - b.w, Math.abs(a.z - b.z) - a.d - b.d];
	return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}
/** How much of each other's width two cover, seen from the front. */
const shared = (x: number, w: number, other: number, half: number): number =>
	Math.min(x + w, other + half) - Math.max(x - w, other - half);
/** How much of `back`'s height `front` hides, 0 to 1. */
const hides = (front: Placed, back: Placed): number =>
	clamp((front.h * TALL - (front.z + front.d) * FLAT + (back.z + back.d) * FLAT) / (back.h * TALL), 0, 1);

/** What it costs to stand one before or behind another that is already there. */
function costBeside(own: Placed, other: Placed): number {
	const both = shared(own.x, own.w, other.x, other.w);
	if (both <= 0) return 0;
	if (own.z <= other.z) return ((2 * both) / (2 * own.w)) * hides(other, own);
	let cost = ((2.4 * both) / (2 * other.w)) * hides(own, other);
	/* The farther one's gate is never behind the nearer one, from a little to either side too. */
	const gate = other.x + other.side * GATE_ASIDE * other.scale;
	const lean = 0.3 * (own.z - other.z - other.d);
	const over = shared(own.x, own.w, gate, 0.5 * other.scale + lean);
	if (over > 0) {
		const nearer = ((own.z + own.d - other.z - other.d) * FLAT) / (own.h * TALL);
		cost += 2.6 * Math.min(1, over / (0.9 * other.scale)) * clamp(1.15 - nearer, 0, 1);
	}
	return cost;
}

/** How much of a gate on one side is covered, seen from the front and a little round each way. */
function coveredGate(put: readonly Placed[], own: Placed, side: 1 | -1): number {
	let sum = 0;
	for (const yaw of [-0.3, 0, 0.3]) {
		const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
		const [gx, gz] = [own.x + side * GATE_ASIDE * own.scale, own.z + own.d];
		const [x, z] = [gx * cos - gz * sin, gx * sin + gz * cos];
		const half = 0.52 * own.scale;
		let worst = 0;
		for (const other of put) {
			if (other === own || other.z - other.d < own.z + own.d - 0.1) continue;
			const ox = other.x * cos - other.z * sin;
			const oz = other.x * sin + (other.z - other.d * 0.4) * cos;
			const over = shared(x, half, ox, other.w);
			if (over <= 0) continue;
			const high = clamp((other.h * TALL - (oz - z) * FLAT) / (0.72 * own.scale * TALL), 0, 1);
			worst = Math.max(worst, Math.min(1, over / (2 * half)) * high);
		}
		sum += worst / 3;
	}
	return sum;
}

/** A place for each, the largest first and the answer in the same order. */
export function settle(asks: readonly Asks[], { from, edge, pool, gap }: Ground): Placed[] {
	const count = asks.length;
	const spots = spotsFor(count);
	const inside = (x: number, z: number, room: number): boolean => Math.hypot(x, z) + room < edge(Math.atan2(x, z));
	const onLand = ({ x, z, w, d }: Plot): boolean =>
		inside(x - w, z - d, 0.35) &&
		inside(x + w, z - d, 0.35) &&
		inside(x - w, z + d, 0.55) &&
		inside(x + w, z + d, 0.55);

	/** What it costs to stand there, or null where it cannot. */
	function costOf(own: Placed, i: number, wet: boolean, air: number, put: readonly Placed[]): number | null {
		if (!onLand(own) || (pool && apart(own, pool) < 0.1)) return null;
		/* The largest at the back and a little left of the middle, the smallest at the front. */
		const like = count === 1 ? -0.1 : mix(-0.44, 0.52, Math.pow(i / (count - 1), 0.75));
		let cost = 0.9 * (own.z / FIELD - like) ** 2;
		cost += i ? 0.05 * (own.x / FIELD) ** 2 : 1.1 * (own.x / FIELD + (count === 1 ? 0.12 : 0.26)) ** 2;
		let near = 9;
		for (const other of put) {
			const between = apart(own, other);
			if (between < air) return null;
			near = Math.min(near, between);
			cost += costBeside(own, other);
		}
		cost += 0.5 * Math.exp(-near / 1.1);
		if (wet && pool) cost -= 0.5 * Math.exp(-Math.hypot(own.x - pool.x, own.z - pool.z) / 4);
		return cost;
	}
	function lay(largest: number): Placed[] | null {
		const put: Placed[] = [];
		for (const [i, ask] of asks.entries()) {
			const scale = largest * ask.scale;
			const size = { w: (ask.w * scale) / 2, d: (ask.d * scale) / 2, h: ask.h * scale, scale, side: ask.side };
			/* It shrinks with them, so that a crowd of any number fits in the end. */
			const air = gap * (0.25 * Math.min(1, largest) + 0.16 * size.w);
			let best: Placed | null = null;
			let least = Infinity;
			for (const [x, z] of spots) {
				const own = { x, z, ...size };
				const cost = costOf(own, i, ask.wet, air, put);
				if (cost === null || cost >= least) continue;
				least = cost;
				best = own;
			}
			if (!best) return null;
			put.push(best);
		}
		return put;
	}

	if (count >= FEW)
		for (let largest = from; ; largest *= count > MANY ? 0.94 : 0.97) {
			const put = lay(largest);
			if (put) return put;
		}
	/* A few are worth a second look: a little smaller, if every gate is then seen better. */
	let [first, least] = [0, Infinity];
	let found: Placed[] = [];
	for (let largest = from; ; largest *= 0.97) {
		const put = lay(largest);
		if (!put) continue;
		first ||= largest;
		let score = 1.5 * (1 - largest / first);
		const great = put[0]?.scale ?? 1;
		for (const own of put) {
			const [left, right] = [coveredGate(put, own, -1), coveredGate(put, own, 1)];
			if (Math.abs(left - right) > 0.02) own.side = left < right ? -1 : 1;
			score += Math.min(left, right) * (0.4 + (0.6 * own.scale) / great);
		}
		if (score < least) [least, found] = [score, put];
		if (least < 0.03 || largest < first * 0.78) return found;
	}
}
