/** A pension's own sections (MA-471, option 1a "How it grew", picked 23 Dec 2026; docs/backend/pension-design.md,
 * section 3; board Web v5 · A pension 1a): how it grew over the years, one value with no line yet, or the income it will
 * pay. The api works out every figure, every place on the graph and every sentence with an amount in it; the door draws
 * them. Types only: no framework, no Intl. */
import type { Bit } from './curve.ts';
import type { Fig } from './overview.ts';
import type { ChartTick } from './records.ts';

/** One of the three parts a value is made of: there at the start, paid in since, grown or lost by investing. */
export interface GrewPart {
	kind: 'base' | 'paid' | 'grew';
	/** "There 5 years ago", "Paid in since", "Lost by investing". */
	label: string;
	/** What was grown or lost is its size, with "▲ " or "▼ " before it; "≈ " leads one that is an estimate. */
	fig: Fig;
	/** On `grew` alone; absent at nothing. */
	up?: boolean;
	/** Its part of the bar, 0 to 1. */
	share: number;
}

/** One value on record. */
export interface GrewPoint {
	day: string;
	/** "Sun 23 Oct 2022". */
	label: string;
	/** Across the range by days, and up its own scale, 0 to 1. */
	x: number;
	y: number;
	fig: Fig;
	/** "that day", or "that day, read off the picture". */
	note: string;
	/** The height of what was there and what was paid in; absent where what was paid in is not on record. */
	paidY?: number;
	/** The three parts, or none where `paidY` is absent. */
	parts?: GrewPart[];
}

export type GrewRangeId = '3m' | '1y' | '3y' | '5y' | 'all';

export interface GrewRange {
	id: GrewRangeId;
	label: string;
	/** Why it cannot be drawn: "the first value on record is Mon 6 Jan 2025"; the rest is then empty. */
	off?: string;
	/** "In 5 years". */
	over: string;
	/** The size of what it moved by, and which way. */
	change?: Fig;
	word?: 'more' | 'less';
	/** "£3,240 then, £21,056 now". */
	said: Bit[];
	/** The height of what was there at the start. */
	baseY?: number;
	xs: ChartTick[];
	ys: ChartTick[];
	foot: Bit[];
	points: GrewPoint[];
}

export interface GrewSection {
	kind: 'grew';
	title: string;
	/** The range it opens on: the widest that can be drawn. */
	start: GrewRangeId;
	ranges: GrewRange[];
	/** No amount in it. */
	aria: string;
}

/** One value on record, so there is no line yet, and what to send for one. */
export interface OneValueSection {
	kind: 'one_value';
	title: string;
	head: string;
	text: string;
	note: string;
	/** An admin's: "Send a picture" opens the chat with it. */
	ask?: string;
}

/** A pension that pays an income: nothing now, then so much a month. */
export interface IncomeSection {
	kind: 'income';
	title: string;
	/** What it pays a month. */
	fig: Fig;
	/** "Now". */
	now: string;
	/** "From 65". */
	begins: string;
	note: string;
}
