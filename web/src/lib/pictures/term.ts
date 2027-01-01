/** How far through its term a deposit is, and how far into its moment of arriving: what its solid picture and its flat one
 * both read (MA-503). */
import type { Look } from './types.ts';

const part = (x: number): number => Math.max(0, Math.min(1, x));

/** 0 to 1; null where its term is not on record, and its ring stays empty. */
export const termOf = (o: Look): number | null => (o.full === undefined ? null : part(o.full));
/** 0 to 1; 1, at rest, when nobody says. */
export const momentOf = (o: Look): number => part(o.t ?? 1);
/** The same moment as it is seen: quick at first, then slowing to rest. */
export const settled = (t: number): number => 1 - Math.pow(1 - part(t), 3);
