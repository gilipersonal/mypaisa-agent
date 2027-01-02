/** The letters of the drawn island (MA-505): the drawn world's pen knows no text, so what is carved in a rock or printed on
 * a card is written in capitals of one line each. 6 high, their feet at y = 6. Pure. */
import type { Shape } from '#lib/world/flat/pen.ts';

const HIGH = 6;
const APART = 1.35;

/** Each letter's width, and its line. */
const LETTERS = new Map<string, readonly [wide: number, line: string]>([
	['A', [4, 'M0 6L2 0L4 6M.8 3.9H3.2']],
	['B', [3.6, 'M0 0V6H2A1.6 1.6 0 0 0 2 2.8H0M0 0H1.8A1.4 1.4 0 0 1 1.8 2.8']],
	['C', [4, 'M4 1.2A2.3 3 0 1 0 4 4.8']],
	['D', [3.9, 'M0 0V6H1.5A2.4 3 0 0 0 1.5 0Z']],
	['E', [3.2, 'M3.2 0H0V6H3.2M0 2.9H2.7']],
	['F', [3.1, 'M3.1 0H0V6M0 2.9H2.6']],
	['G', [4.1, 'M4 1.2A2.3 3 0 1 0 4.1 4.6V3.3H2.6']],
	['H', [3.9, 'M0 0V6M3.9 0V6M0 2.9H3.9']],
	['I', [0.2, 'M.1 0V6']],
	['J', [2.7, 'M2.7 0V4.4A1.35 1.6 0 0 1 0 4.5']],
	['K', [3.7, 'M0 0V6M3.6 0L0 3.7M1.3 2.5L3.7 6']],
	['L', [3, 'M0 0V6H3']],
	['M', [4.6, 'M0 6V0L2.3 3.8L4.6 0V6']],
	['N', [3.9, 'M0 6V0L3.9 6V0']],
	['O', [4.5, 'M2.25 0A2.25 3 0 1 0 2.26 0Z']],
	['P', [3.5, 'M0 6V0H1.9A1.6 1.6 0 0 1 1.9 3.3H0']],
	['Q', [4.5, 'M2.25 0A2.25 3 0 1 0 2.26 0ZM2.9 4.4L4.5 6.3']],
	['R', [3.7, 'M0 6V0H1.9A1.6 1.6 0 0 1 1.9 3.2H0M1.9 3.2L3.7 6']],
	['S', [3.6, 'M3.4 1A1.7 1.5 0 0 0 1.8 0C-.5 0 -.5 2.6 1.8 2.9C4.3 3.2 4.1 6 1.8 6A1.9 1.6 0 0 1 0 4.8']],
	['T', [3.9, 'M0 0H3.9M1.95 0V6']],
	['U', [3.9, 'M0 0V4A1.95 2 0 0 0 3.9 4V0']],
	['V', [4, 'M0 0L2 6L4 0']],
	['W', [5.6, 'M0 0L1.4 6L2.8 1L4.2 6L5.6 0']],
	['X', [3.9, 'M0 0L3.9 6M3.9 0L0 6']],
	['Y', [3.9, 'M0 0L1.95 3.1L3.9 0M1.95 3.1V6']],
	['Z', [3.7, 'M0 0H3.7L0 6H3.7']],
	['0', [3.7, 'M1.85 0A1.85 3 0 1 0 1.86 0Z']],
	['1', [1.9, 'M0 1.4L1.5 0V6']],
	['2', [3.5, 'M.1 1.6A1.7 1.6 0 1 1 3 2.8L0 6H3.5']],
	['3', [3.5, 'M.2 .9A1.6 1.5 0 1 1 1.6 2.8A1.7 1.6 0 1 1 0 5']],
	['4', [3.8, 'M2.9 6V0L0 4.4H3.8']],
	['5', [3.5, 'M3.2 0H.5L.2 2.7A1.8 1.8 0 1 1 0 5']],
	['6', [3.6, 'M2.9 0C.9 .9 0 2.4 0 4.2A1.8 1.8 0 1 0 .3 3.2']],
	['7', [3.4, 'M0 0H3.4L1.1 6']],
	['8', [3.6, 'M1.8 0A1.5 1.4 0 1 0 1.81 0ZM1.8 2.8A1.8 1.6 0 1 0 1.81 2.8Z']],
	['9', [3.6, 'M.7 6C2.7 5.1 3.6 3.6 3.6 1.8A1.8 1.8 0 1 0 3.3 2.8']],
	['£', [3.7, 'M3.6 1.3A1.5 1.5 0 0 0 .9 1.5V4.2Q.9 5.4 0 6H3.7M0 3.1H2.6']],
	['₹', [3.4, 'M0 0H3.4M0 1.7H3.4M0 0H1A1.7 1.7 0 0 1 1 3.4H0L2.8 6']],
	[
		'$',
		[3.6, 'M3.4 1.3A1.7 1.3 0 0 0 1.8 .5C-.5 .5 -.5 2.7 1.8 3C4.3 3.3 4.1 5.5 1.8 5.5A1.9 1.4 0 0 1 0 4.5M1.8 -.5V6.5']
	],
	['€', [4, 'M4 1A2.2 3 0 1 0 4 5M0 2.4H2.9M0 3.7H2.6']],
	['.', [0.2, 'M.1 5.95V6']],
	[',', [0.5, 'M.45 5.8L.1 6.9']],
	['·', [0.2, 'M.1 2.95V3']],
	['•', [1.2, 'M.6 2.6A.45 .45 0 1 0 .61 2.6Z']],
	['’', [0.5, 'M.4 0L.1 1']],
	["'", [0.2, 'M.1 0V1']],
	['-', [1.8, 'M0 3.2H1.8']],
	['+', [2.6, 'M0 3.2H2.6M1.3 1.9V4.5']],
	['/', [2.4, 'M0 6.4L2.4 -.4']],
	['&', [4, 'M4 6L.9 1.9A1.1 1.1 0 1 1 2.8 1.6C2.6 2.8 0 2.8 0 4.5C0 6.7 3.2 6.3 3.8 3.4']],
	['(', [1.2, 'M1.2 -.4Q-1.1 3 1.2 6.4']],
	[')', [1.2, 'M0 -.4Q2.3 3 0 6.4']]
]);
const SPACE = 2;

