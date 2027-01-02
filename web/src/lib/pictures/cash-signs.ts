/** £ and ₹ as lines one unit high about 0, 0, up being more: on a branch's coin, a note and a deposit's coin, the same for
 * the solids and for the pen (MA-503). */
import type { Corner2 } from './bench.ts';
import type { PicCountry } from './types.ts';

type Line = readonly Corner2[];

const POUND: readonly Line[] = [
	[
		[0.27, 0.22],
		[0.22, 0.38],
		[0.06, 0.45],
		[-0.09, 0.38],
		[-0.14, 0.2],
		[-0.1, -0.06],
		[-0.14, -0.28],
		[-0.26, -0.4]
	],
	[
		[-0.31, -0.42],
		[0.31, -0.42]
	],
	[
		[-0.3, 0],
		[0.16, 0]
	]
];
const RUPEE: readonly Line[] = [
	[
		[-0.28, 0.43],
		[0.3, 0.43]
	],
	[
		[-0.28, 0.18],
		[0.3, 0.18]
	],
	[
		[-0.28, 0.43],
		[-0.04, 0.43],
		[0.11, 0.34],
		[0.15, 0.18],
		[0.08, 0.01],
		[-0.08, -0.06],
		[-0.3, -0.06]
	],
	[
		[-0.22, -0.02],
		[0.2, -0.48]
	]
];
export const signOf = (country: PicCountry | undefined): readonly Line[] => (country === 'IN' ? RUPEE : POUND);
