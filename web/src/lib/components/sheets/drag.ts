/** The sheets' maths (MA-497, 3a; tuned by hand in kit/sheet.js): how high a sheet stands, how it gives at its ends, and
 * where it comes to rest when it is let go. Pure: no element, no clock. A sheet's box is as tall as its tallest height, and
 * `y` is how far below that it stands, in px: 0 is as high as it goes. */

export type Height = 'low' | 'half' | 'full';

/** From this width of page (`#main`), a sheet is a card or a window; under it, it comes from the bottom of the screen. */
export const CARD_FROM = 760;

/** What a sheet at its fullest leaves of the page above it. */
export const TOP_GAP = 36;
/** How much of the screen half is. */
export const HALF = 0.5;
/** The most of the screen a sheet over the page takes before it has to be pulled up. */
const GOOD_HALF = 0.62;

export function clamp(least: number, x: number, most: number): number {
	return Math.max(least, Math.min(most, x));
}

/** How far a thing pulled `past` its end goes: ever less, and never as far as `room`. 0.55 is the system's own stiffness. */
export function rubber(past: number, room: number): number {
	return past <= 0 ? 0 : (past * 0.55 * room) / (room + 0.55 * past);
}

/** A speed under the finger carries this many ms on after it is let go. */
const CARRY_MS = 190;

/** Where a thing let go at `y` was heading. */
export function thrown(y: number, speed: number): number {
	return y + speed * CARRY_MS;
}

/** The stop nearest to where a thing let go at `y` with `speed` (px a ms, down is more) was heading. */
export function nearest(stops: readonly number[], y: number, speed: number): number {
	const at = thrown(y, speed);
	let best = 0;
	stops.forEach((stop, i) => {
		if (Math.abs(stop - at) < Math.abs((stops[best] ?? 0) - at)) best = i;
	});
	return best;
}

export interface StandSize {
	/** The box's height: what its tallest height shows. */
	tall: number;
	/** `y` at each of its heights, in their order. */
	stops: number[];
	/** What the lowest height shows: the first line and the tab bar under it. */
	low: number;
}

/** The heights of the sheet that stands, from the room it has, what its first line needs and what the tab bar takes.
 * The box is as tall as its tallest height, whichever that is, so the end of its content is never under the screen. */
export function standSize(o: {
	/** The screen it stands in. */
	room: number;
	/** What it leaves above it at its fullest. */
	gap: number;
	/** The tab bar's height; 0 where there is none. */
	foot: number;
	/** The foot of its first line, from the top of the box. */
	head: number;
	heights: readonly Height[];
	/** How much of the screen half is. */
	half?: number;
}): StandSize {
	const most = Math.max(0, o.room - o.gap);
	const low = Math.min(most * 0.5, o.head - 4 + o.foot);
	const half = Math.min(most, clamp(low + 90, Math.round(o.room * (o.half ?? HALF)), most - 90));
	const shows = o.heights.map((h) => (h === 'full' ? most : h === 'half' ? half : low));
	const tall = Math.max(...shows, 0);
	return { tall, stops: shows.map((s) => tall - s), low };
}

/** The heights of the sheet over the page: as high as what it holds; if that is most of the screen, it first stands at a
 * good half of it and goes up from there. */
export function overSize(o: { room: number; gap: number; needs: number }): { tall: number; stops: number[] } {
	const tall = Math.min(Math.max(0, o.room - o.gap), o.needs);
	const first = Math.round(o.room * GOOD_HALF);
	return { tall, stops: tall <= first + 40 ? [0] : [tall - first, 0] };
}

/** One place of the finger: its time in ms, and where it was. */
export interface Mark {
	t: number;
	x: number;
	y: number;
}

/** Marks older than this say nothing about how fast it was let go. */
const MARKS_MS = 90;
/** A finger that rested this long before it left has no speed. */
const RESTED_MS = 70;

/** The marks that still count once `next` is added. */
export function marked(marks: readonly Mark[], next: Mark): Mark[] {
	const all = [...marks, next];
	let from = 0;
	while (all.length - from > 2 && next.t - (all[from]?.t ?? 0) > MARKS_MS) from++;
	return all.slice(from);
}

/** How fast the finger went when it was let go at `t`, in px a ms. */
export function speedOf(marks: readonly Mark[], axis: 'x' | 'y', t: number): number {
	const first = marks[0];
	const last = marks.at(-1);
	if (!first || !last) return 0;
	const took = last.t - first.t;
	return took > 4 && t - last.t < RESTED_MS ? (last[axis] - first[axis]) / took : 0;
}

/** What a move is, once it has gone far enough to tell: the sheet's, its content's, sideways, or nobody's here. */
export type Pull = 'move' | 'scroll' | 'side' | 'none';

/** Under this many px it is still a press. */
export const SLOP = 7;

export function pullOf(
	dx: number,
	dy: number,
	on: {
		/** It began on the head, and the head can be swept. */
		sweeps: boolean;
		/** It began on the content, which scrolls now: the sheet is at its fullest and holds more than it shows. */
		scrolls: boolean;
		/** The content is at its top. */
		top: boolean;
	}
): Pull | null {
	if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return null;
	if (Math.abs(dx) > Math.abs(dy) * 1.15) return on.sweeps ? 'side' : 'none';
	return on.scrolls && (dy < 0 || !on.top) ? 'scroll' : 'move';
}

/** Which way a sweep of the head goes: 1 the next one, -1 the one before, 0 back to where it was. */
export function sweptTo(dx: number, speed: number): 1 | -1 | 0 {
	const going = dx + speed * 120;
	return Math.abs(going) <= 46 ? 0 : going < 0 ? 1 : -1;
}

/** Under 1, it goes a hair past and comes back once. */
const DAMPING = 0.9;
const BEAT = (Math.PI * 2) / 420;

/** The spring a sheet settles on, starting at the finger's own speed: where it is `t` ms after it was let go. */
export function spring(from: number, to: number, speed: number): (t: number) => { y: number; done: boolean } {
	const beat = BEAT * Math.sqrt(1 - DAMPING * DAMPING);
	const a = from - to;
	const b = (speed + DAMPING * BEAT * a) / beat;
	return (t) => {
		const left = Math.exp(-DAMPING * BEAT * t);
		const off = left * (a * Math.cos(beat * t) + b * Math.sin(beat * t));
		const done = t > 1400 || (t > 120 && Math.abs(off) < 0.35 && left < 0.04);
		return { y: done ? to : to + off, done };
	};
}
