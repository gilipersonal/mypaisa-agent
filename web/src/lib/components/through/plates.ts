/** Where the labels on the turning island stand (MA-501, MA-505): each beside the part it names, its point towards it, on
 * the side that is asked for where there is room, and never on another label nor on what lies over the picture. They go
 * with the picture as it moves, so a label keeps the side it has until that side no longer does. Pure. */
import type { Box } from './types.ts';

export type Stand = 'left' | 'right' | 'over' | 'under';
export interface LabelAsk {
	id: string;
	/** The part's own point, in px; null where it is not to be seen. */
	at: { x: number; y: number } | null;
	w: number;
	h: number;
	side: 'left' | 'right';
	/** Where that side has no room it stands over its part sooner than on the other side, which is the picture's own. */
	above?: boolean | undefined;
	/** The side it stands on now. */
	was?: Stand | undefined;
}
export interface Label {
	id: string;
	x: number;
	y: number;
	stand: Stand;
	/** Where along its side the point is, in px from its left or its top. */
	point: number;
}

/** From the part to the label, and how near a corner its point may come. */
const GAP = 12;
const CORNER = 14;
/** What a label costs on each side, when the left was asked for: the other side, then over it, then under. */
const OTHER = 26;
const OVER = 34;
const UNDER = 46;
/** The same for one that would rather not lie across the picture: it goes over its part as soon as it can. */
const ABOVE = { over: 24, other: 48 };
/** What moving to another side costs: less than the side asked for is worth, so that a label always goes back to it. */
const MOVING = 20;

const meets = (a: Box, b: Box, by: number): boolean =>
	a.l < b.r + by && a.r > b.l - by && a.t < b.b + by && a.b > b.t - by;
const within = (low: number, x: number, high: number): number => Math.max(low, Math.min(high, x));

function stood(ask: LabelAsk, at: { x: number; y: number }, stand: Stand, room: Box, by: number): Box {
	const { w, h } = ask;
	const beside = stand === 'left' || stand === 'right';
	const l = beside
		? stand === 'left'
			? at.x - GAP - w
			: at.x + GAP
		: within(Math.max(room.l, at.x - w + CORNER), at.x - w / 2 + by, Math.min(room.r - w, at.x - CORNER));
	const t = beside
		? within(Math.max(room.t, at.y - h + CORNER), at.y - h / 2 + by, Math.min(room.b - h, at.y - CORNER))
		: stand === 'over'
			? at.y - GAP - h
			: at.y + GAP;
	return { l, t, r: l + w, b: t + h };
}

/** How far along its side it may be moved, and what that costs: beside its part a little up or down; over it nowhere, but
 * one that keeps off the picture leans away from it first. */
const triesBeside = ({ h }: LabelAsk) => [0, -h / 3, h / 3].map((by) => [by, Math.abs(by) / 4] as const);
const triesOver = ({ above, side, w }: LabelAsk): readonly (readonly [by: number, cost: number])[] =>
	above
		? [
				[side === 'left' ? -w / 2 : w / 2, 0],
				[0, 2]
			]
		: [[0, 0]];

const inside = (box: Box, room: Box): boolean =>
	box.l >= room.l && box.r <= room.r && box.t >= room.t && box.b <= room.b;

/** In the order they are given: the first has its pick. One with no good place is left out. */
export function labelled(asks: readonly LabelAsk[], room: Box, keep: readonly Box[]): Label[] {
	const taken: Box[] = [...keep];
	return asks.flatMap((ask) => {
		const { at } = ask;
		if (!at || !ask.w || !ask.h) return [];
		const other = ask.side === 'left' ? 'right' : 'left';
		const sides: readonly (readonly [Stand, number])[] = [
			[ask.side, 0],
			[other, ask.above ? ABOVE.other : OTHER],
			['over', ask.above ? ABOVE.over : OVER],
			['under', UNDER]
		];
		let best: { box: Box; stand: Stand; cost: number } | null = null;
		for (const [stand, price] of sides)
			for (const [by, more] of stand === 'left' || stand === 'right' ? triesBeside(ask) : triesOver(ask)) {
				const box = stood(ask, at, stand, room, by);
				const cost = price + more + (ask.was && ask.was !== stand ? MOVING : 0);
				if ((best && cost >= best.cost) || !inside(box, room)) continue;
				if (taken.some((t) => meets(box, t, 6))) continue;
				best = { box, stand, cost };
			}
		if (!best) return [];
		const { box, stand } = best;
		taken.push(box);
		const beside = stand === 'left' || stand === 'right';
		return [{ id: ask.id, x: box.l, y: box.t, stand, point: beside ? at.y - box.t : at.x - box.l }];
	});
}
