/** How every small island is looked at (MA-496): one lens, one distance, the same for the 3D ones and the flat ones, so
 * that they stand in the same place in the same square, whichever is drawn. An island is 6 across and its turf lies at 0;
 * `HALF` is what the square shows above and below its middle, which is `EYE` over the turf. */
import type { DebtWhat } from '../parts.ts';

export const LENS = 20;
export const HALF = 3.8;
/** How far the eye looks down, in radians. */
export const PITCH = 0.25;
export const EYE = 0.8;

const SLOPE = Math.tan((LENS / 2) * (Math.PI / 180));
export const FAR = HALF / SLOPE;

/** The side each shows when nobody turns it: its front to the light, one shoulder in the shade. */
export const SIDE: Record<DebtWhat, number> = {
	house: 0.42,
	flats: 0.46,
	frame: 0.36,
	tower: 0.5,
	car: -0.36,
	van: -0.36,
	door: -0.14,
	letter: 0.34,
	phone: 0.4,
	parcel: 0.42,
	raft: 0.26
};

/** How high each thing stands over the turf, as modelled; a test holds them equal to `world/debts.ts`. They are said
 * here so that a plate knows its place before anything in 3D is there. */
export const TALL: Record<DebtWhat, number> = {
	house: 3.93,
	flats: 4.36,
	frame: 4.27,
	tower: 4.35,
	car: 3.22,
	van: 3.66,
	door: 4.15,
	letter: 3.92,
	phone: 4.31,
	parcel: 3.73,
	raft: 3
};

/** Where a point over the middle of the island is seen, as a part of the square from its top. */
export function shareOf(height: number): number {
	const over = height - EYE;
	const seen = (over * Math.cos(PITCH)) / ((FAR - over * Math.sin(PITCH)) * SLOPE);
	return (1 - seen) / 2;
}

/** Where the ring under the rock is, which its chain hangs from. */
const RING = -2.51;
const RAFT_RING = -0.35;
export const hookOf = (what: DebtWhat): { x: number; y: number } => ({
	x: 0.5,
	y: shareOf(what === 'raft' ? RAFT_RING : RING)
});
/** Its top, as a part of the square from its middle. */
export const topOf = (what: DebtWhat): number => 0.5 - shareOf(TALL[what]);
