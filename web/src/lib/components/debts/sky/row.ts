/** Where the islands hang over the range (MA-496): pure numbers, px of the picture, y down, and no page. A place in the row
 * is a number of islands, not of px: 0 is the first to end in front, 1.5 is halfway from the second to the third.
 *
 * The row goes along with the walk. The island in front hangs beside its own flag, so that its chain comes down to it
 * steeply as a balloon's string does, and never lies along the ridge; where the sky over the flag is deep enough for the
 * walker to pass underneath, it hangs right over it. The others follow at even distances, smaller and paler, whatever
 * their months are. Every island is drawn at one size: it says what a loan is, never how much. */
import { clamp, mix, soft } from '#lib/world/ring.ts';

/** How far a thing stands up from the middle of its square, how far below it its chain is fixed, and how wide its island
 * is: the tallest of the ten, as parts of the square. */
export const TOP = 0.5;
export const HOOK = 0.42;
export const WIDE = 0.86;
const TALL = TOP + HOOK;

export interface Pad {
	top: number;
	right: number;
	bottom: number;
	left: number;
}
/** Where a chain is tied, in px. */
export interface Foot {
	x: number;
	y: number;
}

export interface RowRoom {
	w: number;
	h: number;
	pad: Pad;
	/** Each island's flag, in the order they end; null for one that has no end. */
	feet: readonly (Foot | null)[];
	/** The highest paper within an island's reach, at any x. */
	roof: (x: number) => number;
}

export interface Row {
	n: number;
	pad: Pad;
	w: number;
	/** The square the front one is drawn in, and how wide its island is. */
	square: number;
	wide: number;
	/** A phone held upright. */
	slim: boolean;
	/** From one island to the next: beside the front one, and further out. */
	step: number;
	far: number;
	/** How many are seen to one side, and how small the first of them is. */
	seen: number;
	small: number;
	/** Where each hangs while it is in front: its middle, and its hook. */
	homes: readonly number[];
	hooks: readonly number[];
}

/** The least a front chain comes down, so that it hangs and does not lie. */
const DROP = { slim: 42, wide: 50 };
/** What the walker and the month over their head need, from the ground up, and to either side. */
const WALKER = { tall: 104, half: 48 };

const isSlim = (room: Pick<RowRoom, 'w'>): boolean => room.w < 640;

/** How large the front one is: as large as it is asked to be, but never so large that the shallowest sky it will hang in
 * leaves no room for its chain and for rising free. */
export function squareOf(room: RowRoom): number {
	const slim = isSlim(room);
	const free = room.w - room.pad.left - room.pad.right;
	const alone = room.feet.length < 2;
	const wish = alone ? (slim ? 158 : 232) : slim ? 150 : 184;
	const most = Math.min(wish, free * 0.5) / WIDE;
	const depths = room.feet.map((f) => (f ? f.y : room.h * 0.6) - room.pad.top);
	const deep = Math.min(...depths, room.h) - (slim ? DROP.slim : DROP.wide);
	return clamp(deep / (TALL * (alone ? 1.34 : 1.08)), Math.min(96 / WIDE, most), most);
}

/** How far a flag's own sky is deep enough for the island to hang right over it: 0 beside it, 1 over it. The walker stands
 * at the flag when the island is let go. */
function overhead(room: RowRoom, foot: Foot, square: number, zoom: number): number {
	const spare = foot.y - room.pad.top - TALL * square * zoom;
	return soft((spare - WALKER.tall * 0.8) / (WALKER.tall * 0.7));
}

/** The place it would hang if it were the only one. */
function ownHome(room: RowRoom, foot: Foot | null, square: number, zoom = 1): number {
	const { pad, w } = room;
	const half = (square * WIDE * zoom) / 2;
	const least = pad.left + half + 6;
	const most = Math.max(least, w - pad.right - half - 6);
	if (!foot) return clamp(most - half * 0.3, least, most);
	const beside = half + WALKER.half;
	return clamp(foot.x + mix(beside, 0, overhead(room, foot, square, zoom)), least, most);
}

/** How high its hook is there. What the sky has over goes first to the chain, then to the room it rises into when it is
 * let go, then to both. */
