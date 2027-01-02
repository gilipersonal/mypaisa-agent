/** The turning islands of Home and Assets (MA-497, docs/backend/isles-design.md): what is owned as five islands with its
 * records standing on them, and what is owed as stones. One field, `isles`, on both documents. The api works out every
 * figure, share and length; the door draws them and adds nothing up. A length is an area from 0 to 1 on a scale the api
 * names, and a viewer's copy has none that gives an amount away: `even` says every one is then the same. Types only: no
 * framework, no Intl. */
import type { Change } from './change.ts';
import type { Fig } from './overview.ts';
import type { KindId } from './records.ts';
import type { LiquidityId, Tags } from './tags.ts';
import type { AssetWhat, WhatForm } from './what.ts';

export interface IsleThing {
	/** The record's id; its row in Assets' `groups` has the same. */
	id: string;
	name: string;
	/** What its label on the picture says: "Flat, Pune", or a deposit's day, "9 Apr 2028". */
	short: string;
	href: string;
	fig: Fig;
	alt?: Fig;
	/** "Joint · UK". */
	note: string;
	/** Its part of the largest on its island. */
	part: number;
	/** How much of it rose, and how much it fell by, against what it is; left out where that is not known. */
	up?: number;
	down?: number;
	/** False for a home still being built. */
	built?: boolean;
	/** For a home being built alone: how much of its loan is drawn, 0 to 1. A viewer is not sent it. */
	drawn?: number;
	pays?: string;
	/** How far through its term it is: time, so it stays with amounts hidden. */
	gone?: number;
	locked?: boolean;
	tags?: Tags;
	change?: Change;
	/** The members and the country it counts for: "akash", "GB". */
	who: string[];
	where: string;
	/** MA-503: what it is, which its picture shows, and a variation of the picture. */
	what?: AssetWhat;
	form?: WhatForm;
	/** MA-502: the bank, provider or broker it is with. */
	held?: string;
	/** MA-502: when a home being built is handed over, "2028" or "2028-03". */
	handover?: string;
}

/** MA-502: one finer type on an island, as the search offers it: how many there are and what they come to. */
export interface IsleType {
	what: AssetWhat;
	count: number;
	fig: Fig;
}

/** A part of one island: a member's, a country's, or what is as soon to be money. */
export interface IslePart {
	/** "akash", "GB", or a liquidity word. */
	id: string;
	label: string;
	fig: Fig;
	/** Its part of the island. */
	share: number;
	count: number;
}

export interface Isle {
	id: KindId;
	tone: 'c1' | 'c2' | 'c3' | 'c4' | 'c5';
	label: string;
	/** "5 homes", "1 home". */
	count: string;
	fig: Fig;
	alt?: Fig;
	/** "£655k": what the row of five says. */
	brief: string;
	/** "55.6% of what we own"; a viewer's copy says it too, as the list's `shareText` does. */
	pct: string;
	/** Its area on the one scale of islands and stones. */
	part: number;
	/** What it rose by and what it fell by, each only when there is one. */
	changes: Change[];
	who: IslePart[];
	where: IslePart[];
	soon: (IslePart & { id: LiquidityId })[];
	href: string;
	/** Largest first, every record. */
	things: IsleThing[];
	/** MA-502: its finer types, largest first; in a viewer's copy, in the order of the words. */
	types?: IsleType[];
}

export interface IsleStone {
	/** The loan's id, as in Home's `loans`. */
	id: string;
	name: string;
	/** "Mortgage", "Park Road". */
	short: string;
	href: string;
	fig: Fig;
	/** Its area today on the islands' scale; what is left at a month is this times that month's `left[].share`. */
	part: number;
	/** The island it hangs under: a loan that bought a home hangs under Property. */
	on?: KindId;
	/** How much of what was borrowed is repaid. */
	repaid?: number;
}

/** A member's or a country's part of everything, split across the islands. */
export interface IslesOf {
	id: string;
	label: string;
	fig: Fig;
	alt?: Fig;
	pct: string;
	/** Against the largest of its list. */
	share: number;
	count: string;
	/** Its part of itself in each kind, in ring order; and its part of that island, which is how much of the island stays. */
	kinds: { id: KindId; share: number; ofIsle: number; fig: Fig; brief: string }[];
}

export interface Isles {
	/** Amounts are hidden from this reader: every island, thing and stone is drawn the same size. */
	even?: true;
	/** MA-502: the household's day, "2026-12-02", which "this year" goes by and not this device's. */
	today?: string;
	/** In ring order; a kind with nothing is left out. */
	kinds: Isle[];
	/** Largest first. Assets leaves them out. */
	stones?: IsleStone[];
	members: IslesOf[];
	places: IslesOf[];
}
