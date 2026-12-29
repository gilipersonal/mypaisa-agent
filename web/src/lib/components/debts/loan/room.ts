/** How much room a debt's picture has (MA-496), from the page it is on and the sheet that stands beside it. Pure. */
import type { Height } from '#lib/components/sheets/drag.ts';

/** From this width of the page's own card the sheet lies over the picture's right; under it, it stands below. */
export const FLOATS_FROM = 940;
/** What the sheet takes of the picture's right: 344 px, its own margin and a gap. */
export const SIDE = 370;
/** The least a picture is high where the sheet lies over it, and what it is where the sheet stands below. */
export const TALL = 464;
const STACKED = 420;
/** The card's margin above and below. */
const ROUND = 32;
/** How far a phone's picture goes on under the sheet's round corners. */
export const TUCKED = 34;
const LEAST = 300;

export interface Room {
	/** The picture's height. */
	height: number;
	/** What a phone's sheet covers of its foot. */
	foot: number;
	/** A phone: how tall the hero is on the page, so that the page scrolls by its own heading and no further. */
	hero: number;
}

export function roomOf(o: {
	wide: boolean;
	floats: boolean;
	/** The card's height. */
	card: number;
	tall?: number | undefined;
	/** The page's own window, and how far down it the hero starts. */
	view: number;
	top: number;
	at: Height;
	/** What the sheet covers of the window. */
	cover: number;
}): Room {
	if (o.wide) {
		const height = o.floats ? Math.max(o.tall ?? TALL, o.card + ROUND) : STACKED;
		return { height, foot: 0, hero: height };
	}
	const up = o.at !== 'low';
	const above = up ? 0 : o.top;
	// at its fullest the sheet hides the picture, which stays as it was at half: nothing is drawn that nobody sees
	const cover = o.at === 'full' ? Math.round(o.view / 2) : o.cover;
	const seen = o.view - above - cover + TUCKED;
	const height = Math.max(LEAST, seen);
	// A small phone, where the picture keeps its least height: half of what is missing is drawn shorter, and the page
	// scrolls by the other half, so that nothing of it is only under the sheet. Before the page is measured it is nothing.
	const more = o.view > 0 ? (height - seen) / 2 : 0;
	return { height, foot: TUCKED + more, hero: Math.max(height, o.view - above + more) };
}