function ownHook(room: RowRoom, foot: Foot | null, square: number, x: number, zoom = 1): number {
	const slim = isSlim(room);
	const least = slim ? DROP.slim : DROP.wide;
	const tall = TALL * square * zoom;
	const top = room.pad.top + tall;
	const low = Math.min(room.roof(x) - (slim ? 30 : 34), foot ? foot.y - least : room.h);
	const spare = Math.max(0, low - top);
	const rise = tall * 0.4;
	// one that has the sky to itself hangs on a longer chain, and rises the less for it
	const more = room.feet.length < 2 && !slim ? Math.min(spare * 0.4, 34) : 0;
	return Math.max(top, low - Math.max(more, Math.max(0, spare - rise) * 0.5));
}

/** Moves places together until no two that follow each other are further apart than `most`, each giving way the more the
 * less it is held. From one to the next the front goes on by at most half a step, or a swipe to the left would carry
 * what it holds to the right. */
export function held(own: readonly number[], hold: readonly number[], most: number): number[] {
	const x = [...own];
	for (let round = 0; round < 60; round++) {
		let moved = 0;
		for (let i = 1; i < x.length; i++) {
			const [a = 0, b = 0] = [x[i - 1], x[i]];
			const over = Math.abs(b - a) - most;
			if (over <= 0.01) continue;
			const [ha = 1, hb = 1] = [hold[i - 1], hold[i]];
			const by = Math.sign(b - a) * over;
			x[i - 1] = a + (by * hb) / (ha + hb);
			x[i] = b - (by * ha) / (ha + hb);
			moved += over;
		}
		if (moved < 0.1) break;
	}
	return x;
}

export function layRow(room: RowRoom): Row {
	const slim = isSlim(room);
	const { feet, pad, w } = room;
	const n = feet.length;
	const square = squareOf(room);
	const wide = square * WIDE;
	// two or three have the sky to themselves
	const air = slim ? 1 : clamp(1 + (4 - n) * 0.3, 1, 1.6);
	const step = (wide * (slim ? 0.86 : 0.82) + (slim ? 12 : 26)) * air;
	const homes = held(
		feet.map((f) => ownHome(room, f, square)),
		// one whose sky is shallow has to be close to its flag; the others have the depth to lean
		feet.map((f) => (f ? 1 + 9 * (1 - overhead(room, f, square, 1)) : 1)),
		step * 0.5
	);
	return {
		n,
		pad,
		w,
		square,
		wide,
		slim,
		step,
		far: (wide * 0.5 + (slim ? 12 : 26)) * air,
		seen: slim ? 1.3 : 4.2,
		small: slim ? 0.48 : 0.64,
		homes,
		hooks: homes.map((x, i) => ownHook(room, feet[i] ?? null, square, x))
	};
}

/** Through each one's own place, and smoothly between, with no overshoot. */
export function between(places: readonly number[], w: number): number {
	const last = places.length - 1;
	if (last < 1) return places[0] ?? 0;
	const at = clamp(w, 0, last);
	const i = Math.min(last - 1, Math.floor(at));
	const f = at - i;
	const p = (k: number): number => places[clamp(k, 0, last)] ?? 0;
	const slope = (k: number): number => {
		const before = p(k) - p(k - 1);
		const after = p(k + 1) - p(k);
		return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
	};
	const gap = p(i + 1) - p(i);
	return p(i) + ((gap * (3 - 2 * f) + slope(i + 1) * (f - 1)) * f + slope(i) * (1 - f) * (1 - f)) * f;
}

/** How far to the side an island is that is `a` places from the front. */
function reach(row: Row, a: number): number {
	const u = Math.min(a, 1.5) / 1.5;
	return row.far * a + (row.step - row.far) * 1.12 * (1 - (1 - u) * (1 - u));
}

/* ---------- where one is ---------- */

/** The same soft spring as the hand's, as a curve from 0 to 1: how an island rises when it is let go. */
export function sprung(t: number): number {
	if (t <= 0) return 0;
	if (t >= 1) return 1;
	const w = 8.4;
	return 1 - Math.exp(-0.8 * w * t) * (Math.cos(0.6 * w * t) + (0.8 / 0.6) * Math.sin(0.6 * w * t));
}
/** How far `f` is from `a` to `b`, 0 to 1. */
export const part = (f: number, a: number, b: number): number => clamp((f - a) / (b - a), 0, 1);

