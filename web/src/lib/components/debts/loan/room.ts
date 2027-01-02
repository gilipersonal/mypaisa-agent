/** How much room the island of a debt's page has (MA-505, d2), and what the words over it leave it. On a laptop the words
 * stand beside it; on a narrower page over it; on a phone it is the screen above the sheet. Pure. */
import type { Height } from '#lib/components/sheets/drag.ts';
import type { WorldPad } from '../../through/types.ts';

/** From this width of the page's own card the words stand beside the island. */
export const BESIDE_FROM = 940;
const TALL = { beside: 648, over: 720 } as const;
/** How far a phone's picture goes on under the sheet's round corners. */
const TUCKED = 30;
/** A phone's picture is never lower than this: with the sheet low, and with it at half. */
const LEAST = { low: 290, up: 300 } as const;
/** What of the page's own heading stays over the picture once the page has gone up under it. */
const KEPT = 6;

export interface StageRoom {
	/** The picture's height. */
	height: number;
	/** How tall it is on the page, so that a phone's page scrolls by its own heading and no further. */
	hero: number;
	/** How far the page is scrolled for it. */
	scroll: number;
}
export function roomOf(o: {
	phone: boolean;
	beside: boolean;
	/** The page's own window, and how far down it the picture starts. */
	view: number;
	top: number;
	at: Height;
	/** What the sheet covers of the window. */
	cover: number;
}): StageRoom {
	if (!o.phone) {
		const height = o.beside ? TALL.beside : TALL.over;
		return { height, hero: height, scroll: 0 };
	}
	const up = o.at !== 'low';
	const most = Math.max(0, o.top - KEPT);
	// at its fullest the sheet hides the picture, which stays as it was at half: nothing is drawn that nobody sees
	const cover = o.at === 'full' ? Math.round(o.view / 2) : o.cover;
	const room = o.view - o.top - cover + TUCKED;
	const height = Math.max(up ? LEAST.up : LEAST.low, room + (up ? most : 0));
	// where a small window's heading and sheet leave less than that, its foot and the ruler on it would stand behind the
	// sheet: the page opens as far up as that, and its heading is a scroll away
	const scroll = up ? most : o.view > 0 && o.cover > 0 ? Math.min(most, height - room) : 0;
	return { height, hero: Math.max(height + (up ? 0 : cover - TUCKED), o.view - (up ? 0 : o.top)), scroll };
}

export interface GroundRoom {
	/** How high the near ground stands, and the range behind it. */
	ground: number;
	range: number;
	/** A small phone: one line less, and the labels that matter most. */
	short: boolean;
}
/** What a phone's words take with the figure as large as it goes, its name and a sentence of two lines under it. It is
 * reckoned and not measured: a smaller phone's words are smaller, and would say that there is room for the larger. */
const wordsFor = (fig: number): number => Math.round(fig * 1.06) + 78;

export function groundOf(o: {
	phone: boolean;
	width: number;
	height: number;
	fig: number;
	ranged: boolean;
}): GroundRoom {
	if (!o.phone) return { ground: 112, range: o.ranged ? 132 : 76, short: false };
	// the wider the screen, the further the ground falls away at its ends, and the ruler's words there with it
	const ground = 110 + Math.max(0, Math.round((o.width - 430) * 0.03));
	if (o.height - ground - wordsFor(o.fig) < 190) return { ground: ground - 4, range: 30, short: true };
	return { ground, range: Math.round(Math.max(36, Math.min(o.ranged ? 78 : 40, o.height * 0.16))), short: false };
}

/** What is kept between the range and the words over it, and the least it stands however long they are. */
const UNDER = 12;
const LOW = 48;
/** How high a whole loan stands on a laptop, where its range is still up under the words beside the island: a loan whose
 * payments are not on record is level until its last month, and its line would run through the buttons. */
export function rangeUnder(o: {
	/** As high as it stands with nothing over it. */
	most: number;
	/** The shore, and where the words end, both from the top. */
	shore: number;
	foot: number;
	/** The most of the loan that is left anywhere under the words, from 0 to 1. */
	left: number;
}): number {
	if (o.foot <= 0 || o.left <= 0) return o.most;
	return Math.round(Math.min(o.most, Math.max(LOW, (o.shore - o.foot - UNDER) / o.left)));
}

/** How far a small phone's island stands off the middle, so that the one label it has stands beside it, not across it. */
const ASIDE = 26;

/** What the words and the ground cover of the picture: the island composes itself in the rest. */
export function padOf(o: {
	phone: boolean;
	beside: boolean;
	width: number;
	/** Where the words begin, from the left, and where they end, from the top. */
	left: number;
	words: number;
	ground: number;
	near: boolean;
	/** It hangs, so its chain wants room under it. */
	hangs: boolean;
	/** A small phone, where every label it has stands at its left. */
	aside?: boolean;
}): WorldPad {
	const under = o.ground + (!o.hangs ? 8 : o.phone ? 17 : 30);
	return o.beside
		? {
				top: o.near ? 30 : 16,
				right: o.width - o.left + 6,
				bottom: o.near ? o.ground - 10 : under,
				left: Math.max(10, o.width * 0.045)
			}
		: {
				top: o.words + (o.phone ? 6 : 12),
				right: 10,
				bottom: o.near ? o.ground - 6 : under,
				left: 10 + (o.aside && !o.near ? 2 * ASIDE : 0)
			};
}

/** A small phone's figure is no larger than this, and than this near to a part, whose words stand over the ruler. */
export const SHORT_FIG = 46;
export const SHORT_NEAR = 34;

/** What the words beside the island take near to a payment, over and under its figure: whose it is, its name and a sentence
 * of two lines, its two halves, what was paid by then and what is still to pay, and the button under them. */
const PAY_WORDS = 458;
/** The paper they stand on goes on a little under them. */
const PAPER = 16;
/** That is the most there is to say anywhere, so the figure gives way to it: the button under it ends above the ruler. */
export const payFigOf = (o: { height: number; ground: number; large: number }): number =>
	Math.min(o.large, Math.floor((o.height - o.ground - PAPER - PAY_WORDS) / 1.06));

/** How wide the words over the island are on a page with no room beside it, the facts standing at their right: a little over
 * half of what its own two sides and the gap between leave. */
export const overOf = (width: number): number => Math.max(0, Math.floor(((width - 2 * 28 - 28) * 6) / 11));

/** How large the figure is: as its place allows for the longest it will ever show, `wide` being that one's width at 1 px. */
export function figOf(o: { phone: boolean; beside: boolean; still: boolean; width: number; wide: number }): number {
	const room = o.beside ? 452 : o.phone ? o.width - 32 - (o.still ? 0 : 52) : overOf(o.width);
	const most = o.phone ? 64 : o.beside ? 104 : 88;
	return Math.floor(Math.min(most, room / Math.max(0.1, o.wide)));
}
