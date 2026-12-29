/** From where the sheets stand (`lay.ts`) to what is drawn of each (`paper.ts`): once for each size and set of figures,
 * never while anything moves (MA-496, 1d). */
import { ticksOf } from './air.ts';
import { pick, type Laid, type Lay, type Own } from './lay.ts';
import { edgeOver, footprints, mountain, outline, seedOf, type FoldPaths, type Outline } from './paper.ts';

/** How far a lifted mountain runs on to the left of its first month, so that it can swell without showing its edge. */
export const BLEED = 120;

/** The inside of the lowest sheet, or of one lifted out. */
export interface Inside {
	folds: FoldPaths[];
	/** Where the mist begins, from the ground up. */
	mist: number;
	/** What has been walked: up to this x, with the steps in it. */
	past: { x: number; feet: string } | null;
}
export interface Cut extends Outline {
	/** What is drawn, in px of the picture: the box it has to itself. */
	box: { x: number; y: number; width: number; height: number };
	/** Where the evening comes to on it. */
	right: number;
	/** Thick enough for the light to lie along its edge. */
	thick: boolean;
	inside: Inside | null;
}

function inside(lay: Lay, s: Laid, x: (m: number) => number, y: (length: number) => number, on?: number): Inside {
	const { ground, big, t, now } = lay;
	const at = (i: number): number => pick(s.v, i);
	const tall = ground - y(at(0));
	const months = t.slice(0, s.last + 1);
	const top = edgeOver(
		months.map(x),
		months.map((_, i) => y(at(i)))
	);
	const right = x(pick(t, s.last, lay.final));
	const nowX = x(now);
	return {
		folds: mountain({
			cut: big ? 'big' : 'small',
			seed: seedOf(s.id),
			// a page may begin the land further in: its mountain still begins where it is seen to
			x0: on ? lay.left : Math.min(lay.left, big ? 34 : 22),
			x1: right,
			ground,
			top,
			cliff: at(s.last - 1) > at(0) * 0.3,
			snow: tall > 60 ? ground - tall * 0.56 : 0,
			pines: tall > 50 ? (big ? 13 : 9) : 0,
			...(on ? { on } : {})
		}),
		mist: ground - tall * 0.7,
		past: now > lay.first ? { x: nowX, feet: footprints(lay.left, nowX, top, big) } : null
	};
}

/** A sheet as it lies in the range. */
export function cutSheet(lay: Lay, j: number): Cut | null {
	const s = lay.sheets[j];
	if (!s) return null;
	const { sheets, t, ground } = lay;
	const { last } = s;
	/* Several that are cleared in one month come down together, each a step under the one on it. */
	const ends = (q: Laid): boolean => q.last === last && pick(q.v, last) === 0;
	let drop: number | undefined;
	if (ends(s) && sheets.some((q) => q !== s && ends(q)))
		drop = lay.y(sheets.slice(0, j).reduce((a, q) => a + pick(q.v, q.last === last ? last - 1 : last), 0));
	const edge = outline({
		v: s.v,
		t,
		x: lay.x,
		y: (length, i) => lay.y(pick(s.under, i) + length),
		foot: (i) => lay.y(pick(s.under, i)),
		last,
		drop
	});
	const right = lay.x(pick(t, last, lay.final));
	const high = Math.max(...s.over.slice(0, last + 1));
	const low = Math.min(...s.under.slice(0, last + 1));
	const y = Math.floor(lay.y(high) - 14);
	const bottom = j ? Math.min(ground, Math.ceil(lay.y(low) + 20)) : ground;
	return {
		...edge,
		box: { x: -6, y, width: Math.ceil(right + 8) + 6, height: bottom - y },
		right,
		thick: Math.max(...s.v) * lay.k > 5,
		inside: j ? null : inside(lay, s, lay.x, lay.y)
	};
}

/** A sheet as its own mountain, standing on the ground as wide as the land. */
export function cutOwn(lay: Lay, s: Laid, own: Own): Cut {
	const { ground, t } = lay;
	const y = (length: number): number => ground - length * own.k;
	return {
		...outline({ v: s.v, t, x: own.x, y, foot: () => ground, last: s.last, from: -BLEED }),
		box: { x: -BLEED, y: 0, width: lay.width + BLEED, height: ground },
		right: own.x(own.end),
		thick: true,
		inside: inside(lay, s, own.x, y, BLEED)
	};
}

export const ticksIn = (lay: Lay, own?: Own): string =>
	ticksOf(own ? own.x : lay.x, lay.first, own ? own.end : lay.final, lay.ground);
