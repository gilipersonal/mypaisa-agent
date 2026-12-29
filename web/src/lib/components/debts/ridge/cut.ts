/** From where the sheets stand (`lay.ts`) to what is drawn of each (`paper.ts`): once for each size and set of figures,
 * never while anything moves (MA-496, 1d). A sheet thick enough to hold land has its own, the large range's and a card's. */
import { ticksOf } from './air.ts';
import { faceOf, isCliff, leavesOf, tearOf } from './cliff.ts';
import { pick, type Laid, type Lay, type Own } from './lay.ts';
import {
	edgeOver,
	footprints,
	mountain,
	outline,
	reliefOf,
	seedOf,
	type FoldPaths,
	type Outline,
	type Pt
} from './paper.ts';

/** How far a lifted mountain runs on to the left of its first month, so that it can swell without showing its edge. */
export const BLEED = 120;

/** A sheet where it lies: its top and its foot at each of its months, in y. */
export interface Bed {
	s: Laid;
	t: Lay['t'];
	x: Lay['x'];
	top: (i: number) => number;
	foot: (i: number) => number;
	/** The torn cliff it ends in, if it ends in one. */
	face: Pt[] | null;
	big: boolean;
	/** Where its land begins. */
	x0: number;
	/** It runs on to the left of that, out of the picture. */
	on?: number;
	/** How much finer than the large range it is cut: under 1 on a card. */
	fine?: number;
}
export interface Land {
	folds: FoldPaths[];
	/** How thick the sheet is where it is thickest, and the lowest it comes to. */
	tall: number;
	ground: number;
	top: (x: number) => number;
}
/** What stands in a sheet; null in one too thin to hold any. */
export function landOf({ s, t, x, top, foot, face, big, x0, on, fine = 1 }: Bed): Land | null {
	const at = (i: number): number => pick(s.v, i);
	const months = t.slice(0, s.last + 1);
	// at a cliff it stands to the edge as it stood the month before: what it lies on may be gone with it
	const stands = (i: number): number => (face && i === s.last ? i - 1 : i);
	const tops = months.map((_, i) => top(stands(i)));
	const feet = months.map((_, i) => foot(stands(i)));
	const tall = Math.max(0, ...tops.map((y, i) => pick(feet, i) - y));
	const cut = reliefOf(tall, big) && reliefOf(tall / fine, big);
	if (!cut) return null;
	const xs = months.map(x);
	const ground = Math.max(...feet);
	const over = edgeOver(xs, tops);
	const folds = mountain({
		cut,
		nth: s.nth,
		seed: seedOf(s.id),
		x0,
		x1: xs.at(-1) ?? 0,
		ground,
		top: over,
		foot: edgeOver(xs, feet),
		cliff: at(s.last - 1) > at(0) * 0.3,
		snow: tall > 30 * fine ? tall * 0.56 : 0,
		pines: tall > 50 * fine ? (big ? 13 : 9) * fine : 0,
		fine,
		...(on ? { on } : {})
	});
	return { folds, tall, ground, top: over };
}

/** The part of the torn cliff that is this sheet's, where it is cleared at once or together with others; null where it
 * runs out in a slope. */
export function faceIn({ sheets, t, x, y }: Pick<Lay, 'sheets' | 't' | 'x' | 'y'>, j: number): Pt[] | null {
	const last = sheets[j]?.last ?? 0;
	const ends = (q: Laid | undefined): boolean => q?.last === last && last > 0 && pick(q.v, last) === 0;
	// the ones that end in one month lie on each other, with nothing left on top of them
	let from = j;
	let to = j;
	while (ends(sheets[from - 1])) from--;
	while (ends(sheets[to + 1])) to++;
	const [low, own, high] = [sheets[from], sheets[j], sheets[to]];
	if (!low || !own || !high || !ends(own) || sheets.slice(to + 1).some((q) => q.last >= last)) return null;
	const cliff = {
		from: [x(pick(t, last - 1)), y(pick(high.over, last - 1))] as const,
		to: [x(pick(t, last)), y(pick(low.under, last))] as const,
		seed: last * 7 + 3
	};
	if (from === to && !isCliff(cliff)) return null;
	const foot = j === from ? cliff.to[1] : y(pick(own.under, last - 1));
	return faceOf(tearOf(cliff), y(pick(own.over, last - 1)), foot);
}

