/** The pictures of MA-503, picked by the owner on 1 Jan 2027: one for each type of record (`#lib/wealth/what.ts`), in 3D and
 * flat. What a picture may say of its record, and what a maker of one is handed. A picture never says an amount: size
 * does, outside it. Types only. */
import type { What } from '#lib/wealth/what.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import type { PaintTone, Stuff } from '#lib/world/types.ts';
import type { Bench } from './bench.ts';
import type { Paints } from './paints.ts';
import type { PicPen } from './pen.ts';

export type { What };
/** A picture's own colour: its kind's, the navy of the credit card, or the stone of a loan that is no other. */
export type PicTone = PaintTone | 'navy';
export type PicCountry = 'UK' | 'IN';

/** How a record stands. All of it is optional, and what is left out is not drawn. */
export interface Look {
	/** The same record looks the same on every visit. */
	id?: string | undefined;
	/** £ or ₹, brick or plaster. */
	country?: PicCountry | undefined;
	/** A variation within its type: a branch's front, a tower's top, 'silver'. */
	form?: string | undefined;
	/** How far through its term it is, or how much of it is built, 0 to 1. */
	full?: number | undefined;
	/** How much of it rose, or fell, 0 to 1. Left out while amounts are hidden. */
	up?: number | undefined;
	down?: number | undefined;
	/** It cannot be reached yet. */
	lock?: boolean | undefined;
	/** It pays within the month. */
	soon?: boolean | undefined;
	hidden?: boolean | undefined;
	/** Its moment of arriving, 0 to 1: a coin drops, a tag swings. 1, at rest, when left out. */
	t?: number | undefined;
	/** Without its smallest parts, for a street of twenty. */
	plain?: boolean | undefined;
	/** It stands on an island and not in a box it must fit: its size says its amount, so a frame or a flag goes over it and
	 * the thing itself is never made smaller to leave them room. */
	free?: boolean | undefined;
}

/** What a 3D maker is told besides. */
export interface SolidLook extends Look {
	s: Stuff;
	/** The same scatter for the same record. */
	die: () => number;
	/** The few-cornered one, for a crowd. */
	low?: boolean;
}
/** Builds the thing in a place: its foot in the middle at y = 0, its front to +z, about 2 units across or high. */
export type Solid = (p: Bench, c: Paints, o: SolidLook) => void;
export interface SolidPicture {
	draw: Solid;
	/** The same in under 120 triangles; `draw` where left out. */
	low?: Solid;
	/** What `t` means to it: 0 to 1 in, its own 0 to 1 out. Left out, it has no moment of its own. */
	move?: (t: number) => number;
}

/** Draws the thing flat in a box 100 wide and 100 high: x from -50 to 50, y from -100, its top, to 0, its feet. */
export type Flat = (f: PicPen, o: Look) => void;
export type FlatShapes = readonly Shape[];
