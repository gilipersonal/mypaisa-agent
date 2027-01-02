/** The money trail (MA-469, option 1c, picked 22 Dec 2026; board Web v5 · Visual assets 1c): one picture for
 * an investment or a deposit, for either kind and for the two together, never for a home, a pension or cash
 * (22 Dec 2026): what was put in, what was withdrawn, the fees, what it rose and fell by, and
 * what is there now. Every figure is the backend's; the door draws lengths from them and works out no amount. Types
 * only: no framework, no Intl. */
import type { Change } from './change.ts';
import type { Bit } from './curve.ts';
import type { Fig } from './overview.ts';
import type { RowSource } from './records.ts';

/** `rest` is what is there with nothing on record of what went in; `now` is the last step. */
export type TrailWay = 'in' | 'out' | 'fee' | 'up' | 'down' | 'rest' | 'now';

/** One row a step is made of, on a record's sheet; `sub` is what the record came to with it. */
export interface TrailRow {
	id: string;
	title: string;
	note: string;
	way?: TrailWay;
	fig: Fig;
	sub?: Fig;
	source?: RowSource;
}

/** A step; those before `now` add up to it, `out`, `fee` and `down` taken away. */
export interface TrailStep {
	way: TrailWay;
	/** Under its bar: "Withdrawn". */
	label: string;
	/** In the reading: "Withdrawn to you". */
	name: string;
	note: Bit[];
	fig: Fig;
	rows: TrailRow[];
	/** MA-492: what it rose or fell by, on the step that says so. */
	change?: Change;
}

/** How a kind, or everything owned, got to what it is. */
export interface Trail {
	title: Bit[];
	aside?: string;
	steps: TrailStep[];
}

export interface WhatIfOut {
	label: string;
	fig?: Fig;
	text?: string;
	/** A gain or a loss; absent when it is neither. */
	up?: boolean;
	/** MA-489: the figure of the picture's sum it stands in for while it is tried (`PicSum.key`). */
	key?: string;
}

/** A quarter of a deposit at the rate tried (MA-489). */
export interface TriedStep {
	added: Fig;
	value: Fig;
	y: number;
}

/** One place of the slider: what it says, what comes of it, and the picture's own steps at it. */
export interface WhatIfStop {
	say: Bit;
	outs: WhatIfOut[];
	up?: Fig;
	down?: Fig;
	now?: Fig;
	/** MA-489: the lengths of the record's own picture at it, in the order its drawing gives them, 0 to 1 of the largest
	 * the slider reaches; a deposit has its quarters in their place. */
	heights?: number[];
	steps?: TriedStep[];
	/** MA-501: the island at it, on its timeline's own scale (`TimeStop.size` and `.line`). */
	time?: { size?: number; line?: number };
}

export interface WhatIf {
	label: string;
	/** The place it starts at: the record's own figure when `real`, else a figure to start from. */
	at: number;
	real: boolean;
	stops: WhatIfStop[];
}

/** What would fill the picture in: it opens the chat with `ask`. */
export interface GapAsk {
	title: string;
	note: string;
	ask: string;
}

/** An asset that does not say what went in: the figure it has, and what is missing. */
export interface TrailGap {
	fig: Fig;
	day: string;
	text: string;
	asks: GapAsk[];
	/** For a member who is not an admin. */
	lock?: string;
}

/** One asset's trail, or its gap. */
export interface SheetTrail {
	title: string;
	steps?: TrailStep[];
	gap?: TrailGap;
	whatIf?: WhatIf;
}

/** A record's part of a step on the page, in the page's currency. */
export interface TrailPart {
	way: TrailWay;
	fig: Fig;
}

/** What a record rose or fell by: of what went in ("12.4%"), or, for a pension, the amount (MA-471); one of the two. */
export interface RowGain {
	up: boolean;
	pct?: string;
	fig?: Fig;
}

/** `income` is a pension that pays an income and holds no pot (MA-471). */
export type PicKind =
	'house' | 'floors' | 'steps' | 'months' | 'block' | 'account' | 'pension' | 'income' | 'policy' | 'cash' | 'one';

/** A record's small picture: each length is a part of the whole, 0 to 1. `share` is a home's loan, a flat's loan drawn,
 * how far a deposit is through its term, the payouts made, or the shorter of a price paid and a price now. */
export interface RowPic {
	kind: PicKind;
	share?: number;
	up?: boolean;
	/** An account's balances, or a pension's values (MA-471), against the largest. */
	points?: number[];
	/** What an account's owner has in it now, on the same scale. */
	base?: number;
}

/** A kind's bar in the list, each part of the longest kind's: what is left of what went in, what it rose and fell by,
 * and what has no gain on record. */
export interface KindTrail {
	kept: number;
	up: number;
	down: number;
	rest: number;
	rose?: Fig;
	fell?: Fig;
}
