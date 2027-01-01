/** Where the things round a record stand on its floor (MA-501), for the 3D island and the drawn one: x and z. */
type Spot = readonly [x: number, z: number];

/** Brass posts behind money for a term, never before it. */
export const ROPES: readonly (readonly Spot[])[] = [
	[
		[-3.08, -0.4],
		[-2.85, -1.35],
		[-2.2, -2.2],
		[-1.3, -2.8],
		[-0.2, -3.05]
	],
	[
		[3.1, -0.55],
		[2.75, -1.5],
		[2.05, -2.35],
		[1.1, -2.9]
	]
];
/** Clipped trees round an investment: the first two are the smaller. */
export const TUBS: readonly Spot[] = [
	[-3, 1.35],
	[3.05, 1.15],
	[-2.7, -1.75],
	[2.6, -2],
	[0.2, -3.1]
];