/** True where every letter of it can be drawn; what cannot be leaves a space. */
export const drawable = (text: string): boolean =>
	Array.from(text.toUpperCase()).every((letter) => letter === ' ' || LETTERS.has(letter));

/** `text` in capitals with its feet on `y`, `size` high; narrower where it would go over `max`. */
export function written(
	text: string,
	o: {
		x: number;
		y: number;
		size: number;
		colour: string;
		/** How thick its line is, as a part of its height. */
		thick?: number;
		to?: 'left' | 'center';
		max?: number;
	}
): Shape {
	const kids: Shape[] = [];
	let x = 0;
	for (const letter of text.toUpperCase()) {
		const [wide, d] = LETTERS.get(letter) ?? [SPACE, ''];
		if (d) kids.push({ tag: 'path', at: { d, transform: `translate(${x.toFixed(2)} 0)` }, kids: [] });
		x += wide + APART;
	}
	const wide = Math.max(0.01, x - APART);
	const k = o.size / HIGH;
	const narrow = Math.min(k, (o.max ?? Infinity) / wide);
	const left = o.to === 'center' ? o.x - (wide * narrow) / 2 : o.x;
	const near = (n: number): string => n.toFixed(3);
	return {
		tag: 'g',
		at: {
			transform: `translate(${near(left)} ${near(o.y - o.size)}) scale(${near(narrow)} ${near(k)})`,
			fill: 'none',
			stroke: o.colour,
			'stroke-width': (o.thick ?? 0.15) * HIGH,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round'
		},
		kids
	};
}
