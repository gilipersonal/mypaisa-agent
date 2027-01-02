/** Whether an amount has room on its card (MA-502): one that runs over its edge is white on white, and reads as a smaller
 * amount. Pure: the page measures. */

/** Where an amount ends, and where the room for it does, in px. */
export interface Ends {
	fig: number;
	card: number;
}

/** Those that stand side by side are written the same way: one that has no room puts all of them in short. */
export const tooWide = (all: readonly Ends[]): boolean => all.some(({ fig, card }) => fig > card + 0.5);

/* ---------- the room under the field ---------- */

/** Over the edge of the screen, and over the tab bar or a keyboard, which have an edge of their own. */
const OVER_EDGE = 20;
const OVER_BAR = 12;
/** Between the field and its panel (`search.css` has the same). */
const UNDER = 12;
/** With less than this the page goes up, until the field is at its top; and the large answer stands beside its list only in
 * a panel this high. */
export const ENOUGH = 420;
const AT_TOP = 8;
/** A panel lower than this has the large answer small. */
export const LOW = 340;
/** Less than the ways to narrow and one answer need. */
export const LEAST = 150;

export interface Screen {
	height: number;
	/** What is seen of it: a keyboard takes its foot. */
	view?: { offsetTop: number; height: number; scale: number } | null | undefined;
	/** Where the tab bar begins; none where there is none. */
	tabs?: number | undefined;
}

/** How far down the screen a panel may go. */
export function footOf({ height, view, tabs }: Screen): number {
	// made larger with two fingers, what is seen of it is no longer the room there is
	const seen = view && view.scale <= 1.01 ? view.offsetTop + view.height : height;
	// under 80 px it is a browser's own bar, which comes and goes
	const keys = height - seen < 80 ? Infinity : seen - OVER_BAR;
	return Math.min(height - OVER_EDGE, keys, tabs === undefined ? Infinity : tabs - OVER_BAR);
}

/** How far the page goes up, so that there is room for the answers under the field; `page` is where its top is. */
export const liftFor = (field: { top: number; bottom: number }, page: number, foot: number): number =>
	foot - field.bottom - UNDER >= ENOUGH ? 0 : Math.max(0, Math.round(field.top - page - AT_TOP));

/** How high the panel may be: to the foot and never past it. */
export const tallUnder = (bottom: number, foot: number): number => Math.max(0, Math.round(foot - bottom - UNDER));
