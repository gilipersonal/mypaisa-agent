/** Where the words over the picture go (MA-496, 1d): a solid plate stands beside what it names, on the first side that is
 * clear of everything else, and is left out for a moment where none is. Pure numbers in px of the picture. */
export interface Box {
	l: number;
	t: number;
	r: number;
	b: number;
}
export type Side = 'up' | 'right' | 'left' | 'down';
export interface Named {
	id: string;
	/** The middle of what it names, and how far that reaches. */
	x: number;
	y: number;
	reach: number;
	/** The plate's own size. */
	w: number;
	h: number;
	/** The sides it may stand on, the best first. */
	sides: readonly Side[];
}
export interface Placed {
	x: number;
	y: number;
	side: Side;
	/** How far along the plate's edge its tip is. */
	tip: number;
}

const GAP = 9;
/** Clear of the picture's own edge, and of each other. */
const EDGE = 8;
const APART = 6;

export const meets = (a: Box, b: Box, gap = 0): boolean =>
	a.l < b.r + gap && b.l < a.r + gap && a.t < b.b + gap && b.t < a.b + gap;

const clamp = (n: number, from: number, to: number) => Math.max(from, Math.min(Math.max(from, to), n));

export function place(
	list: readonly Named[],
	room: { width: number; height: number },
	taken: readonly Box[]
): Map<string, Placed> {
	const laid = [...taken];
	const out = new Map<string, Placed>();
	for (const q of list) {
		if (!q.w || !q.h || !Number.isFinite(q.x + q.y)) continue;
		const far = q.reach + GAP;
		const at: Record<Side, readonly [number, number]> = {
			up: [q.x - q.w / 2, q.y - far - q.h],
			down: [q.x - q.w / 2, q.y + far],
			right: [q.x + far, q.y - q.h / 2],
			left: [q.x - far - q.w, q.y - q.h / 2]
		};
		const own: Box = { l: q.x - q.reach, r: q.x + q.reach, t: q.y - q.reach, b: q.y + q.reach };
		for (const side of q.sides) {
			const [ax, ay] = at[side];
			const x = clamp(ax, EDGE, room.width - q.w - EDGE);
			const y = clamp(ay, EDGE, room.height - q.h - EDGE);
			const box: Box = { l: x, t: y, r: x + q.w, b: y + q.h };
			if (meets(box, own, 2) || laid.some((b) => meets(box, b, APART))) continue;
			const flat = side === 'up' || side === 'down';
			out.set(q.id, { x, y, side, tip: clamp(flat ? q.x - x : q.y - y, 16, (flat ? q.w : q.h) - 16) });
			laid.push(box);
			break;
		}
	}
	return out;
}

/* ---------- what the plates keep clear of ---------- */

type At = Readonly<{ x: number; y: number }>;

/** A flag as `ridge/Mark.svelte` draws it from its foot: its ring, its pole and its cloth. Each can be pressed, and says
 * which loan ends there, so no plate may lie on one. */
export function flagBox(foot: At, phone: boolean): Box {
	const s = phone ? 0.82 : 1;
	return { l: foot.x - 6 * s, r: foot.x + 20 * s, t: foot.y - 37 * s, b: foot.y + 4 * s };
}
/** The walker, with the lamp at arm's length. */
export const walkerBox = (at: At, tall: number): Box => ({ l: at.x - 22, r: at.x + 26, t: at.y - tall, b: at.y });
/** An island as it is seen in its square, whose corners are empty. */
export const isleBox = (middle: At, square: number): Box => ({
	l: middle.x - square * 0.43,
	r: middle.x + square * 0.43,
	t: middle.y - square * 0.5,
	b: middle.y + square * 0.42
});
/** A chain from its flag up to its island, as a string of boxes: one box round it all would be mostly air. */
export function chainBoxes(foot: At, hook: At): Box[] {
	const n = Math.max(1, Math.ceil(Math.hypot(hook.x - foot.x, hook.y - foot.y) / 24));
	return Array.from({ length: n + 1 }, (_, i) => {
		const x = foot.x + ((hook.x - foot.x) * i) / n;
		const y = foot.y + ((hook.y - foot.y) * i) / n;
		return { l: x - 14, r: x + 14, t: y - 12, b: y + 12 };
	});
}

export interface Spots {
	/** The walker's feet, and how tall they are drawn. */
	at: At;
	man: number;
	/** The foot of the flag the last loan ends at, where the page says it is the last; the picture ends at `far`. */
	last?: At | null | undefined;
	far: number;
	now: { w: number; h: number };
	sun: { w: number; h: number };
	/** The foot of every flag there is. */
	flags: readonly At[];
	phone: boolean;
	room: { width: number; height: number; ground: number };
	/** Plates, buttons and cards, for both; the islands and the chain in front, for the one that stands still. */
	taken: readonly Box[];
	hung: readonly Box[];
}

/** Where the month walked to and the day the last loan ends are said. The first goes with the walker and may pass before an
 * island; the second stands still, and is left out where it would lie on anything at all. */
export function spotsOf(o: Spots): Map<string, Placed> {
	const flags = o.flags.map((f) => flagBox(f, o.phone));
	const taken = [...o.taken, ...flags, { l: 0, r: o.room.width, t: o.room.ground + 4, b: o.room.height }];
	const { at, man, last } = o;
	const out = place(
		[{ id: 'now', x: at.x, y: at.y - man / 2, reach: man / 2, ...o.now, sides: ['up', 'right', 'left'] }],
		o.room,
		taken
	);
	if (!last) return out;
	const now = out.get('now');
	const sun = place(
		[
			{
				id: 'sun',
				x: Math.min(o.far, last.x),
				y: last.y - 30,
				reach: 30,
				...o.sun,
				sides: o.phone ? ['up', 'left', 'right'] : ['left', 'up', 'right']
			}
		],
		o.room,
		[
			...taken,
			...o.hung,
			walkerBox(at, man),
			...(now ? [{ l: now.x, t: now.y, r: now.x + o.now.w, b: now.y + o.now.h }] : [])
		]
	);
	return new Map([...out, ...sun]);
}

/** Two years on the ground, so that the walk has a scale: the one the paper folds at, or one a third of the way; and a round
 * one far on. */
export function yearsOf(from: number, to: number, bend: number | undefined): [number, number] | undefined {
	const first = Math.ceil((from + 3) / 12);
	const last = Math.floor((to - 2) / 12);
	if (last < first) return undefined;
	const near = bend === undefined ? Math.round(first + (last - first) * 0.34) : Math.floor(bend / 12);
	return [near, Math.max(near + 1, Math.min(last, Math.ceil((near + last) / 2 / 5) * 5))];
}

/** "Drawn 8 times larger than in the range": why one mountain is not to be set against the rest. */
export function scaleWord(times: number, short: boolean): string {
	if (times < 1.15) return 'Drawn as large as in the range';
	const n = times < 10 ? String(Math.round(times * 10) / 10) : String(Math.round(times));
	return `Drawn ${n} times larger${short ? '' : ' than in the range'}`;
}
