/** Who draws the turning island (MA-501): the 3D canvas (`solid.ts`) or the drawn one (`flat.ts`). Both are handed the same
 * moment of the same dial, so one can take the other's place in the middle of a move. Types only. */
import type { Look, Size } from './camera.ts';
import type { Pose } from './types.ts';

export interface Moment {
	pose: Pose;
	look: Look;
	size: Size;
	/** How far the ground is turned, and what stands on it. */
	turns: { ground: number; still: number };
	hour: number;
	/** How long after the last frame this one comes, in ms; 0 after a rest. */
	gap: number;
}

/** A point under a finger: in px of the host, and of the window. */
export interface Point {
	x: number;
	y: number;
	clientX: number;
	clientY: number;
}

export interface Painter {
	readonly kind: 'solid' | 'flat';
	/** What it put into the host. */
	readonly node: HTMLElement;
	sized: (size: Size) => void;
	draw: (m: Moment) => void;
	/** What is under a finger, the thing itself first and then whatever it hangs in; none where nothing is. */
	under: (at: Point) => unknown[];
	/** In the other light from its next frame on. */
	night: (on: boolean) => void;
	free: () => void;
}
