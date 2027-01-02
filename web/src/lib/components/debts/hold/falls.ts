/** What the chain and the tag do as a loan ends (MA-505), for `pose.free` from 0 held to 1 free. Pure. */
import { clamp, soft } from '../../through/sums.ts';

/** How far the chain has fallen, 0 held to 1 gone: it goes a little before the island has come up. */
export const fallen = (free: number): number => clamp(free * 1.25, 0, 1);
/** How much of it lies coiled on the grass. */
export const coiled = (free: number): number => soft((free - 0.45) / 0.5);
/** How far the lender's tag has come off the key, 0 to 1. */
export const tagOff = (free: number): number => soft(free * 1.5);

/** How many links lie there: two loose turns and a tail. */
export const LINKS = 26;
const WOUND = 20;
/** Where each of them lies. */
export function coilLink(i: number): { at: [number, number, number]; turn: number } {
	const round = i * 0.56;
	const r = 0.62 - i * 0.008;
	const y = 0.06 + (i % 2) * 0.03;
	if (i >= WOUND) return { at: [0.62 + (i - WOUND) * 0.27, y, 0.34 + Math.sin(i) * 0.1], turn: 0.2 * Math.cos(i) };
	return { at: [Math.sin(round) * r, y + Math.floor(i / 11) * 0.1, Math.cos(round) * r * 0.8], turn: round };
}
