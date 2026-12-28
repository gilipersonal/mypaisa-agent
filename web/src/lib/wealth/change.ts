/** A figure that rose or fell (MA-492, option 3a, picked 28 Dec 2026). The arrow is which way it went and the colour what
 * that means for the household: a debt that came down is a green ▼. Every figure is the backend's. Types only: no
 * framework, no Intl. */
import type { Bit } from './curve.ts';
import type { Fig } from './overview.ts';

/** From the per cent, never from the amount: under 10%, 10% up to 50%, 50% and over. */
export type ChangeSize = 'small' | 'medium' | 'large';

export interface Change {
	way: 'up' | 'down';
	good: boolean;
	/** By how much, its size alone: the arrow says which way. */
	fig: Fig;
	/** "12.4%"; left out, with `size`, where there is nothing to measure against or where it would give a hidden amount away. */
	pct?: string;
	size?: ChangeSize;
	/** Beside it: "less owed by Oct 2045". Anything that has not happened yet says by when. */
	words?: string;
	/** What a press on it says. */
	note: Bit[];
}
