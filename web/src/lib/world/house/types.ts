/** The home being paid for (MA-504, h1, picked by the owner on 1 Jan 2027): what Home hands its picture and what it gets back.
 * The front of the house, from the ground to its cornice, is everything owned, and each kind is a storey as high as its
 * share. The cloth in the scaffolding is what is owed: it always hangs as wide, so only its height falls as the months go
 * by, each loan its own shade. What is not under cloth is ours, and only there are the windows lit. The roof, the crane
 * and the street measure nothing. Every share and height is the api's (`HomeMonths.house` and its picks); nothing here is
 * an amount. Types only, and the one place they are written. */
import type { KindTone } from '#lib/wealth/home.ts';
import type { IsleKind, Spot, WorldPad } from '../types.ts';

export type KindId = IsleKind;
export type { KindTone, Spot, WorldPad };

export interface HousePart {
	id: KindId;
	tone: KindTone;
	label: string;
	/** Its part of everything owned, 0 to 1. */
	share: number;
}

export interface HouseLoan {
	id: string;
	/** How high its cloth stands today, as a part of the house's height: `HomeHouse.loans[].tall`. */
	tall: number;
	/** How much of that is left at each month from today, 1 for all of it: `HomeLoan.left[].share`. */
	left: readonly number[];
	/** The month it is paid off; left out for one that stays. */
	end?: number;
}

export interface HouseData {
	/** How many months there are, today included. */
	months: number;
	/** How wide the cloth hangs, as a part of the front: `HomeHouse.wide`. */
	wide: number;
	/** The ground storey first; empty when nothing is owned, and the plot waits. */
	parts: readonly HousePart[];
	loans: readonly HouseLoan[];
}

export interface HouseOptions {
	host: HTMLElement;
	night: boolean;
	/** Reduce Motion: every move is there at once. Read each time, so a change of the setting is followed. */
	readonly calm: boolean;
	/** Amounts are hidden: every storey and every loan is as high as the next, and a loan goes on its day. */
	even: boolean;
	data: HouseData;
	/** The room the page's own things take, which the house keeps clear of. */
	pad?: Partial<WorldPad>;
}

export interface HouseEvents {
	/** Something stands there: said once, or at once to who asks later. */
	ready: undefined;
	/** After each drawn frame: boards are placed here. */
	frame: undefined;
	/** The colour at the very top of the sky, as css. */
	sky: string;
	/** The cloth was pulled to this month; the picture is there already. */
	month: number;
	/** A kind's id, a loan's id, `owed` (the plot of a house with nothing owned yet) or `end` (the roof). */
	press: string;
}

/** What `at` and `nudge` are asked for: a `KindId`, a loan's id, or one of these. */
export type HousePlace = 'ours' | 'owed' | 'owned' | 'end';

export interface House {
	/** True while it is drawn in 3D. */
	readonly real: boolean;
	readonly sky: string;
	month(at: number, ms?: number): void;
	/** One member's or one country's part of each kind, 0 to 1 (`HomeSlice.of`); a kind left out is none of theirs. */
	part(of: Partial<Record<KindId, number>> | null, ms?: number): void;
	hide(even: boolean): void;
	pad(p: Partial<WorldPad>, ms?: number): void;
	fit(): void;
	/** The sum put up in the order it is read: the storeys, the lights, then the cloth and the crane. */
	arrive(): void;
	/** Where something is, in px of the host; `seen` is false for what is not there. */
	at(name: string): Spot;
	/** A storey steps forward, or the cloth does, and goes back. */
	nudge(name: string): void;
	/** Answers how to stop listening. */
	on<K extends keyof HouseEvents>(event: K, f: (said: HouseEvents[K]) => void): () => void;
	free(): void;
}
