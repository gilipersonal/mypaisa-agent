/** What a debt's own page says at every place of its island (MA-505, d2): the words, the figures, the labels on the picture,
 * the ruler under it, and where a press on any of them goes. Each way a debt is drawn (`repays.ts`, `level/`, `card/`) makes
 * one of these from the document; the page draws it and knows nothing of loans. Every amount is a figure of the api's. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { DebtDrawn } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { Stat } from '#lib/wealth/records.ts';
import type { RulerMark } from '../../through/types.ts';
import type { Bed, SplitPart } from '../bits/split.ts';
import type { HoldPart } from '../hold/subject.ts';
import type { DrawnSheet } from './picture.ts';
import type { Fall } from './range.ts';

export interface StoryAsk {
	sheet: DrawnSheet;
	/** The drawing, already in its hidden form while amounts are hidden. */
	drawn: DebtDrawn;
	hidden: boolean;
}

/** One more fact beside the figure. */
export interface Pair {
	label: string;
	fig?: Fig;
	text?: string;
	/** After it: "due Fri 20 Nov". */
	note?: string;
	/** What of the rock or of a payment it is, by its colour. */
	bed?: Bed;
	/** Its length on a phone's one bar of them all, 0 to 1. */
	y?: number;
}

/** A total and what it is made of. */
export interface Sum {
	label: string;
	total: Fig;
	parts: SplitPart[];
}

/** Where a press goes: near to a part, to a place, or to the card's other side. */
export type Move = { near: HoldPart } | { place: number } | 'turn';

export type Act =
	| { does: 'move'; text: string; move: Move; say?: string }
	/** Every payment, over the page. */
	| { does: 'payments'; text: string }
	/** The one editor, on a figure that may be corrected or added. */
	| { does: 'fill'; text: string; field: string }
	/** The chat, with these words waiting to be finished. */
	| { does: 'chat'; text: string; words: string };

/** What is said at a place, or of a part that has been gone near to. */
export interface Tale {
	name: string;
	fig?: Fig;
	/** In place of a figure: "Not on record". */
	text?: string;
	line?: readonly Bit[];
	/** A phone's shorter one. */
	short?: readonly Bit[];
	pairs?: readonly Pair[];
	sums?: readonly Sum[];
	acts?: readonly Act[];
}

export interface PlateAsk {
	id: string;
	part: HoldPart;
	text: string;
	fig?: Fig;
	sub?: string;
	side: 'left' | 'right';
	/** For a screen reader, in place of its words. */
	say: string;
	go: Move;
	/** It stays where a small phone has room for two. */
	first?: boolean;
	/** A laptop's alone. */
	roomy?: boolean;
}

/** The ruler of dates. Its marks lie on its own measure, which for a loan is the island's places, for a card the days. */
export interface Dates {
	max: number;
	today: number;
	marks: readonly RulerMark[];
	label: string;
	jump: number;
	from?: number;
	to?: number;
	/** What was before today is not on record. */
	blank?: boolean;
	/** Where a place lies on it, and the place that a point of it means. */
	on: (place: number) => number;
	back: (at: number) => number;
	/** The place a key turns to, where a step along the ruler is none of the island's: a card has two sides and many days. */
	key?: (key: string) => number | null;
}

export interface Story {
	/** What the picture is, in the middle of a sentence: "the loan". */
	noun: string;
	now: number;
	last: number;
	/** It is turned over by hand and has no ends, so a place is known by its side alone: a card. */
	side?: (place: number) => number;
	/** There is one place alone, so nothing leads to another. */
	still: boolean;
	at: (place: number) => Tale;
	near: (part: HoldPart, place: number) => Tale | null;
	/** The place a part is told of where that is not the one in hand: going near, the island turns to it. */
	lies?: (part: HoldPart, place: number) => number | null;
	plates: (place: number) => readonly PlateAsk[];
	/** The next place that matters, on or back; null where there is none. */
	step: (place: number, by: 1 | -1, near: HoldPart | null) => number | null;
	/** What a press on a part does where it is not simply gone near to. */
	press: (part: HoldPart) => Move | null;
	/** The rows and figures of the page that say the same, by id. */
	rings: (place: number, near: HoldPart | null) => readonly string[];
	/** Where a press on an event's row goes. */
	eventAt: (id: string) => Move | undefined;
	main: Act | null;
	/** The longest figure it will ever show, which decides how large they all are. */
	longest: Fig;
	dates: Dates;
	/** The range on the horizon: what is left at each place; null where the way down is not on record. */
	range: Fall | null;
	/** 0 the first day, 0.4 today, 1 the last. */
	hour: (place: number) => number;
	/** The month of a place as one whole number, for the season. */
	month: (place: number) => number;
}

/** The first button, which at the place it turns to leads back to today; none where that is today. */
export function mainAt({ main, now }: Pick<Story, 'main' | 'now'>, at: number): Act | null {
	if (main?.does !== 'move' || typeof main.move !== 'object' || !('place' in main.move) || main.move.place !== at)
		return main;
	return at === now ? null : { does: 'move', text: 'Back to today', move: { place: now } };
}

export const words = (text: string): Bit => ({ text });
export const some = (fig: Fig | undefined): fig is Fig => fig !== undefined && /[1-9]/.test(fig.amount);

/** The longest of some figures, by what they print. */
export const longestOf = (figs: readonly Fig[], or: Fig): Fig =>
	figs.reduce((a, b) => (b.amount.length > a.amount.length ? b : a), or);

/** "yours in Oct 2045" as its own sentence. */
export const capital = (text: string): string => text.slice(0, 1).toUpperCase() + text.slice(1);

/** The same today in the other currency, where the record has it. */
export const altPair = ({ alt }: Pick<DrawnSheet, 'alt'>): Pair[] =>
	alt ? [{ label: alt.currency === 'INR' ? 'In rupees' : 'In pounds', fig: alt }] : [];

/** What a record says under a figure's name: "due Fri 20 Nov" after the minimum. */
export const statPair = (stat: Stat | undefined, label: string, bed?: Bed): Pair[] =>
	stat?.fig ? [{ label, fig: stat.fig, ...(stat.note && { note: stat.note }), ...(bed && { bed }) }] : [];

/** Every payment on record, over the page. */
export const paymentsAct = ({ sheet }: Pick<StoryAsk, 'sheet'>): Act[] => {
	const history = sheet.sections.find((s) => s.kind === 'events')?.history;
	return history ? [{ does: 'payments', text: history.open }] : [];
};

/** A loan's ruler lies on the island's own places. */
export const SAME: Pick<Dates, 'on' | 'back'> = { on: (place) => place, back: (at) => at };