export interface Moment {
	/** The place in the row that is in front. */
	at: number;
	/** 0 the row, 1 close to the front one: the others stand back. */
	near: number;
	/** 0 not here yet, 1 arrived. */
	here: number;
}
export interface Pose {
	/** How many places from the front, and to which side. */
	d: number;
	a: number;
	x: number;
	y: number;
	/** Where its middle would be if it were still tied: its chain hangs from there. */
	rest: number;
	/** The square it is drawn in, and half its island. */
	square: number;
	half: number;
	/** 0 not seen, 1 whole. */
	seen: number;
	/** 0 tied, 1 risen. */
	lift: number;
}

export function poseOf(row: Row, room: RowRoom, i: number, free: number, now: Moment): Pose {
	const { pad, square, slim } = row;
	const d = i - now.at;
	const a = Math.abs(d);
	const lone = soft(1 - a);
	const e = now.near;

	/* Close to, the row stands where the front one's own flag is: the range is lifted, and its flag has moved. */
	const k = clamp(Math.round(now.at), 0, row.n - 1);
	const foot = room.feet[k] ?? null;
	const zoom = 1 + 0.16 * e;
	let homeX = between(row.homes, now.at);
	let hook = between(row.hooks, now.at);
	if (e > 0) {
		const nearX = ownHome(room, foot, square, zoom);
		homeX = mix(homeX, nearX, e);
		hook = mix(hook, ownHook(room, foot, square, nearX, zoom), e);
	}

	const x = homeX + Math.sign(d) * reach(row, a) * (1 + 0.34 * e);
	const back = a < 1 ? mix(row.small, 1, lone) : row.small * Math.pow(0.88, a - 1);
	const lift = sprung(part(free, 0.12, 1));
	let z = back * mix(1 - 0.14 * e, zoom, lone) * (1 - 0.05 * lift);
	/* Never into the paper, never over the page's words at the top. */
	const high = room.roof(x);
	z = Math.min(z, Math.max(0.12, (high - pad.top - 20) / (TALL * square * 1.06)));
	const s = square * z;
	const up = row.wide * (slim ? 0.02 : 0.1) * Math.pow(a, 0.75);
	const clear = 34 * mix(0.6, 1, lone) * Math.min(1, z * 1.4);
	/* The others hang level with the front one's middle, a little higher the further they are. */
	const level = mix(hook - HOOK * square * mix(row.small, 1, lone) - (1 - lone) * square * 0.16, hook - HOOK * s, lone);
	let rest = Math.max(Math.min(level - up, high - clear - HOOK * s), pad.top + TOP * s);
	const rise = Math.min(square * TALL * 0.7 * z, Math.max(10 * z, rest - TOP * s - pad.top + 8 * lone));
	let y = rest - rise * lift;

	let seen = a < 1 ? mix(0.88, 1, lone) : 0.88 - 0.12 * (a - 1);
	seen *= clamp((row.seen + 0.35 - a) / 0.6, 0, 1) * mix(1, lone, e * 0.72) * clamp((z - 0.16) / 0.12, 0, 1);
	const half = (s * WIDE) / 2;
	// at either side it is on its way out before it gets under a card; on a phone it looks in from the edge
	if (!slim) seen *= clamp((x - pad.left + half * 0.2) / half, 0, 1);
	if (!slim || pad.right > 24) seen *= clamp((row.w - pad.right - x + half * 0.2) / half, 0, 1);
	if (now.here < 1) {
		const g = soft(part(now.here, Math.min(0.4, a * 0.12), Math.min(1, 0.5 + a * 0.12)));
		seen *= g;
		rest += (1 - g) * 26;
		y += (1 - g) * 26;
	}
	return { d, a, x, y, rest, square: s, half, seen: clamp(seen, 0, 1), lift };
}

/** How far the front one goes for one place, in px: a finger moves it one to one. */
export function stepOf(row: Row, room: RowRoom, at: number, near: number): number {
	const i = clamp(Math.round(at), 0, Math.max(0, row.n - 1));
	const x = (w: number): number => poseOf(row, room, i, 0, { at: w, near, here: 1 }).x;
	return Math.max(90, Math.abs(x(at + 0.03) - x(at - 0.03)) / 0.06);
}

/** The row has two ends: past them it gives a little, less and less. What the hand turns runs on underneath, so that it
 * comes back without a jump. */
export function give(x: number, n: number): number {
	const last = Math.max(0, n - 1);
	if (x < 0) return -0.22 * (1 - Math.exp(x * 1.4));
	if (x > last) return last + 0.22 * (1 - Math.exp((last - x) * 1.4));
	return x;
}