/** The inside of a sheet of the large range. */
export interface Inside {
	folds: FoldPaths[];
	/** Where the mist begins, from its foot up. */
	mist: number;
	/** What has been walked: up to this x, with the steps in it. */
	past: { x: number; feet: string } | null;
	/** The torn leaves of the cliff it ends in, the furthest in first. */
	leaves: string[];
	/** The shades between its folds are soft: a filter each, so only where they are large. */
	soft: boolean;
}
export interface Cut extends Outline {
	/** What is drawn, in px of the picture: the box it has to itself. */
	box: { x: number; y: number; width: number; height: number };
	/** Where the evening comes to on it. */
	right: number;
	/** The lowest it comes to. */
	bottom: number;
	/** Thick enough for the light to lie along its edge. */
	thick: boolean;
	inside: Inside | null;
}

function inside({ now, first, left }: Lay, bed: Bed): Inside | null {
	const land = landOf(bed);
	if (!land) return null;
	const { tall, folds, ground, top } = land;
	const { s, big, face } = bed;
	const nowX = bed.x(now);
	return {
		folds,
		mist: ground - tall * 0.7,
		// the steps are on the top of the paper alone, and where there is a past there is one loan
		past: now > first ? { x: nowX, feet: footprints(left, nowX, top, big) } : null,
		leaves: face ? leavesOf(face, seedOf(s.id), big && tall > 90) : [],
		soft: tall > 90
	};
}

/** A sheet as it lies in the range. */
export function cutSheet(lay: Lay, j: number): Cut | null {
	const s = lay.sheets[j];
	if (!s) return null;
	const { t, x, ground, big } = lay;
	const { last } = s;
	const top = (i: number): number => lay.y(pick(s.over, i));
	const foot = (i: number): number => lay.y(pick(s.under, i));
	const face = faceIn(lay, j);
	const right = x(pick(t, last, lay.final));
	const y = Math.floor(lay.y(Math.max(...s.over.slice(0, last + 1))) - 14);
	const bottom = lay.y(Math.min(...s.under.slice(0, last + 1)));
	return {
		...outline({ t, x, top, foot, last, face }),
		box: { x: -6, y, width: Math.ceil(right + 8) + 6, height: Math.min(ground, Math.ceil(bottom + 20)) - y },
		right,
		bottom,
		thick: Math.max(...s.v) * lay.k > 5,
		// a page may begin the land further in: its mountains still begin where they are seen to
		inside: inside(lay, { s, t, x, top, foot, face, big, x0: Math.min(lay.left, big ? 34 : 22) })
	};
}

/** A sheet as its own mountain, standing on the ground as wide as the land. */
export function cutOwn(lay: Lay, s: Laid, { x, k, end }: Own): Cut {
	const { ground, t, big, left } = lay;
	const y = (length: number): number => ground - length * k;
	const top = (i: number): number => y(pick(s.v, i));
	const foot = (): number => ground;
	const alone: Laid = { ...s, under: s.v.map(() => 0), over: s.v };
	const face = faceIn({ sheets: [alone], t, x, y }, 0);
	return {
		...outline({ t, x, top, foot, last: s.last, face, from: -BLEED }),
		box: { x: -BLEED, y: 0, width: lay.width + BLEED, height: ground },
		right: x(end),
		bottom: ground,
		thick: true,
		inside: inside(lay, { s, t, x, top, foot, face, big, x0: left, on: BLEED })
	};
}

export const ticksIn = (lay: Lay, own?: Own): string =>
	ticksOf(own ? own.x : lay.x, lay.first, own ? own.end : lay.final, lay.ground);
