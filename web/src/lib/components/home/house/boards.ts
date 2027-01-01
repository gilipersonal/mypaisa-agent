/** Where the boards beside the home being paid for stand (MA-504, h1): what is ours to its left, what is owed and the
 * largest loans to its right, each on a rod from its own part of the house. Nothing lies on anything else, nothing stands
 * under the ground, and what is owed keeps its place before a loan's board does. Plain places in px of the picture. */
import type { Box } from '#lib/world/types.ts';

/** A board's corner, and the rod from it to the house. */
export interface Placed {
	x: number;
	y: number;
	rod: { from: number; to: number; y: number };
}
export interface Size {
	w: number;
	h: number;
}
/** The picture as the page leaves it: how far right a board may reach, and where the ground is. */
export interface Ground {
	room: number;
	foot: number;
	/** How near a side a board may stand. */
	edge: number;
}

const held = (low: number, x: number, high: number): number => Math.max(low, Math.min(high, x));
/** Between two boards, and how far one may reach over the ground. */
const GAP = 8;
const OVER = 6;

/** Three tenths down the finished front. */
export function oursBoard(box: Box, size: Size, ground: Ground, gap: number, down: number): Placed {
	const y = Math.min(box.t + (box.b - box.t) * 0.3, ground.foot - size.h + 4);
	const x = Math.max(ground.edge, box.l - size.w - gap);
	return { x, y, rod: { from: x + size.w - 2, to: box.l + 3, y: y + down } };
}

export interface Right extends Size {
	id: string;
	/** Its part of the cloth; what is owed hangs at its top, a loan in the middle of its own. */
	box: Box;
	leads: boolean;
}

interface Standing {
	board: Right;
	want: number;
	to: number;
	y: number;
}

/** From the ground up, each over the one below it; what is owed is always the highest. */
function stack(all: Standing[], foot: number): void {
	const rank = (s: Standing): number => (s.board.leads ? -Infinity : s.want);
	let low = foot + OVER;
	for (const s of all.toSorted((a, b) => rank(b) - rank(a))) {
		s.y = Math.min(s.want, low - s.board.h);
		low = s.y - GAP;
	}
}

/** The boards at the right, by their ids; one with no room for it is left out. `under` is what the board of what is owed
 * may not lie on: the page's total, over a phone's picture. `push` is how far that board may be moved up before the
 * smaller loan's steps aside, and `reach` how far from the cloth they may stand where there is more room than they need. */
export function rightBoards(
	boards: readonly Right[],
	ground: Ground,
	{ under, push = Infinity, reach = Infinity }: { under?: Box | undefined; push?: number; reach?: number } = {}
): Map<string, Placed> {
	let all = boards.map((board): Standing => {
		const { t, b } = board.box;
		const [want, to] = board.leads ? [t + 2, t + 6] : [(t + b) / 2 - 23, (t + b) / 2];
		return { board, want, to, y: want };
	});
	stack(all, ground.foot);
	const owed = all.find((s) => s.board.leads);
	const along = Math.max(...boards.map(({ box }) => box.r)) + reach;
	const cornerOf = ({ w }: Size): number => Math.min(ground.room - ground.edge - w, along);
	if (owed && all.length > 2 && owed.y < owed.want - push) {
		all = all.slice(0, -1);
		stack(all, ground.foot);
	}
	if (owed && under) {
		const beside = cornerOf(owed.board) >= under.r + GAP;
		const top = (beside ? under.t : under.b) + 2;
		if (owed.y < top) {
			all = [owed];
			owed.y = Math.max(top, Math.min(owed.want, ground.foot + OVER - owed.board.h));
		}
	}
	return new Map(
		all.map(({ board, to, y }) => {
			const x = cornerOf(board);
			const rod = { from: board.box.r - 5, to: x + 3, y: held(y + 12, to, y + board.h - 12) };
			return [board.id, { x, y, rod }];
		})
	);
}

/** "more by Oct 2045" is "by Oct 2045" and "less owed than today" is "on today": the arrow has said the rest. */
export const tillOf = (words: string | undefined): string =>
	(words ?? '').replace(/^(?:more|less)(?: owed)? /, '').replace(/^than /, 'on ');

/** How the page is laid out: on a phone the picture is the page; then by the width the stage has. */
export type HouseSize = 'low' | 'slim' | 'mid' | 'full';
export const sizeFor = (phone: boolean, across: number): HouseSize =>
	phone ? 'low' : across < 760 ? 'slim' : across < 1000 ? 'mid' : 'full';

/** What the page measures of itself, in px. */
export interface Room {
	w: number;
	h: number;
	/** The foot of the total over the picture. */
	top: number;
	/** Where the cards begin, across; the picture's own width where none stand in it. */
	cards: number;
	/** How tall the months are at the foot. */
	time: number;
	/** How far the picture goes on under the foot of the screen, on a phone. */
	under: number;
}
/** The least of it the house is ever given: a sheet pulled up past that covers the house, as it covers the page. */
const LEAST = 130;
/** The room the house keeps clear of: the cards, the total, the months or the sheet, and a board at each side of it. */
export function padOf(
	size: HouseSize,
	room: Room,
	cover: number
): { top: number; right: number; bottom: number; left: number } {
	const { w, h, top, cards, time, under } = room;
	if (size === 'low') {
		const side = w < 350 ? 94 : 100;
		return {
			top: top + 12,
			right: side,
			bottom: held(0, cover + under, Math.max(0, h - top - LEAST)) + 14,
			left: side
		};
	}
	const side = cards < 440 ? 112 : 118;
	return { top: size === 'full' ? 20 : top + 12, right: w - cards + side - 4, bottom: time + 24, left: side + 18 };
}
