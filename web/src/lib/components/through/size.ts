/** The sizes every turning island has (MA-501, MA-505), in the world's units, and what its coming free does to it. */
import { clamp, soft } from './sums.ts';

/** The island. */
export const R = 5;
/** Where the ground that turns begins; the plot inside it stands still. */
export const HUB = 3.72;
/** The middle of the rim, where the marks stand and a date comes to the front. */
export const RING = 4.2;
/** From how high it is looked at, at rest. */
export const UP = 0.28;
/** How much higher a freed island rides. */
export const LIFT = 0.34;

/** How far a freed island has come up, for `pose.free`. */
export const liftOf = (free: number): number => LIFT * soft(free);
/** The one turn it makes on the way, in radians: none at either end. */
export const spinOf = (free: number): number => (free <= 0 || free >= 1 ? 0 : Math.PI * 2 * soft(clamp(free, 0, 1)));
