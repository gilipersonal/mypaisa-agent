/** The range on the horizon of a debt's page (MA-505, d2): a mountain of folded paper, as high at each place as what is left
 * there, over the ruler's own months. What has happened stands solid under a firm edge, what the terms fix is thinner paper
 * with its edge in dashes, and the dots are the first plan. Where the way down is not on record there is no mountain, only
 * low cloud along the shore. Every height is the api's. Pure. */
import { clamp } from '../../through/sums.ts';

export interface Fall {
	from: number;
	now: number;
	to: number;
	/** What is left at a place, 0 to 1. */
	left: (place: number) => number;
	/** The places it turns at, where it does not fall evenly between two. */
	steps?: readonly number[];
	/** The first plan: places and what would have been left. */
	plan?: readonly (readonly [place: number, left: number])[];
}

export interface RangeBox {
	width: number;
	/** How high a whole loan stands, in px. */
	tall: number;
	/** The shore's height in the page. */
	shore: number;
	/** From a place to px: the ruler's own measure. */
	x: (place: number) => number;
}

/** One stretch of it: its outline, which clips the folds, and its three papers. */
export interface Folds {
	box: string;
	lit: string;
	mid: string;
	shade: string;
}
export interface RangeLay {
	/** What has happened, and what is to come. */
	done: Folds | null;
	next: Folds | null;
	edge: string;
	ahead: string;
	plan: string;
	/** Its near end, a cliff seen a little from the side. */
	cliff: { face: string; shade: string } | null;
	/** Two sheets of low cloud, in place of a range. */
	cloud: readonly string[];
}

type Point = readonly [x: number, y: number];

const MOST = 300;
/** Under this height the first plan is a smudge. */
const PLAN_FROM = 90;

function dice(seed: number): () => number {
	let die = seed;
	return () => {
		die = (die * 16807) % 2147483647;
		return die / 2147483647;
	};
}
const path = (points: readonly Point[]): string =>
	points.length ? `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}` : '';
const shut = (points: readonly Point[]): string => `${path(points)}Z`;

export const heightAt = (fall: Fall, { tall, shore }: Pick<RangeBox, 'tall' | 'shore'>, place: number): number =>
	shore - tall * clamp(fall.left(place), 0, 1);

/** The most that is left, or was first planned to be, from `px` along the page to its end: how high it still stands there. */
export function mostFrom(fall: Fall, x: RangeBox['x'], px: number): number {
	const places = [
		...Array.from({ length: 61 }, (_, i) => fall.from + ((fall.to - fall.from) * i) / 60),
		...(fall.steps ?? [])
	];
	const left = places.filter((place) => x(place) >= px).map((place) => fall.left(place));
	const plan = fall.plan ?? [];
	// the dots' own line goes on from the point before
	const planned = plan.filter(([place], i) => x(plan[i + 1]?.[0] ?? place) >= px).map(([, share]) => share);
	return clamp(Math.max(0, ...left, ...planned), 0, 1);
}

function edgeOf(fall: Fall, box: RangeBox, a: number, b: number): Point[] {
	const many = clamp(Math.round(b - a), 2, MOST);
	const places = fall.steps
		? fall.steps.filter((place) => place >= a && place <= b)
		: Array.from({ length: many + 1 }, (_, i) => a + ((b - a) * i) / many);
	return places.map((place) => [box.x(place), heightAt(fall, box, place)]);
}

/** From each crest a lit face under the edge, then one in light and one in shade down to the shore. The edge is never moved. */
function foldsOf(fall: Fall, box: RangeBox, a: number, b: number): Folds | null {
	const [x0, x1] = [box.x(a), box.x(b)];
	const { shore } = box;
	if (x1 - x0 < 3) return null;
	const roll = dice(11);
	const step = clamp(box.tall * 0.3, 13, 34);
	const crests: Point[] = [];
	for (let x = x0; x < x1; x += step * (0.62 + roll() * 0.76))
		crests.push([x, heightAt(fall, box, a + ((b - a) * (x - x0)) / (x1 - x0))]);
	crests.push([x1, heightAt(fall, box, b)]);
	const feet = crests.map(([x], i) => (i > 0 && i < crests.length - 1 ? x + (roll() - 0.5) * step * 0.9 : x));
	const out = { lit: '', mid: '', shade: '' };
	crests.slice(0, -1).forEach((p, i) => {
		const q = crests[i + 1] ?? p;
		const high = shore - (p[1] + q[1]) / 2;
		if (high < 4) return;
		const middle: Point = [
			p[0] + (q[0] - p[0]) * (0.3 + roll() * 0.4),
			(p[1] + q[1]) / 2 + high * (0.2 + roll() * 0.3)
		];
		const u: Point = [feet[i] ?? p[0], shore];
		const v: Point = [feet[i + 1] ?? q[0], shore];
		out.lit += shut([p, q, middle]);
		out[i % 2 ? 'mid' : 'shade'] += shut([p, middle, u]);
		out.mid += shut([u, middle, v]);
		if (i % 3 === 0) out.shade += shut([q, middle, v]);
	});
	return { box: shut([...edgeOf(fall, box, a, b), [x1, shore], [x0, shore]]), ...out };
}

function cliffOf(fall: Fall, box: RangeBox): RangeLay['cliff'] {
	const [x, y] = [box.x(fall.from), heightAt(fall, box, fall.from)];
	const high = box.shore - y;
	if (high < 4) return null;
	const out = Math.min(24, high * 0.34);
	const [a, b]: [Point, Point] = [
		[x - out * 0.3, y + high * 0.16],
		[x - out * 0.5, y + high * 0.5]
	];
	return {
		face: shut([[x + 1, y], a, b, [x - out, box.shore], [x + 1, box.shore]]),
		shade: shut([a, [x + 1, y + high * 0.42], [x - out * 0.3, box.shore], [x - out, box.shore], b])
	};
}

function cloudOf({ width, tall, shore }: RangeBox): string[] {
	const roll = dice(29);
	return [0, 1].map((sheet) => {
		let x = -20 - sheet * 14;
		const size = tall * (sheet ? 0.3 : 0.44);
		let out = `M${String(x)} ${(shore + 4).toFixed(1)}V${(shore - tall * (sheet ? 0.02 : 0.3)).toFixed(1)}`;
		while (x < width + 30) {
			const r = size * (0.6 + roll() * 0.8);
			out += `a${r.toFixed(1)} ${(r * 0.86).toFixed(1)} 0 0 1 ${(r * 1.7).toFixed(1)} 0`;
			x += r * 1.7;
		}
		return `${out}V${(shore + 4).toFixed(1)}Z`;
	});
}

const NONE: RangeLay = { done: null, next: null, edge: '', ahead: '', plan: '', cliff: null, cloud: [] };

export function layRange(fall: Fall | null, box: RangeBox): RangeLay {
	if (box.width <= 0) return NONE;
	if (!fall) return { ...NONE, cloud: cloudOf(box) };
	const { from, now, to } = fall;
	return {
		done: foldsOf(fall, box, from, now),
		next: foldsOf(fall, box, now, to),
		edge: now > from ? path(edgeOf(fall, box, from, now)) : '',
		ahead: to > now ? path(edgeOf(fall, box, now, to)) : '',
		plan:
			fall.plan && box.tall > PLAN_FROM
				? path(fall.plan.map(([place, left]) => [box.x(place), box.shore - box.tall * left]))
				: '',
		cliff: cliffOf(fall, box),
		cloud: []
	};
}
