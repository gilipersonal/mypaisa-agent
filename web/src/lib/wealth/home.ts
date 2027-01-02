/** Home, pick a month (MA-477, docs/backend/home-month-design.md §2): the api's document as the door reads it. The api
 * works out every figure, share, place and sentence; the door draws them and adds nothing up. A share or a place is 0 to
 * 1, and `atMonth` points into `HomeMonths.months`. Types only: no framework, no Intl. */
import type { Change } from './change.ts';
import type { Bit } from './curve.ts';
import type { Isles } from './isles.ts';
import type { DisplayCurrency, Fig, ViewOption } from './overview.ts';
import type { ChartTick } from './records.ts';
import type { AssetWhat, DebtPicWhat, WhatForm } from './what.ts';

export type KindTone = 'c1' | 'c2' | 'c3' | 'c4' | 'c5';

export interface TotalFig {
	currency: DisplayCurrency;
	fig: Fig;
	/** "£1 = ₹110.18"; left out for the pound. */
	rate?: string;
}

export interface Stat {
	id: 'ready' | 'maturity' | 'to_come';
	label: string;
	note: string;
	fig: Fig;
	/** MA-492: on what is still to come, by when. */
	change?: Change;
}

export interface Total {
	label: string;
	/** Said beside the total while a month ahead is picked. */
	kept: string;
	figs: TotalFig[];
	stats: Stat[];
}

export interface HomeMonthRead {
	/** "Today", then "Jan 2027". */
	label: string;
	owed: Fig;
	net: Fig;
	/** How high the line stands. */
	up: number;
	/** What is owed against what is owned, held to 1, and in words; a viewer's copy has none of the three. */
	owedShare?: number;
	owedPct?: string;
	oursPct?: string;
	/** MA-492: how far each has come from today; today's own say what is on its way, at the last month. */
	owedChange?: Change;
	netChange?: Change;
}

export interface HomeLine {
	xs: ChartTick[];
	ys: ChartTick[];
	/** The part with no end worked out, how high it stands, and the words after its figure. */
	flat?: Fig;
	flatUp: number;
	flatText?: string;
	clearText: string;
	clearShort: string;
}

export interface HomeLoan {
	id: string;
	name: string;
	short: string;
	href: string;
	payment?: Fig;
	/** Said in place of a payment. */
	stays?: string;
	ends: string;
	endLabel?: string;
	/** The month it is paid off; left out for one that stays as it is. */
	atMonth?: number;
	/** From today to the month before it is paid off; past its end, it is paid off. */
	left: { fig: Fig; share: number; change?: Change }[];
	/** MA-492: all of it paid off, from `atMonth` on. */
	cleared?: Change;
	/** Its part of what is owed today, 0 to 1 (MA-484); a viewer's copy has none. */
	part?: number;
	/** MA-503: what it is, which its picture shows; its country, "GB" or "IN"; and a variation of the picture. */
	what?: DebtPicWhat;
	where?: string;
	form?: WhatForm;
	/** MA-504: its part of today's monthly payments, 0 to 1; whose it is; and its part of what is owed, in words. */
	pays?: number;
	whose?: string;
	partPct?: string;
}

export interface Payout {
	id: string;
	name: string;
	href: string;
	gets: Fig;
	note?: string;
	whose: string;
	/** The day in words: "12 Mar 2027", or "Was due 12 Dec 2026". */
	day: string;
	atMonth?: number;
	/** It and every one above it. */
	soFar: Fig;
	/** The day itself, "2027-03-12", and how many days off it is from the household's today: under 0 once it has gone by. */
	on: string;
	days: number;
	/** "in 11 weeks", "tomorrow", "today" or "was due". */
	wait: string;
	/** The part of the name that leads its row, what it is in words ("1 yr deposit"), and the account's last digits
	 * ("…2041"). */
	place: string;
	term?: string;
	digits?: string;
	/** MA-504: what is ready to spend once it has paid out; left out where the page cannot say. */
	ready?: Fig;
	/** MA-503: what it is, which its picture shows; its country, "GB" or "IN"; and a variation of the picture. */
	what?: AssetWhat;
	where?: string;
	form?: WhatForm;
	/** Its part of the listed ones together; a viewer's copy has none. */
	share?: number;
	story?: PayoutStory;
}

/** How a deposit came to its payout (MA-483): what was put in, what it earns by its day, and how far through its time it
 * is. Each part is left out when the record does not hold it, and `says` then says so in place of the sum. */
