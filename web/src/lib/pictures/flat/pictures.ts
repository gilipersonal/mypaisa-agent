/** The flat pictures by their record's type (MA-503): worked out as a list of shapes, with no page and no three.js. */
import type { What } from '#lib/wealth/what.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { PicPen } from '../pen.ts';
import { isWhat, toneFor } from '../tone.ts';
import type { Flat, Look, PicTone } from '../types.ts';
import { CASH } from './cash.ts';
import { DEBTS } from './debts.ts';
import { DEPOSITS } from './deposits.ts';
import { HOMES } from './homes.ts';
import { INVESTMENTS } from './investments.ts';
import { PENSIONS } from './pensions.ts';

export const FLATS: Record<What, Flat> = { ...HOMES, ...CASH, ...DEPOSITS, ...INVESTMENTS, ...PENSIONS, ...DEBTS };

/** Under this many px a picture is drawn with its fewer, bolder shapes. */
export const SMALL = 64;
/** What a picture is seen through: 100 wide and 100 high with its feet on the lower edge, and room for a thick line. */
export const VIEW = '-52 -102 104 104';

export interface FlatLook extends Look {
	night: boolean;
	small: boolean;
	tone?: PicTone | undefined;
}
/** A word with no picture is an empty one: the place it is drawn in keeps its room, and nothing breaks. */
export function flatOf(what: What, { night, small, tone = toneFor(what), ...look }: FlatLook): Shape[] {
	const pen = new PicPen({ tone, night, small });
	if (isWhat(what)) FLATS[what](pen, look);
	return pen.shapes;
}
