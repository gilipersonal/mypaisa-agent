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
