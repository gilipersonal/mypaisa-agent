/** What the pictures of the debts are cut from (MA-503), in 3D and flat alike, so the two never part: the signs of money,
 * two cars, a signed page, a bag with its price in three tags, a bank card and a sack. All are in the size they were first
 * drawn at, about 4.5 across; each picture brings its own down to 2. */
import { clamp } from '#lib/world/flat/motion.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import { arc } from './bench.ts';
import type { Corner2 } from './bench.ts';
import type { Look } from './types.ts';

export type Line = readonly Corner2[];

/** An outline as it reads on paper: "x y, x y, ...". */
export const outline = (said: string): Corner2[] =>
	said.split(',').map((corner): Corner2 => {
		const [x = NaN, y = NaN] = corner.trim().split(' ').map(Number);
		return [x, y];
	});
export const moved = (line: Line, dx: number, dy: number): Corner2[] => line.map(([x, y]): Corner2 => [x + dx, y + dy]);

/** How much of it is repaid, 0 to 1; null where nobody says, or amounts are hidden. */
export const repaid = ({ full, hidden }: Look): number | null =>
	hidden || full === undefined ? null : clamp(full, 0, 1);

/* ---------- the signs: lines in a box 1 high, its middle at x = 0 ---------- */

const POUND: readonly Line[] = [
	[...arc(0.05, 0.69, 0.24, 0.3, PI, 6), ...outline('-0.14 0.44, -0.17 0.24, -0.32 0.09')],
	outline('-0.36 0.08, 0.36 0.08'),
	outline('-0.34 0.46, 0.18 0.46')
];
const RUPEE: readonly Line[] = [
	outline('-0.34 0.92, 0.36 0.92'),
	outline('-0.34 0.7, 0.36 0.7'),
	[...outline('-0.34 0.92, -0.1 0.92'), ...arc(-0.06, 0.7, 0.22, 1.35, -1.35, 5), ...outline('-0.1 0.48, -0.34 0.48')],
	outline('-0.2 0.48, 0.24 0.05')
];
export const PER_CENT: readonly Line[] = [
	outline('-0.28 0.04, 0.28 0.96'),
	arc(-0.27, 0.76, 0.15, 0, TAU, 8),
	arc(0.27, 0.24, 0.15, 0, TAU, 8)
];
export const moneyOf = ({ country }: Look): readonly Line[] => (country === 'IN' ? RUPEE : POUND);
/** How thick a sign is written, against its height: the rupee has two bars close together, so its line is finer. */
export const nibOf = (sign: readonly Line[], wide: number): number => wide * (sign === RUPEE ? 0.78 : 1);

/* ---------- the cars, seen from the side, their noses to the right ---------- */

/** The line of a body from its tail to its nose, over both wheels. */
const overWheels = (axles: readonly [number, number], tail: string, nose: string): Corner2[] => [
	...outline(tail),
	...axles.flatMap((x) => arc(x, 0.46, 0.6, PI, 0, 7)),
	...outline(nose)
];
export interface Car {
	axles: readonly [number, number];
	wide: number;
	/** Over `from` its sides lean in, by this much for each unit of height. */
	lean: { much: number; from: number };
	body: Line;
	cabin: Line;
	panes: readonly Line[];
}
/** Small and round: a roof that is one long curve, a short nose, big eyes. */
export const HATCH: Car = {
	axles: [-1.36, 1.42],
	wide: 2.02,
	lean: { much: 0.22, from: 1.2 },
	body: overWheels(
		[-1.36, 1.42],
		'-2.12 0.42',
		'2.22 0.42, 2.34 0.62, 2.32 0.98, 2.14 1.2, 1.78 1.33, 1.02 1.44, -2.02 1.44, -2.24 1.2, -2.3 0.74'
	),
	cabin: outline('-2.06 1.36, -1.96 1.72, -1.68 2.08, -1.18 2.32, -0.5 2.4, 0.02 2.33, 0.44 2.14, 1.2 1.36'),
	panes: [
		outline('-1.8 1.48, -1.74 1.7, -1.5 1.98, -1.1 2.17, -0.62 2.22, -0.62 1.48'),
		outline('-0.46 1.48, -0.46 2.22, -0.06 2.17, 0.3 1.99, 0.8 1.48')
	]
};
/** The second one: tall, square, two colours, packed for somewhere. */
export const WAGON: Car = {
	axles: [-1.42, 1.5],
	wide: 2.06,
	lean: { much: 0.1, from: 1.3 },
	body: overWheels([-1.42, 1.5], '-2.34 0.44', '2.36 0.44, 2.44 0.66, 2.42 1.2, 2.3 1.38, -2.38 1.42, -2.42 0.7'),
	cabin: outline('-2.36 1.38, -2.3 2.42, -2.16 2.54, 0.72 2.54, 0.96 2.44, 1.5 1.52, 2.24 1.42, 2.34 1.34'),
	panes: [
		outline('-2.12 1.6, -2.1 2.3, -1.28 2.3, -1.28 1.6'),
		outline('-1.12 1.6, -1.12 2.3, -0.24 2.3, -0.24 1.6'),
		outline('-0.08 1.6, -0.08 2.3, 0.78 2.3, 1.16 1.6')
	]
};
/** The van's three panes as one, where it is small or one of a crowd. */
export const WAGON_GLASS = outline('-2.1 1.6, -2.1 2.3, 0.78 2.3, 1.16 1.6');
/** The second car of a household is another car. */
export const isVan = ({ form }: Look): boolean => form === 'van';

