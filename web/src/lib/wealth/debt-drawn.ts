/** MA-496: what the drawings of Debts are drawn from, the field `drawn` on the page's document and on a debt's sheet
 * (docs/backend/debts-page-design.md). The api works out every length, year and sentence; a page only places them. A look
 * reads nothing else of a debt's, and neither look ever divides or adds money. */
import type { Bit } from './curve.ts';
import type { Fig } from './overview.ts';
import type { PartTone } from './records.ts';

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
	size: Y;
	was?: Y;
	/** lefts[i] is what is left after runoff.months[i], to the month it ends (that value is 0). A debt that never ends has one for every month. */
	lefts?: Y[];
	end: DebtEnd;
	/** The index in runoff.months of the month it ends. */
	at?: number;
	pay?: { fig: Fig; own?: Fig; interestOnly?: boolean };
	next?: { day: Day; what: string }; // comingUp's row with the same id has the amount and note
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
	debts: DebtOnPage[];
	ends?: MonthEnds[];
	loans: number;
	rail?: { fig: Fig; y: Y };
	rateNote?: string;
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
export interface LoanMonth {
	month: Month;
	label: string;
	left: Fig;
	leftY: Y;
	planY?: Y;
	below?: Fig;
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
	toCome: number;
	years?: LoanYear[];
	months?: LoanMonth[];
	planEnd?: { month: Month; label: string };
	marks?: { id: string; day: Day }[]; // the id of a row in the `events` section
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
	beingBuilt?: boolean;
	end: DebtEnd;
	draw: LoanDraw | CardDraw;
}
