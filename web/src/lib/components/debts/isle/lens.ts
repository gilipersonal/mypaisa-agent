/** How every small island is looked at (MA-496): one lens, one distance, the same for the 3D ones and the flat ones, so
 * that they stand in the same place in the same square, whichever is drawn. An island is 6 across and its turf lies at 0;
 * `HALF` is what the square shows above and below its middle, which is `EYE` over the turf. */
import { buildOf } from '#lib/pictures/homes-form.ts';
import type { Build } from '#lib/pictures/homes-form.ts';
import { pictured, plotOf } from '#lib/world/debt-plots.ts';
import type { Placed, Plot } from '#lib/world/debt-plots.ts';

export const LENS = 20;
export const HALF = 3.8;
/** How far the eye looks down, in radians. */
export const PITCH = 0.25;
export const EYE = 0.8;

const SLOPE = Math.tan((LENS / 2) * (Math.PI / 180));
export const FAR = HALF / SLOPE;

/** The side each shows when nobody turns it: its front to the light, one shoulder in the shade. */
const SIDE: Record<Plot, number> = {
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
export const sideOf = (look: Placed): number => SIDE[plotOf(look)];

/** How high each thing stands over the turf, as modelled; a test holds them equal to `world/debts.ts`. They are said
 * here so that a plate knows its place before anything in 3D is there. */
const TALL: Record<Exclude<Plot, 'house' | 'flats' | 'tower'>, number> = {
	frame: 4.3,
	car: 3.22,
	van: 3.58,
	door: 3.95,
	letter: 3.95,
	phone: 3.8,
	parcel: 3.55,
	raft: 3
};
/** A home is as high as what was bought, on a mortgage's island and on a home loan's. Where it lies low, the tree beside it
 * is the highest. */
const HOME: Record<Build, readonly [number, number]> = {
	houseUK: [3.14, 3.28],
	houseIN: [2.82, 2.95],
	flatUK: [4.2, 4.3],
	flatIN: [4.2, 4.3],
	villa: [2.4, 2.4],
	plot: [2.4, 2.4],
	building: [4.3, 4.3]
};
function tallOf(look: Placed): number {
	const plot = plotOf(look);
	if (plot === 'house') return HOME[buildOf('mortgage', pictured(look))][0];
	if (plot === 'flats' || plot === 'tower') return HOME[buildOf('home_loan', pictured(look))][1];
	return TALL[plot];
}

/** Where a point over the middle of the island is seen, as a part of the square from its top. */
export function shareOf(height: number): number {
	const over = height - EYE;
	const seen = (over * Math.cos(PITCH)) / ((FAR - over * Math.sin(PITCH)) * SLOPE);
	return (1 - seen) / 2;
}

/** Where the ring under the rock is, which its chain hangs from. */
const RING = -2.51;
const RAFT_RING = -0.35;
export const hookOf = (look: Placed): { x: number; y: number } => ({
	x: 0.5,
	y: shareOf(plotOf(look) === 'raft' ? RAFT_RING : RING)
});
/** Its top, as a part of the square from its middle. */
export const topOf = (look: Placed): number => 0.5 - shareOf(tallOf(look));
