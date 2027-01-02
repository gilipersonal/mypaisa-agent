/** Whether an amount has room on its card (MA-502): one that runs over its edge is white on white, and reads as a smaller
 * amount. Pure: the page measures. */

/** Where an amount ends, and where the room for it does, in px. */
export interface Ends {
	fig: number;
	card: number;
}

/** Those that stand side by side are written the same way: one that has no room puts all of them in short. */
export const tooWide = (all: readonly Ends[]): boolean => all.some(({ fig, card }) => fig > card + 0.5);
