/** The one moment of the search (MA-502): a record's picture leaves its line and becomes the thing on the picture. Where it
 * is at each part of the way; its clock and its end are handed in, for the picture it goes to may still be moving. Pure. */

/** A square on the screen: its corner and its side, in px. */
export interface Square {
	x: number;
	y: number;
	w: number;
}

/** How long it is in the air. */
export const FLIGHT_MS = 760;
/** With nowhere known to land by this part of the way, it gives up. */
export const LOST = 0.5;

/** Away gently, and down on its place the same way. */
const eased = (p: number): number => (p < 0.4 ? 2.5 * p * p : 1 - (1 - p) ** 2 / 0.6);

/** Where it is at `p`, 0 to 1. It lifts a little towards the hand before it goes. */
export function flown(from: Square, to: Square, p: number): Square {
	const e = eased(p);
	const up = Math.sin(Math.PI * Math.min(1, p * 1.15));
	const w = from.w + (to.w - from.w) * e + up * Math.min(70, from.w * 0.5);
	const mid = (a: number, b: number) => a + from.w / 2 + (b + to.w / 2 - a - from.w / 2) * e;
	return { x: mid(from.x, to.x) - w / 2, y: mid(from.y, to.y) - up * 26 - w / 2, w };
}

/** Flies from one square to where `to` says the other is, asked at every frame. */
export function fly(o: {
	from: Square;
	to: () => Square | null;
	put: (at: Square) => void;
	/** It is there, or there is nowhere to be. */
	done: () => void;
	frame: (f: (now: number) => void) => void;
}): void {
	let began: number | undefined;
	let last: Square | null = null;
	const run = (now: number) => {
		began ??= now;
		const p = Math.min(1, (now - began) / FLIGHT_MS);
		last = o.to() ?? last;
		if (!last && p > LOST) {
			o.done();
			return;
		}
		o.put(flown(o.from, last ?? o.from, p));
		if (p < 1) o.frame(run);
		else o.done();
	};
	o.put(o.from);
	o.frame(run);
}