/* ---------- a loan agreement ---------- */

export const PAGE = outline('-1.45 0, 1.45 0, 1.45 3.02, 0.82 3.7, -1.45 3.7');
/** Its corner, turned down. */
export const EAR = outline('0.82 3.02, 1.45 3.02, 0.82 3.7');
export const SIGNED = outline(
	'-1.12 0.52, -0.86 1.02, -0.72 0.56, -0.5 0.86, -0.34 0.56, -0.12 0.76, 0.04 0.58, 0.3 0.72, 0.72 0.6'
);
/** Where the pen leans on it once it has signed. */
export const PEN_AT = 1.02;
const LINES = [2.3, 2.3, 1.6];
const MARGIN = -1.15;
/** Its three lines are read as the loan is repaid: each piece from its left end, read or still to read. */
export function linesOf(o: Look): { x: number; y: number; long: number; read: boolean }[] {
	let left = (repaid(o) ?? 0) * LINES.reduce((all, long) => all + long, 0);
	return LINES.flatMap((long, i) => {
		const y = 1.9 - i * 0.3;
		const read = clamp(left, 0, long);
		left -= read;
		return [
			{ x: MARGIN + read, y, long: long - read, read: false },
			{ x: MARGIN, y, long: read, read: true }
		].filter((piece) => piece.long > 0);
	});
}

/* ---------- a shopping bag, its price in three tags ---------- */

export const BAG = { w: 2.7, h: 2.85, d: 1.5 };
/** The string over its front, from side to side; a tag hangs at each corner between its ends. */
export const STRING = outline('-1.24 2.56, -0.84 2.3, 0 2.12, 0.84 2.3, 1.24 2.56');
export const TAG = outline('-0.35 -1.42, 0.35 -1.42, 0.35 -0.2, 0.17 0.08, -0.17 0.08, -0.35 -0.2');
/** Each tag: where it hangs, how it leans, and how much of its third is paid; null where nobody says. */
export function tagsOf(o: Look): { at: Corner2; lean: number; paid: number | null }[] {
	const all = repaid(o);
	const leans = [0.1, -0.02, -0.1];
	return STRING.slice(1, -1).map((at, i) => ({
		at,
		lean: leans[i] ?? 0,
		paid: all === null ? null : clamp(all * 3 - i, 0, 1)
	}));
}

/* ---------- a bank card: no name on it, and no number ---------- */

export const CARD = { w: 4.3, h: 2.71 };
/** Its hills and its sea reach to its very edge. */
const SHORE = CARD.w / 2 - 0.02;
export const HILLS: Line = [
	[-SHORE, 1.16],
	...outline('-1.5 1.42, -0.7 1.3, 0.2 0.98, 1.1 1.12'),
	[SHORE, 1.5],
	[SHORE, 0.4],
	[-SHORE, 0.4]
];
export const SEA: Line = [
	...arc(0.22 - SHORE, 0.24, 0.22, PI, PI * 1.5, 4),
	...arc(SHORE - 0.22, 0.24, 0.22, -PI / 2, 0, 4),
	[SHORE, 0.86],
	...outline('1.3 0.62, 0.4 0.5, -0.5 0.74, -1.3 0.86'),
	[-SHORE, 0.68]
];
/** What it stands in. */
export const CARD_FOOT = outline('-1.05 0, 1.05 0, 0.9 0.3, -0.9 0.3');

/* ---------- a sack of money, and the tag with its rate ---------- */

/** Half of its outline, from its foot to its neck, and from there to its mouth: [how wide, how high]. */
export const BELLY = outline('0.001 0, 0.98 0, 1.3 0.34, 1.36 0.86, 1.12 1.46, 0.66 1.94, 0.34 2.16');
export const RUFF = outline('0.34 2.14, 0.5 2.4, 0.84 2.72, 0.6 2.74, 0.001 2.5');
export const RATE = outline('-0.45 -1.24, 0.45 -1.24, 0.45 -0.2, 0.2 0.1, -0.2 0.1, -0.45 -0.2');
