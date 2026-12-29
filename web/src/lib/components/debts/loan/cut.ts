/** The mountain cut open (MA-496), in px of the picture: at each month, from the ground up, the loan still to pay, the
 * interest still to come and, once walked, the interest paid and the loan paid off. The four always make the same, every
 * payment there is, so the beds slope down as the walk goes on and what is paid grows over them. The lengths are the
 * api's. Pure. */
import type { Bed } from '../bits/split.ts';
import type { RidgeView } from '../parts.ts';
import { opened, placeOf, type Way } from './walk.ts';

type Four = Record<Bed, number>;

export interface CutShape {
	/** The closed beds, and the lines between them. */
	beds: Record<Bed, string>;
	edges: { left: string; toCome: string; interest: string; roof: string };
	/** Fine lines that lie in the interest to come, as sand drifts. */
	drift: string;
	/** Level courses in the loan. */
	courses: string;
	roof: number;
	ground: number;
}

export interface CutTag {
	bed: Bed;
	side: 'left' | 'right';
	/** Where its tie leaves the post, and where the tag stands. */
	from: { x: number; y: number };
	x: number;
	y: number;
}

/** Tags stand this far beside the post, and this far from each other. */
const BESIDE = 18;
const APART = 32;
const COURSES = 5;

function foursOf(way: Pick<Way, 'months'>): Four[] {
	const rows = way.months.map((m) => m?.cut);
	const one = rows.find((c) => c !== undefined);
	if (!one) return [];
	const before = opened(one);
	return rows.map((c) =>
		c
			? { off: c.off, interest: c.interest, 'to-come': c.interestLeft, left: c.left }
			: { off: 0, interest: 0, 'to-come': before.toCome, left: before.left }
	);
}

const px = (n: number): string => n.toFixed(1);

/** px for all of it: the mountain's own scale, unless what is over it would leave the picture. */
function scale(way: Way, view: RidgeView, fours: readonly Four[], roof: number): number {
	const left = fours[0]?.left ?? 0;
	const own = left > 0 ? (view.ground - view.y(way.first)) / left : 0;
	return own > 0 && view.ground - own >= roof ? own : view.ground - roof;
}

export function cutOf(way: Way, view: RidgeView, roof: number): CutShape | undefined {
	const fours = foursOf(way);
	if (fours.length < 2) return undefined;
	const k = scale(way, view, fours, roof);
	const y = (length: number) => px(view.ground - length * k);
	const xs = way.t.map((m) => px(view.x(m)));
	const heights = {
		none: () => 0,
		left: (f: Four) => f.left,
		toCome: (f: Four) => f.left + f['to-come'],
		interest: (f: Four) => f.left + f['to-come'] + f.interest,
		all: () => 1
	};
	type High = (f: Four) => number;
	// the paper goes on past the picture's left edge, so that no bed starts in the open
	const points = (high: High) => fours.map((f, i) => `${i === 0 ? '-6' : (xs[i] ?? '0')} ${y(high(f))}`);
	const edge = (high: High) => `M${points(high).join(' L')}`;
	const band = (low: High, high: High) => `${edge(high)} L${points(low).toReversed().join(' L')} Z`;
	const first = fours[0]?.left ?? 0;
	return {
		beds: {
			left: band(heights.none, heights.left),
			'to-come': band(heights.left, heights.toCome),
			interest: band(heights.toCome, heights.interest),
			off: band(heights.interest, heights.all)
		},
		edges: {
			left: edge(heights.left),
			toCome: edge(heights.toCome),
			interest: edge(heights.interest),
			roof: edge(heights.all)
		},
		drift: [0.33, 0.66].map((part) => edge((f) => f.left + f['to-come'] * part)).join(' '),
		courses: Array.from(
			{ length: COURSES },
			(_, i) => `M-6 ${y((first * (i + 1)) / (COURSES + 1))} H${px(view.x(way.last))}`
		).join(' '),
		roof: view.ground - k,
		ground: view.ground
	};
}

/** The four figures beside the post, each tied to the middle of its bed: on the side with room, none over another. */
export function tagsOf(o: {
	way: Way;
	view: RidgeView;
	roof: number;
	at: number;
	/** How wide each tag is as it is drawn, and how high. */
	wide: Partial<Record<Bed, number>>;
	high: number;
	/** The right edge they may stand to. */
	room: number;
}): CutTag[] {
	const { way, view, wide, high, room } = o;
	const fours = foursOf(way);
	const four = fours[placeOf(way, o.at)];
	if (!four) return [];
	const k = scale(way, view, fours, o.roof);
	const x = view.x(o.at);
	const most = Math.max(0, ...Object.values(wide)) + BESIDE + 4;
	const side = x + most < room - 4 || x < room / 2 ? 'right' : 'left';
	let under = 1;
	const beds = (['off', 'interest', 'to-come', 'left'] as const).map((bed) => {
		const middle = under - four[bed] / 2;
		under -= four[bed];
		return { bed, y: view.ground - middle * k };
	});
	const seen = beds.filter(({ bed }) => wide[bed] !== undefined && four[bed] > 0);
	const ys = seen.map((b) => b.y);
	for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i] ?? 0, (ys[i - 1] ?? 0) + APART);
	const low = view.ground - 4 - high / 2;
	for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i] ?? 0, low - APART * (ys.length - 1 - i));
	return seen.map(({ bed, y }, i) => {
		const w = wide[bed] ?? 0;
		const to = side === 'right' ? x + BESIDE : x - BESIDE - w;
		return {
			bed,
			side,
			from: { x, y },
			x: Math.max(4, Math.min(room - 4 - w, to)),
			y: Math.max(high / 2 + 2, ys[i] ?? 0)
		};
	});
}
