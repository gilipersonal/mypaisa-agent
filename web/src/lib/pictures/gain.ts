/** What the picture of an investment says of its gain (MA-503), in 3D and flat alike. Of the height of the offices, the
 * metal or the bars, the fresh green at the top is exactly the part that rose; a bare steel frame over them is, on the same
 * scale, what it fell by. */
import { clamp } from '#lib/world/flat/motion.ts';
import type { Corner2 } from './bench.ts';
import type { Look } from './types.ts';

export interface InvestmentLook extends Look {
	/** Nothing is left of it: only its frame stands. */
	empty?: boolean | undefined;
}

export interface Gain {
	/** Somebody says how it did. */
	known: boolean;
	up: number;
	down: number;
	empty: boolean;
	/** Amounts are on show and this one has no gain on record: pale stone, its blinds down. Where nobody says whether they
	 * are (a picker, a list of kinds) it stands in its own colours and claims nothing. */
	blank: boolean;
}

/** The most a frame stands over what is left: further, and it would be all there is to see. */
const MOST = 1.2;

export function gainOf(o: InvestmentLook): Gain {
	const known = !o.hidden && typeof (o.up ?? o.down) === 'number';
	return {
		known,
		up: known ? clamp(o.up ?? 0, 0, 1) : 0,
		down: known ? clamp(o.down ?? 0, 0, MOST) : 0,
		empty: known && o.empty === true,
		blank: !known && o.hidden === false
	};
}

/** The height over which a thing is fresh: nowhere, when nothing rose. */
export const levelOf = (top: number, high: number, up: number): number => (up > 0 ? top - high * up : Infinity);

/** The part of an outline over a level, or under it. */
export function half(corners: readonly Corner2[], level: number, over: boolean): Corner2[] {
	const inside = ([, y]: Corner2): boolean => (over ? y >= level : y <= level);
	return corners.flatMap((a, i) => {
		const b = corners[(i + 1) % corners.length] ?? a;
		const kept = inside(a) ? [a] : [];
		if (inside(a) === inside(b)) return kept;
		const part = (level - a[1]) / (b[1] - a[1]);
		return [...kept, [a[0] + (b[0] - a[0]) * part, level] as const];
	});
}

/** The bars in a briefcase, of uneven height so that they claim no climb. There are always five: they stand for what it
 * holds, and never for how many that is. */
export const BARS = [0.66, 0.9, 0.74, 1, 0.8] as const;

/* ---------- what stands for what it holds ---------- */

/** What a market hall is told besides. */
export interface HallLook extends InvestmentLook {
	/** How many things it holds. */
	n?: number | undefined;
}

/** The stalls of a market hall: how many arches it has, and how many of them are open. One with nothing behind it has its
 * shutter down; when nobody says, all are open, with nothing set out. */
export function stallsOf(o: HallLook): { arches: number; open: number; stocked: boolean } {
	const holds = !o.hidden && o.n ? Math.max(1, Math.round(o.n)) : 0;
	const arches = clamp(holds, 5, 7);
	return { arches, open: holds || arches, stocked: holds > 0 };
}
