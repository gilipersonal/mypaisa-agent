/** The chain from an island down to the flag at the month its loan ends (MA-496): how it hangs, where its links are, and how
 * it lets go. Pure numbers, px, y down. It says nothing about how much is owed or for how long: it only ties the thing to
 * the month. */
import { clamp, mix, soft } from '#lib/world/ring.ts';
import type { Foot } from './row.ts';

/** How long the letting go takes, in ms. */
export const FREE_MS = 900;
/** Into how many pieces a hanging chain is cut. */
const CUTS = 40;

/** A chain as it hangs, from its flag (first) to the island's hook (last). */
export interface Strand {
	x: readonly number[];
	y: readonly number[];
	/** How far along it each point is; the last is its length. */
	s: readonly number[];
}
const nth = (list: readonly number[], i: number): number => list[i] ?? 0;
export const lengthOf = (strand: Strand): number => strand.s.at(-1) ?? 0;

/** A string that hangs: a catenary a little longer than it needs to be. It is in the air, nearer to us than the paper is, so
 * nothing holds it up between its ends. `sway` pushes its belly to the side as the row turns. */
export function hang(foot: Foot, hook: Foot, sway: number): Strand {
	const dx = hook.x - foot.x;
	const dy = foot.y - hook.y;
	const far = Math.abs(dx);
	const straight = Math.hypot(dx, dy) || 1;
	const side = dx < 0 ? -1 : 1;
	const longer = 1 + 0.2 / (1 + (far * far) / 3600);
	const u = Math.sqrt(6 * (longer - 1)) * (1 - 0.15 * (longer - 1));
	const c = far / (2 * u);
	const leans = far > 2;
	const mid = leans ? Math.asinh(dy / (2 * c * Math.sinh(u))) : 0;
	const from = c * Math.sinh(mid - u);
	const to = c * Math.sinh(mid + u);
	const low = c * Math.cosh(mid - u);
	const swing = sway * Math.min(straight * 0.55, 130);
	// one that hangs nearly straight down has a belly of its own, or it would look like a rod
	const belly = 0.075 * straight * (1 - soft(far / (straight * 0.55)));
	const x: number[] = [];
	const y: number[] = [];
	const s: number[] = [];
	for (let i = 0; i <= CUTS; i++) {
		const t = i / CUTS;
		let px = foot.x + dx * t;
		let py = foot.y - dy * t;
		if (leans) {
			const g = Math.asinh(mix(from, to, t) / c);
			px = foot.x + side * (g - (mid - u)) * c;
			py = foot.y - (c * Math.cosh(g) - low);
		}
		const b = Math.sin(Math.PI * t);
		px += (swing * b * Math.abs(dy)) / straight - side * belly * b * (1.3 - 0.6 * t);
		py += (swing * b * dx * 0.8) / straight;
		s.push(i ? nth(s, i - 1) + Math.hypot(px - nth(x, i - 1), py - nth(y, i - 1)) : 0);
		x.push(px);
		y.push(py);
	}
	return { x, y, s };
}

export interface Link {
	x: number;
	y: number;
	/** Which way it hangs: 0 is straight up. */
	turn: number;
	/** 0 gone, 1 whole. */
	seen: number;
	/** Seen from its edge: every other one. */
	edge: boolean;
}

/** The point `at` px along it, and which way it runs there. */
function pointAt(strand: Strand, at: number, from = 0): { i: number; x: number; y: number; tx: number; ty: number } {
	const { x, y, s } = strand;
	let i = from;
	while (i < s.length - 2 && nth(s, i + 1) < at) i++;
	const gap = nth(s, i + 1) - nth(s, i) || 1;
	const tx = (nth(x, i + 1) - nth(x, i)) / gap;
	const ty = (nth(y, i + 1) - nth(y, i)) / gap;
	const on = at - nth(s, i);
	return { i, x: nth(x, i) + tx * on, y: nth(y, i) + ty * on, tx, ty };
}

/** Links from the flag up at an even pitch. What is over goes on up into the rock, so that a chain pays out and never
 * jumps. */
export function linksOf(strand: Strand, pitch: number): Link[] {
	const links: Link[] = [];
	const long = lengthOf(strand);
	let i = 0;
	for (let at = pitch * 0.5; at < long + pitch * 0.6 && links.length < 260; at += pitch) {
		const p = pointAt(strand, at, i);
		i = p.i;
		links.push({ x: p.x, y: p.y, turn: Math.atan2(p.tx, -p.ty), seen: 1, edge: links.length % 2 === 1 });
	}
	return links;
}

export interface Bead {
	x: number;
	y: number;
	seen: number;
}
/** How far a bead is from the next, in px. */
const BEAD = 4.8;

/** A chain seen from afar: beads from the island's hook down, `tail` px of them, the last ones fading. They are counted
 * from the hook, so that they stay where they are while the tail grows. */
export function beadsOf(strand: Strand, tail: number): Bead[] {
	const long = lengthOf(strand);
	const many = Math.floor(Math.min(tail, long) / BEAD);
	// all of it is drawn: it is tied at its flag, and nothing fades
	const whole = tail >= long;
	return Array.from({ length: many }, (_, i) => {
		const { x, y } = pointAt(strand, long - (i + 0.5) * BEAD);
		return { x, y, seen: whole ? 1 : 1 - soft(clamp((i / many - 0.3) / 0.7, 0, 1)) };
	});
}

/** Always the same for the same number, so that a link falls the same way twice. */
function die(n: number): number {
	const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
	return x - Math.floor(x);
}

/** The chain `ms` after it was let go. It comes down link by link, the topmost first, and is gone before it is anywhere:
 * into the paper's edge, or a hand's breadth down in front of it. `land` is the top of the paper. */
export function letGo(links: readonly Link[], ms: number, pitch: number, land: (x: number) => number): Link[] {
	if (ms <= 70) return [...links];
	return links.map((l, i) => {
		const under = links.length - 1 - i;
		const t = (ms - 70 - Math.min(under * 8, 170 + under * 1.6)) / 1000;
		if (t <= 0) return l;
		const gap = land(l.x) - pitch * 0.3 - l.y;
		const fall = gap > 40 ? gap : 96;
		const drop = 1500 * t * t;
		return {
			...l,
			x: l.x + (die(i) - 0.5) * 60 * t,
			y: l.y + Math.min(fall, drop),
			turn: l.turn + (die(i + 50) - 0.5) * 9 * t,
			seen: 1 - soft(clamp((drop / fall - 0.42) / 0.58, 0, 1))
		};
	});
}

/** How much of a chain is drawn as beads, from its island down, for one that is `a` places from the front: the first
 * neighbour's is long enough to say where it goes, a far one's is a tail that fades. The one in front has all of its. */
export function tailOf(long: number, a: number): number {
	return Math.min(long, mix(150, 54, clamp(a - 1, 0, 1)));
}
