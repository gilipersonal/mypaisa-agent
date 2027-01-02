/** MA-496: what the drawings of Debts are drawn from, the field `drawn` on the page's document and on a debt's sheet
 * (docs/backend/debts-page-design.md). The api works out every length, month, year and sentence; a page only places them,
 * and never divides or adds money. A length is 0 to 1 of a scale the api names, to four places. */
import type { Bit } from './curve.ts';
import type { Fig } from './overview.ts';
import type { PartTone } from './records.ts';
import type { DebtPicWhat, WhatForm } from './what.ts';

export type Y = number;
/** 'YYYY-MM-DD'; a mark for a planned payoff may be 'YYYY-MM'. */
export type Day = string;
export type Month = string;
export type DebtThing = 'mortgage' | 'home_loan' | 'car_loan' | 'personal_loan' | 'bnpl' | 'credit_card' | 'other';

export interface DebtEnd {
	how: 'payments' | 'date' | 'payoff' | 'none' | 'revolving' | 'clear';
	say: Bit[];
	month?: Month;
	label?: string; // both, or neither: none, revolving and clear have no month
	recorded?: string; // the record's own end, only when it is another month
	lump?: Fig; // cleared at once that month, beyond its payment
	frees?: Fig; // a month
}

/* ---------- GET /v1/debts: DebtsPage.drawn ---------- */
export interface DebtOnPage {
	id: string;
	kind: DebtThing;
	title: string;
	by?: string;
	tone: PartTone;
	owners: string[];
	who: string;
	beingBuilt?: boolean;
	now: Fig;
	/** Owed now, and borrowed, on the page's one scale. */
	size: Y;
	was?: Y;
	/** Its part of all that is owed today: "69.9%". */
	pct?: string;
	/** What every debt after it in this list comes to, so that a page showing the first few can name the rest. */
	after?: Fig;
	/** Whose it is, part by part, where it is more than one member's; left out in a member's own view. */
	shares?: { id: string; part: Y }[];
	/** lefts[i] is what is left after runoff.months[i], to the month it ends (that value is 0). A debt that never ends has one for every month. */
	lefts?: Y[];
	end: DebtEnd;
	/** The index in runoff.months of the month it ends. */
	at?: number;
	pay?: { fig: Fig; own?: Fig; interestOnly?: boolean };
	next?: { day: Day; what: string }; // comingUp's row with the same id has the amount and note
	/** MA-503: what it is, which its picture shows; its country, "GB" or "IN"; and a variation of the picture. */
	what: DebtPicWhat;
	where: string;
	form?: WhatForm;
	/** MA-502: the lender, without what tells two of its loans apart. */
	held?: string;
}
/** MA-502: one finer type of debt, as the search offers it. */
export interface DebtType {
	what: DebtPicWhat;
	count: number;
	fig: Fig;
}
export interface MonthEnds {
	at: number;
	ids: string[];
	gone: number;
	frees?: Fig;
	lump?: Fig;
}
export interface DebtsDrawn {
	today: Day;
	/** Largest first; a card that owes nothing, last. */
	debts: DebtOnPage[];
	ends?: MonthEnds[];
	/** months[i] goes with runoff.months[i]: how much less is owed after it than today. */
	months?: { less: Fig }[];
	loans: number;
	rail?: { fig: Fig; y: Y };
	rateNote?: string;
	types?: DebtType[];
}

/* ---------- GET /v1/debts/{id}: RecordSheet.drawn ---------- */
export interface LoanYear {
	year: number;
	payments: number;
	made: number;
	paid: Fig;
	off: Fig;
	left: Fig;
	offY: Y;
	leftY: Y;
	interest?: Fig;
	interestY?: Y; // absent: no rate on record
	over?: Fig; // overpaid that year, already inside `off` and `paid`
}
/** One month of a loan, after its payment. */
export interface LoanMonth {
	month: Month;
	label: string;
	left: Fig;
	leftY: Y;
	planY?: Y;
	below?: Fig;
	/** By then, counted from `LoanDraw.since`: how many payments, what they come to, and what of it was interest and what
	 * came off the loan. As shown, `off` and `interest` make `paid`. The last two are left out where the terms do not tell
	 * them; `n` and `paid` can stand alone. */
	n?: number;
	paid?: Fig;
	interest?: Fig;
	off?: Fig;
	/** Still to pay after it: the interest, and that with what is left of the loan. As shown, `still` is their sum. */
	interestLeft?: Fig;
	still?: Fig;
	/** `LoanDraw.all` cut in four at that month; the four make 1. */
	cut?: { off: Y; interest: Y; interestLeft: Y; left: Y };
	/** MA-505: that month's own payment; left out when nothing is paid. */
	pay?: LoanPay;
}
/** One payment: what it came to, what of it came off the loan and what was interest, and what was paid beyond it. The two
 * lengths are against the loan's own largest regular payment. */
export interface LoanPay {
	fig: Fig;
	off?: Fig;
	interest?: Fig;
	over?: Fig;
	offY?: Y;
	interestY?: Y;
}
export interface LoanDraw {
	kind: 'loan';
	way: 'repays' | 'level' | 'open' | 'clear';
	top: Fig;
	topIs: 'borrowed' | 'sanctioned' | 'today'; // what 1 stands for
	leftY: Y;
	off?: Fig;
	undrawn?: Fig;
	soFar?: { payments: number; paid: Fig; interest: Fig };
	/** Payments to come. */
	toCome: number;
	/** Months until it ends, payments or none; left out with no end. */
	toGo?: number;
	/** What the months' `n`, `paid`, `interest` and `off` are counted from. */
	since?: 'first' | 'today';
	/** Everything paid from `since` to its end, loan and interest together. */
	all?: Fig;
	years?: LoanYear[];
	months?: LoanMonth[];
	planEnd?: { month: Month; label: string };
	marks?: { id: string; day: Day }[]; // the id of a row in the `events` section
	/** MA-505: what one course of the rock is of `top`. */
	course?: Y;
	/** The day the balance was read, and every dated balance on record where the payments are not known. */
	read?: Day;
	reads?: { day: Day; left: Fig; leftY: Y }[];
}
export interface CardDraw {
	kind: 'card';
	state: 'clear' | 'owed' | 'part' | 'credit' | 'none';
	say: Bit[];
	statement?: {
		day: Day;
		fig: Fig;
		due?: Day;
		days?: number;
		minimum?: Fig;
		minY?: Y;
		left?: Fig;
		leftY?: Y;
		paidDay?: Day;
	};
	next?: { day: Day; due?: Day; days?: number; late?: boolean };
}
export interface DebtDrawn {
	today: Day;
	kind: DebtThing;
	title: string;
	by?: string;
	tone: PartTone;
	who: string;
	on?: string;
	/** MA-505: the record `on` names, where a press leads; not there for a reader who cannot open that one. */
	onId?: string;
	beingBuilt?: boolean;
	end: DebtEnd;
	draw: LoanDraw | CardDraw;
	/** MA-503: what it is, which its picture shows; its country, "GB" or "IN"; and a variation of the picture. */
	what: DebtPicWhat;
	where: string;
	form?: WhatForm;
}