export interface PayoutStory {
	/** "6.6%". */
	rate?: string;
	put?: Fig;
	/** `put` and `earned` add up to the payout's `gets`. */
	earned?: Fig;
	/** The day it opened, "18 Mar 2026". */
	opened?: string;
	/** Today's place between the day it opened and the day it pays, 0 to 1: time, so it stays with amounts hidden. */
	gone?: number;
	says?: string;
}

/** The payouts of one day added up (MA-483), when every one of them is a sum of what was put in and what it earned. */
export interface PaidTogether {
	on: string;
	gets: Fig;
	story: PayoutStory;
}

export interface Payouts {
	/** The days two or more of the listed ones share; left out when there are none. */
	together?: PaidTogether[];
	/** The next ones, whole days of them: none is split between these and the rest. */
	items: Payout[];
	total: Fig;
	/** MA-504: every later one this reader could open, in order, as `items` are: at the view's share, in the page's currency
	 * and masked as they are. A viewer is sent none of a member who does not share their detail. Left out by an api that
	 * does not send them yet. */
	rest?: Payout[];
	/** How many come later in all: more than are in `rest` where some belong to members who do not share their detail. */
	more: number;
}

export interface Slice {
	/** The pick a tap on it makes: "kind:property". */
	id: string;
	label: string;
	tone: KindTone;
	fig: Fig;
	share: number;
	pct: string;
	/** MA-504: on a member's or a country's pick, its part of everyone's of that kind. */
	of?: number;
}

export interface Bar {
	/** The pick a tap on it makes: "member:akash", "country:GB". */
	id: string;
	label: string;
	fig: Fig;
	share: number;
	pct: string;
}

export interface OwnedRow {
	id: string;
	name: string;
	tone: KindTone;
	note: string;
	fig: Fig;
	href: string;
	/** MA-503: what it is, which its picture shows; its country, "GB" or "IN"; and a variation of the picture. */
	what?: AssetWhat;
	where?: string;
	form?: WhatForm;
	/** MA-503: for a home being built alone, how much of its loan is drawn, 0 to 1. A viewer is not sent it. */
	drawn?: number;
	/** MA-504: how wide its picture stands beside the largest's, 0 to 1: the area is its value. */
	side?: number;
}

export interface HomePick {
	/** "all", "kind:<class>", "member:<id>" or "country:<code>". */
	id: string;
	own: { title: string; fig: Fig; note: string; link: string; href: string; kinds: Slice[] };
	whose: { sub: string; subFig?: Fig; members: Bar[]; countries: Bar[] };
	largest: { title: string; rows: OwnedRow[] };
}

export interface HomeMonths {
	total: Total;
	owedLabel: string;
	netLabel: string;
	/** [0] is today. */
	months: HomeMonthRead[];
	debt: 'falls' | 'stays' | 'none';
	line?: HomeLine;
	staysText?: string;
	noneText?: string;
	loans: HomeLoan[];
	payouts?: Payouts;
	/** [0] is "all"; empty when nothing is owned. */
	picks: HomePick[];
	/** MA-497: what is owned as islands and what is owed as stones; left out when there is neither. */
	isles?: Isles;
	/** MA-504: the home being paid for, as the picture draws it; left out when nothing is owned. */
	house?: HomeHouse;
	/** MA-504: what goes out a month from today on, as each loan ends; left out with nothing to pay. */
	outgoing?: Outgoing;
}

/** The home being paid for (MA-504): how wide the cloth of what is owed hangs, and how tall each loan's part of it is at
 * its full size. A loan's height at a month is its `tall` times that month's `left[].share`. */
export interface HomeHouse {
	wide: number;
	loans: { id: string; tall: number }[];
	/** Amounts are hidden from this reader: every part is drawn the same. */
	even?: true;
}

export interface Outgoing {
	/** [0] is today; one more wherever the figure changes. */
	steps: OutgoingStep[];
	/** What of today's is interest. */
	interest?: Fig;
}
export interface OutgoingStep {
	atMonth: number;
	fig: Fig;
	/** "£240 less than today". */
	says?: Bit[];
	/** Nothing is left to pay, for nothing is owed by then. A step of nothing without it is money still owed, with no
	 * payment on record for it. */
	none?: true;
}

/** GET /v1/home. `page` is left out for a household with no records; `masked` is true when the api masked it. */
export interface Home {
	empty: boolean;
	head: string;
	view: string;
	views: ViewOption[];
	currency: DisplayCurrency;
	rate: string;
	foot: string;
	page?: HomeMonths;
	masked?: true;
}
