/** Where everything stands in the card's picture (MA-496, 1d), in px of its box, worked out from the room it has: the water
 * line, the wave over its days, the card on its raft, the sun. Where there is width the card stands before the first days;
 * in a narrow one it stands in front of the wave, below it. */
import type { Swell } from './days.ts';
import { BOX, WATER } from './wave.ts';

export interface Room {
	/** The picture's whole box. */
	width: number;
	height: number;
	/** What a card at its right covers of it, and what a sheet at its foot does. */
	side: number;
	foot: number;
	/** What stands over its top edge: a button, or a page's own head. */
	top: number;
}

export interface Place {
	width: number;
	height: number;
	/** The width that nothing covers. */
	free: number;
	/** The card beside the wave rather than under it. */
	big: boolean;
	/** A small phone, where one under the other has no room: the card is small, before the first days, and the flag and the
	 * two buttons, whose words and presses the sheet has too, are left out. */
	low: boolean;
	/** The water line. */
	water: number;
	/** The first wave: where its first day is, a day's width, and how high a whole one stands. */
	x0: number;
	step: number;
	tall: number;
	/** The bank card: its left, its top, its width and height, and its scale against the one it was drawn at. */
	card: { x: number; y: number; width: number; height: number; s: number };
	sun: { x: number; y: number; r: number };
	/** How many days the view goes along from one wave to the next. */
	span: number;
	/** How far down the two buttons stand, in a narrow one. */
	turn: number;
}

/** A bank card is 85.6 by 54 mm. */
const CARD = 1.5852;
/** From here the card stands beside the wave. */
export const BESIDE_FROM = 560;
/** And this is the least height in which it stands under it. */
const UNDER_FROM = 316;
const within = (low: number, n: number, high: number): number => Math.max(low, Math.min(high, n));

export function placeOf(room: Room, swells: readonly Swell[]): Place {
	const free = Math.max(280, room.width - room.side);
	const see = Math.max(150, room.height - room.foot);
	const first = swells[0];
	const second = swells[1];
	const days = Math.max(first?.long ?? 19, first?.last ?? 0);
	const big = free > BESIDE_FROM;
	const low = !big && see < UNDER_FROM;
	let wide: number, x0: number, water: number, tall: number, width: number, x: number, y: number;
	if (big) {
		wide = Math.min(360, free * 0.345);
		x0 = free - Math.max(134, free * 0.17) - wide;
		water = Math.round(see * 0.6);
		tall = Math.min(wide * 0.84, water - room.top - 84);
		width = Math.min(360, free * 0.4, x0 - 64);
		// the whole raft is there, its logs' ends and the post it is moored to
		x = Math.max(width * 0.11 + 8, (x0 - width) * 0.36);
		y = water - (width / CARD) * 0.3;
	} else if (low) {
		width = within(104, Math.min(free * 0.4, (see - 40) * 0.8), 168);
		x = 14;
		wide = Math.min(210, free - width - 106);
		x0 = x + width + 38;
		// the raft's logs lie just over the sheet
		water = Math.round(see - (width / CARD) * 0.5 - width * 0.14);
		y = water - (width / CARD) * 0.5;
		tall = within(40, water - room.top - 58, 150);
	} else {
		wide = Math.min(260, free * 0.565);
		x0 = Math.round((free - wide) * 0.33);
		// the card gives way first, so that its wave still stands on a small phone
		width = within(168, Math.min(free - 108, (see - room.top - 218) * 1.12), 292);
		water = Math.round(see - width / CARD - 0.27 * width);
		tall = within(56, water - room.top - 74, 216);
		x = Math.round((free - width) / 2) - 4;
		y = water + 43;
	}
	const height = width / CARD;
	const step = wide / days;
	// beside the wave, the next one is brought to stand clear of the card
	const clear = (big || low) && second ? Math.max(0, (x + width + (big ? 74 : 30) - x0) / step - second.rest) : 0;
	return {
		width: room.width,
		height: room.height,
		free,
		big,
		low,
		water,
		x0,
		step,
		tall,
		card: { x, y, width, height, s: width / 330 },
		sun: big
			? { x: x0 + wide * 0.93, y: water - 4, r: within(56, wide * 0.275, 92) }
			: { x: x0 + wide * 0.96, y: water - 2, r: within(30, wide * 0.21, 50) },
		span: second ? Math.max(120 / step, second.from - clear) : 0,
		turn: y + height * 0.26
	};
}

export interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

/** The box a wave's drawing is stretched to, so that its water is the water line and its crest its height. */
export function waveBox(at: Place, w: Swell, high = w.high): Box {
	const wide = w.long * at.step;
	const tall = at.tall * high;
	return {
		left: at.x0 + w.from * at.step + (BOX.x / 1000) * wide,
		top: at.water - tall + (BOX.y / WATER) * tall + (10 / WATER) * tall,
		width: (BOX.width / 1000) * wide,
		height: (BOX.height / WATER) * tall
	};
}

/** The day under a place across the picture, for a press on the water. */
export function dayUnder(at: Place, w: Swell, pan: number, x: number): number {
	return Math.round((x - at.x0) / at.step - (w.from - pan * at.span));
}

/** A statement that was paid before today, with something spent since: its flag hangs to the left of the pole on the day it
 * was paid, over the wave that went down, and what was spent since stands over the boat at today, clear of the flag. */
export function sinceSigns(
	at: Place,
	w: Swell,
	size: { flag: number; now: number },
	over: number
): { flag: { left: number; pole: number }; now: { x: number; top: number } } {
	const least = at.big ? at.card.x + at.card.width + 14 : 8;
	const x = (place: number) => at.x0 + (w.from + place) * at.step;
	const pole = x(w.falls ?? w.long);
	const left = within(least, pole + 6 - size.flag, Math.max(least, at.free - 8 - size.flag));
	const half = size.now / 2;
	const clear = left + size.flag + 10 + half;
	const middle = within(least + half, Math.max(x(w.rest), clear), at.free - 8 - half);
	const top = at.water - over - 56;
	// no room at its side: over the flag, whose top is the higher of the two
	const row = middle < clear ? Math.min(top, at.water - (at.big ? 86 : 70) - 48 - 56) : top;
	return {
		flag: { left, pole: within(left + 5, pole, left + size.flag - 6) },
		now: { x: middle, top: Math.max(8, row) }
	};
}

/** Which days have a mark: all of them, or where they would run together one in so many; the first, the last, its due day
 * and today always do. */
export function marked(at: Place, w: Swell): { day: number; big: boolean }[] {
	const every = Math.max(1, Math.ceil(9 / at.step));
	const keys = new Set([0, w.due ?? w.last]);
	if (w.falls !== undefined && !w.unknown) keys.add(w.falls);
	const end = w.unknown && w.falls !== undefined ? w.falls - 1 : w.last;
	const out: { day: number; big: boolean }[] = [];
	for (let day = 0; day <= end; day++) if (keys.has(day) || day % every === 0) out.push({ day, big: keys.has(day) });
	return out;
}
