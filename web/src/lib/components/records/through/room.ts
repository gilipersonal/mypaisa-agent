/** How much room an asset's picture has (MA-501, 1b), from its card, the page's window and the sheet at a phone's foot, and
 * how large its figure can be. Pure. */
import type { Height } from '#lib/components/sheets/drag.ts';
import type { Box, WorldPad } from '#lib/world/types.ts';
import { clamp } from '../../through/sums.ts';

/** The least the picture is high on a page with room for a card; more words beside it make it higher. */
const WIDE = 580;
/** How wide the words beside it are, in a card `width` px wide. */
export const tellOf = (width: number): number => clamp(width * 0.42, 290, 452);
/** How far a phone's picture goes on under the sheet's round corners. */
export const TUCKED = 30;
/** What of the page's own heading a phone's sheet leaves in sight, in px. */
const PEEK = 6;
const LEAST = 340;
const LEAST_UP = 300;
/** What is kept clear over and under a phone's island, and the least it has between the two: where the screen has less,
 * the picture goes on past the fold, and no rock is ever cut. */
const CLEAR = 12;
const ISLAND = 196;
const ISLAND_SHORT = 150;
/** With less than this, or with the sheet up, only the figure and its name stand over the picture. */
const ROOMY = 430;

export type Way = 'beside' | 'phone';

export interface Room {
	/** The picture's height, and the stage's, which the page scrolls by. */
	height: number;
	stage: number;
	/** There is no room for the sentence over the picture: the sheet says it. */
	short: boolean;
	/** Where the page is scrolled to while the sheet is up. */
	scroll: number;
}

export function roomOf(o: {
	way: Way;
	view: number;
	top: number;
	at: Height;
	cover: number;
	/** Where the words end, and how high the near ground stands. */
	words: number;
	ground: number;
}): Room {
	if (o.way !== 'phone') {
		const height = Math.max(WIDE, o.words + o.ground);
		return { height, stage: height, short: false, scroll: 0 };
	}
	const up = o.at !== 'low';
	const scroll = up ? Math.max(0, o.top - PEEK) : 0;
	// at its fullest the sheet hides the picture, which stays as it was at half: nothing is drawn that nobody sees
	const cover = o.at === 'full' ? Math.round(o.view / 2) : o.cover;
	const seen = o.view - (o.top - scroll) - cover + TUCKED;
	const short = o.view > 0 && (up || seen < ROOMY);
	const needed = o.words + o.ground + 2 * CLEAR + (short ? ISLAND_SHORT : ISLAND);
	const height = Math.max(up ? LEAST_UP : LEAST, seen, needed);
	// what the sheet covers of it can be scrolled clear of it
	return { height, stage: Math.max(height + Math.max(0, cover - TUCKED), o.view - (o.top - scroll)), short, scroll };
}

/** How high the near ground stands: the ruler with its words, the share bar alone, or nothing. */
export function groundOf(way: Way, one: boolean, share: boolean): number {
	if (one && !share) return way === 'phone' ? 48 + TUCKED : 64;
	if (way !== 'phone') return one ? 92 : 112;
	return (one ? 84 : 86) + TUCKED;
}

/** What the words and the ground cover of the picture; `words` is where they end. */
export function padOf(o: { way: Way; width: number; ground: number; words: Box }): Partial<WorldPad> {
	if (o.way === 'beside')
		return {
			top: 18,
			right: Math.max(0, o.width - o.words.l + 6),
			bottom: o.ground - 14,
			left: Math.max(10, o.width * 0.055)
		};
	return { top: o.words.b + CLEAR, right: 10, bottom: o.ground + CLEAR, left: 10 };
}

/** How wide each sign of the large figure is, in parts of its size: the app's round digits, and no narrower. */
const WIDTHS: Partial<Record<string, number>> = { ',': 0.25, '.': 0.25, ' ': 0.24, '▲': 0.7, '▼': 0.7, '−': 0.6 };
export const widthOf = (text: string): number => Array.from(text).reduce((sum, c) => sum + (WIDTHS[c] ?? 0.6), 0);

const MOST: Record<Way, number> = { beside: 104, phone: 66 };
/** The figure's size: as large as the longest there is allows, so it never changes on the way from date to date. */
export function figureOf(o: { way: Way; width: number; up: boolean; texts: readonly string[]; less: number }): number {
	const most = o.way === 'phone' && o.up ? 48 : MOST[o.way];
	const wide = (o.way === 'beside' ? tellOf(o.width) : o.width - 32) - o.less;
	const longest = Math.max(1, ...o.texts.map(widthOf));
	return Math.floor(clamp(wide / longest, 24, most));
}
