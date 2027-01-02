/** The range and the islands (MA-496, option 1d, picked 29 Dec 2026): what the parts of the picture are handed and what
 * they give back, so that the pages, the paper range (`ridge/`), the row of islands (`sky/`) and the things that stand on
 * them (`isle/`) can be built apart. Every length is the api's (`#lib/wealth/debt-drawn.ts`), 0 and up on one scale; a
 * part stacks and scales lengths into pixels and never sees an amount. Types only. */
import type { PartTone } from '#lib/wealth/records.ts';
import type { DebtPicWhat, WhatForm } from '#lib/wealth/what.ts';

/** A month as one whole number, `year * 12 + month - 1`; between two while the walker is on the way. */
export type MonthNo = number;

/** A debt's own look: what it is, its kind's colour, and which of its kind it is (0 is the first), which shades the colour,
 * lays its garden out and makes the second car a van. */
export interface DebtLook {
	what: DebtPicWhat;
	tone: PartTone;
	nth: number;
	/** Its country, "GB" or "IN"; left out, a mortgage is in the UK and a home loan in India. */
	where?: string | undefined;
	/** The home it bought, where the record says. */
	form?: WhatForm | undefined;
	/** Of a personal loan, or what was bought on later payments: how much is repaid, 0 to 1, by which its picture fills.
	 * Left out where nobody says, and while amounts are hidden. */
	repaid?: number | undefined;
}

/* ---------- the paper range: ridge/Ridge.svelte ---------- */

export interface RidgeSheet {
	id: string;
	tone: PartTone;
	nth: number;
	/** How high it is at each of the range's months; from the ground up, the first sheet lies lowest. */
	v: readonly number[];
}
export interface RidgeMark {
	id: string;
	t: MonthNo;
	kind: 'end' | 'flag' | 'lamp' | 'notch';
	tone?: PartTone;
	/** What a press says, for a screen reader: "The car loan ends, Feb 2029". No amount. */
	say: string;
}
/** Where things are on the range, in px of its host; for whoever stands something on it or hangs something over it. */
export interface RidgeView {
	width: number;
	height: number;
	/** The ground line. */
	ground: number;
	x(month: MonthNo): number;
	/** The top of the paper there. */
	y(month: MonthNo): number;
	/** The foot of a mark; null for one that is not there. */
	foot(id: string): { x: number; y: number } | null;
}
export interface RidgeProps {
	t: readonly MonthNo[];
	sheets: readonly RidgeSheet[];
	/** Today: what is before it has been walked. */
	now: MonthNo;
	/** $bindable: the month the walker stands at. A page sets a whole month and the walker goes there; it is a whole month
	 * again whenever the hand has let go. */
	at: MonthNo;
	/** Months up to `t` have `share` of the width; the page says that the later years are drawn closer. */
	near?: { t: MonthNo; share: number } | undefined;
	/** A dashed ridge behind: the first plan, or a sum not drawn yet. */
	ghost?: { t: readonly MonthNo[]; v: readonly number[]; say: string } | undefined;
	marks?: readonly RidgeMark[];
	/** Where the sun goes down; the last month when left out. */
	end?: MonthNo | undefined;
	/** One sheet, lifted out as its own mountain while the rest stand back. */
	lifted?: string | null;
	/** Sheets that lie flat: their loans have ended. */
	folded?: readonly string[];
	/** Every sheet as thick as the next, level to its last month. */
	hidden: boolean;
	/** False: a still range, nobody on it. */
	walker?: boolean;
	pad?: { top: number; right: number; bottom: number; left: number };
	/** The slider's name and what it says at a month. */
	label: string;
	valuetext: (month: MonthNo) => string;
	/** The hand let go, or a key was pressed: the month it settled on. */
	onsettle?: (month: MonthNo) => void;
	/** The hand has it: `at` moves with the finger until `onsettle`. */
	onhold?: (held: boolean) => void;
	onmark?: (id: string) => void;
	/** A sheet of the range was pressed. */
	onsheet?: (id: string) => void;
	/** After each drawn frame, and how many times larger the lifted one is drawn (1 when none is). */
	onframe?: (view: RidgeView, times: number) => void;
}

/** ridge/Small.svelte: a still range for a card or a row, `most` being its full height. */
export interface SmallRidgeProps {
	t: readonly MonthNo[];
	sheets: readonly RidgeSheet[];
	width: number;
	height: number;
	most: number;
	hidden: boolean;
	sun?: boolean;
}

/* ---------- the things on their islands: isle/ ---------- */

/** isle/Isle.svelte: a debt's thing on its small island, `size` px square and still. It keeps its box from the first
 * moment, so nothing jumps when the 3D one is ready; without 3D it is drawn flat in the same box. */
export interface IsleProps extends DebtLook {
	size: number;
	/** The grey of a loan that is cleared, or a card that owes nothing: never by colour alone, the words say it. */
	still?: boolean;
}

/** One that turns, for the sky: `isle/plastic.ts`, `liveIsle(look, o)`. All share one renderer. */
export interface LiveIsle {
	/** A canvas, or an svg where there is no 3D; exactly `size` px square. */
	node: HTMLElement | SVGElement;
	/** Where its chain is fixed, as a part of the square. */
	hook: { x: number; y: number };
	/** Its top, as a part of the square from its middle. */
	top: number;
	turn(angle: number): void;
	/** 0 today to 1 the last month: the light goes from noon to gold. */
	sun(hour: number): void;
	night(on: boolean): void;
	size(px: number): void;
	free(): void;
}

/* ---------- the row of islands over the range: sky/Sky.svelte ---------- */

export interface SkyIsle extends DebtLook {
	id: string;
	name: string;
	/** Under the name on the front one's plate: "ends Oct 2045", "no end date on record". */
	say: string;
	/** The month it ends; null hangs on no chain and stands furthest right. */
	end: MonthNo | null;
}
export interface SkyProps {
	/** In the order they end. */
	isles: readonly SkyIsle[];
	/** $bindable: the one in front. */
	front: string;
	/** Come nearer to one: the others stand back. */
	near?: string | null;
	/** The month walked to: a loan whose end is behind it has been let go. */
	at: MonthNo;
	/** The range under it, from Ridge's `onframe`; it is placed again whenever this changes. */
	view: RidgeView | null;
	hidden: boolean;
	pad?: { top: number; right: number; bottom: number; left: number };
	/** Its name and `say` on a plate under the front one. */
	plate?: boolean;
	/** A swipe, an arrow or a key brought another to the front. */
	onfront?: (id: string) => void;
	/** The front one was pressed. */
	onpress?: (id: string) => void;
}
