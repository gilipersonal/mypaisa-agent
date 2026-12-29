/** Where the words under the front island stand (MA-496): beside its rock, to the right or to the left, whichever covers
 * less of its chain, of the next islands and of the walker. Pure numbers, px of the picture. */
import { clamp } from '#lib/world/ring.ts';
import { HOOK, TOP, type Foot, type Pad, type Pose } from './row.ts';

/** The walker as they are drawn, from the ground. */
const FIGURE = { tall: 78, half: 26 };
/** A flag as it stands on its month: another loan's stays in sight, for it can be pressed. */
const FLAG = { tall: 40, before: 5, after: 15 };
const GAP = 16;
/** How much less it must cover on the other side to go there, in plates. */
const MUCH = 0.06;

export interface PlateRoom {
	w: number;
	h: number;
	pad: Pad;
	/** The plate itself. */
	size: { w: number; h: number };
	own: Pose;
	/** Where its chain is tied, and how far it has let go, 0 to 1. */
	foot: Foot | null;
	free: number;
	others: readonly Pose[];
	walker: Foot | null;
	/** The other loans' flags. */
	flags: readonly Foot[];
}
export interface Stand {
	x: number;
	y: number;
	/** How much it covers there, in plates. */
	over: number;
}

interface Box {
	l: number;
	t: number;
	r: number;
	b: number;
}
/** What the two have in common, as a part of one plate and as a part of the thing itself. */
function covers(a: Box, thing: Box): { plates: number; whole: number } {
	const wide = Math.min(a.r, thing.r) - Math.max(a.l, thing.l);
	const tall = Math.min(a.b, thing.b) - Math.max(a.t, thing.t);
	if (wide <= 0 || tall <= 0) return { plates: 0, whole: 0 };
	const of = (box: Box): number => (wide * tall) / Math.max(1, (box.r - box.l) * (box.b - box.t));
	return { plates: of(a), whole: of(thing) };
}

function standAt(room: PlateRoom, side: 'left' | 'right'): Stand {
	const { own, size, pad, foot, walker } = room;
	const least = pad.left + 8;
	const x = clamp(
		side === 'left' ? own.x - GAP - size.w : own.x + GAP,
		least,
		Math.max(least, room.w - pad.right - size.w - 8)
	);
	const hook = own.y + HOOK * own.square;
	const low = Math.min(hook + 12, room.h - size.h - 8);
	// a little higher where that clears a flag
	const under = room.flags.filter((f) => f.x + FLAG.after > x && f.x - FLAG.before < x + size.w && f.y > low);
	const y = Math.max(Math.min(low, ...under.map((f) => f.y - FLAG.tall - size.h)), Math.min(low, hook - 4));
	const at = { l: x, t: y, r: x + size.w, b: y + size.h };
	let over = 0;
	for (const f of under) {
		const flag = { l: f.x - FLAG.before, t: f.y - FLAG.tall, r: f.x + FLAG.after, b: f.y };
		over += 0.2 * covers(at, flag).whole;
	}
	for (const p of room.others) {
		const isle = { l: p.x - p.half, t: p.y - TOP * p.square, r: p.x + p.half, b: p.y + HOOK * p.square };
		const { plates, whole } = covers(at, isle);
		// a small one that is quite hidden counts for more than its size
		over += p.seen * (plates + whole / 2);
	}
	if (foot && room.free < 1) {
		const chain = { l: Math.min(foot.x, own.x), t: hook, r: Math.max(foot.x, own.x), b: foot.y };
		over += 2 * (1 - room.free) * covers(at, chain).plates;
	}
	if (walker) {
		const { half, tall } = FIGURE;
		over += 1.5 * covers(at, { l: walker.x - half, t: walker.y - tall, r: walker.x + half, b: walker.y }).plates;
	}
	return { x, y, over };
}

/** Both places, and the one to be in: it stays where it is unless the other is clearly better. */
export function plateAt(room: PlateRoom, now: 'left' | 'right'): { left: Stand; right: Stand; side: 'left' | 'right' } {
	const left = standAt(room, 'left');
	const right = standAt(room, 'right');
	const stays = now === 'left' ? left.over <= right.over + MUCH : right.over > left.over + MUCH;
	return { left, right, side: stays ? 'left' : 'right' };
}
