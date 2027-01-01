/** An asset's page as one picture with everything round it (MA-489, option 1a, picked 27 Dec 2026), as the backend sends it
 * (`domain/pictures.py`, which this file repeats). The door works nothing out: an amount is a `Fig`, or a `Bit` in a
 * sentence; a length is 0 to 1 of the drawing's own scale, which starts at nothing; a day is its ISO date with its words
 * beside it. A part of the drawing, the figures it lights and the sentence it shows are joined by a key, the words each
 * drawing names; `owner:<n>`, `value:<n>`, `step:<n>`, `year:<n>`, `day:<n>`, `month:<n>` and `ask:<n>` count from 0 in
 * the order their own list gives them. Types only: no framework, no Intl. */
import type { Change } from './change.ts';
import type { Bit, PaymentWay } from './curve.ts';
import type { Fig } from './overview.ts';
import type { RecordEdit, RowSource } from './records.ts';
import type { GapAsk } from './trail.ts';

/** The sentence shown while the part `key` is lit. `apart` when it sets what is owned against what is owed. */
export interface PicSay {
	key: string;
	text: Bit[];
	apart?: boolean;
	/** What may still be said with amounts hidden, in place of an `apart` sentence. */
	quiet?: Bit[];
}

/** A figure round the picture: `fig`, `text` or `change`, exactly one, and `sub`, a few words under it. `lights`
 * are the keys it lights, the first when it is pressed. `counts` marks a text that is a number of shares or units,
 * which goes with the amounts since a price is public; `rate` a rate, which stays readable; `drawn` what the
 * picture already says, so a phone leaves it out; `apart` as a sentence's. `edit` is its pencil, `source` the kept
 * file it came from, and `href` where its own page is. */
export interface PicFact {
	id: string;
	label: string;
	fig?: Fig;
	text?: string;
	change?: Change;
	sub?: Bit[];
	lights?: string[];
	counts?: boolean;
	rate?: boolean;
	drawn?: boolean;
	apart?: boolean;
	edit?: RecordEdit;
	source?: RowSource;
	href?: string;
}

/** One figure of the sum under the picture, and the sign after it; the last has none, and the one before it "=". */
export interface PicSum {
	key: string;
	label: string;
	fig: Fig;
	sign?: '+' | '−' | '=';
}

/** Something to know about the record that no figure says ("When it matures"), opened from the foot of the page. */
export interface PicNote {
	label: string;
	title: string;
	text: Bit[];
}

/** An owner's part of the record: `share` is of its value. */
export interface PicOwner {
	name: string;
	share: number;
	fig: Fig;
}

/** A flat being built: part owned, part the bank's. `drawn` is how much of the loan sanctioned has been drawn, and
 * `months` how many are left to `handover`. A What if tries (its value, what of it is owned). Keys: own loan drawn
 * each owner:<n> handover done value. */
export interface FlatDraw {
	kind: 'flat';
	owned?: number;
	owed?: number;
	owners: PicOwner[];
	drawn?: number;
	handover?: string;
	months?: number;
	done?: Fig;
}

/** A value on record, its height against the largest, and whether it is what was paid for it. */
export interface PicValue {
	day: string;
	label: string;
	fig: Fig;
	y: number;
	bought?: boolean;
}

/** A finished home: the lender's part of it, each owner's, and every value on record, oldest first. `due` is when
 * it is next to be valued. A What if tries (its value, what of it is owned). Keys: own loan each owner:<n> bought
 * gain value value:<n>. */
export interface HomeDraw {
	kind: 'home';
	owned?: number;
	owed?: number;
	/** How high all that was put in stands, when it is more than the price. */
	putY?: number;
	owners: PicOwner[];
	values: PicValue[];
	due?: string;
}

/** A record with one figure: its part of `of` ("the cash the household can use now"), which `count` records add up
 * to, and what is in the others. `taken` is the day of the figure. `pieces` name what is not on record yet, a
 * missing piece each, one for each of the picture's `asks`. Keys: share rest each owner:<n> age access from whose
 * ask:<n>. */
export interface SliceDraw {
	kind: 'slice';
	share: number;
	of: string;
	total: Fig;
	count: number;
	others?: Fig;
	owners: PicOwner[];
	taken?: string;
	takenLabel?: string;
	pieces?: string[];
}

/** A quarter: the interest it adds, what the deposit is then worth, and that against its value at maturity. */
export interface PicStep {
	day: string;
	label: string;
	added: Fig;
	value: Fig;
	y: number;
	done?: boolean;
}

/** A deposit that compounds: what was put in, a step a quarter, and a flight of stairs a year (`years`, each with
 * the interest it adds). `gone` and `days` are its days so far and in all. Keys: in interest land sofar days whose
 * step:<n> year:<n>. */
export interface StepsDraw {
	kind: 'steps';
	putY?: number;
	steps: PicStep[];
	years?: Fig[];
	gone: number;
	days: number;
}

/** A day that matters. `what` tells a payout, a premium, a year's interest going in, a year passed, and the last. */
export interface PicDay {
	day: string;
	label: string;
	what: 'payout' | 'premium' | 'credit' | 'year' | 'end';
	done?: boolean;
}

/** An MIS: a calendar leaf a payout, torn off once it is paid. `next` is its place in `leaves`. Keys: paid come all
 * month next back in whose year:<n>, twelve payouts a year from the first. */
export interface PayoutsDraw {
	kind: 'payouts';
	leaves: PicDay[];
	paid: number;
	next?: number;
}

/** A policy, a PPF or a certificate: today's value, the sum assured and what it pays at maturity on one scale, and
 * the days between. `since` is how many months ago it matured; `counted` whether it is still in the totals. Keys:
 * now cover end premiums rate open in whose day:<n>; once it has matured, end out where whose. */
export interface TermDraw {
	kind: 'term';
	scheme: 'endowment' | 'ulip' | 'ppf' | 'certificate' | 'other';
	nowY?: number;
	coverY?: number;
	endY?: number;
	days?: PicDay[];
	since?: number;
	counted: boolean;
	/** Today's value is, on its record, what giving it up pays. */
	givenUp?: boolean;
}

/** Shares or units held at a price: as wide as the number and as tall as the price. `put_y` is the price paid on
 * the same scale, `up` whether today's is over it. A What if tries (the price, the price paid). Keys: put gain
 * value price whose. */
export interface HoldingDraw {
	kind: 'holding';
	held: string;
	noun: string;
	price: Fig;
	priceY?: number;
	put?: Fig;
	putY?: number;
	up?: boolean;
}

/** A month of a plan: what has gone in by then and what it is worth, both on one scale. */
export interface PicMonth {
	day: string;
	label: string;
	paidIn: Fig;
	worth: Fig;
	inY: number;
	y: number;
}

/** A fund bought every month: a step a payment, and the line of what they are worth. A What if tries (what it is
 * worth, what went in). Keys: put gain value whose month:<n>. */
export interface PlanDraw {
	kind: 'plan';
	months: PicMonth[];
	count: number;
}

/** A column at a graph's end, on the graph's own scale: from `low` to `high`. */
export interface GraphCol {
	key: 'then' | 'in' | 'out' | 'gain' | 'now';
	label: string;
	fig: Fig;
	good?: boolean;
	low: number;
	high: number;
}

/** The columns for one range of the graph, at its newest point, or at `day`, a point in it. */
export interface GraphRead {
	range: string;
	day?: string;
	cols: GraphCol[];
}

/** What a year added, and that against the year that added most. */
export interface GraphYear {
	label: string;
	change: Change;
	y: number;
}

/** The graph an account or a pension already leads with (its `curve` or `grew` section), and the columns at its
 * end. `says` holds one `rest:<range>` for each range that can be drawn, shown while it is chosen, and one
 * `at:<day>` for each point. A What if tries, on a scale that reaches the slider's highest: for an account (what
 * went in, that less what came out, the balance); for a pension (today's value, the value supposed); and last, what
 * the "all" range's own places are multiplied by to stand on it. Keys: then in out gain now payments balances
 * values years growth later. */
export interface GraphDraw {
	kind: 'graph';
	of: 'account' | 'pension';
	reads: GraphRead[];
	years?: GraphYear[];
}

/** `rest` is the sentence while nothing is lit, and `event` the key that the newest event lights. `today` is the
 * household's day, which every drawing counts from. `quiet` stands in for `rest` with amounts hidden, sent only where
 * `rest` gives a share or sets what is owned against what is owed. */
export interface Picture {
	today: string;
	rest: Bit[];
	quiet?: Bit[];
	says?: PicSay[];
	facts?: PicFact[];
	sums?: PicSum[];
	asks?: GapAsk[];
	notes?: PicNote[];
	event?: string;
	draw?: Drawing;
	/** MA-501: the record through time, which its island turns through; left out where nothing is on record. */
	time?: Timeline;
}

/** The island through time (MA-501): the dated facts of a record, in order, and nothing between two of them. */
export interface Timeline {
	shows: 'owed' | 'gain' | 'coins' | 'term' | 'plain';
	/** The stop it opens on, and today's place along the ruler. */
	here: number;
	today: number;
	stops: TimeStop[];
	flows?: { day: string; at: number; way: PaymentWay }[];
	/** Its part of what is owned, in the ruler's place where there is one stop only. */
	share?: SliceDraw;
}
export type TimeMark =
	| 'bought'
	| 'value'
	| 'opened'
	| 'interest'
	| 'payout'
	| 'premium'
	| 'credit'
	| 'year'
	| 'payment'
	| 'balance'
	| 'price'
	| 'handover'
	| 'unlock'
	| 'end';
export interface TimeStop {
	id: string;
	mark: TimeMark;
	name: string;
	label: string;
	short: string;
	day?: string;
	done?: boolean;
	/** Left out when that day has no figure on record. */
	fig?: Fig;
	about?: boolean;
	text: Bit[];
	quiet?: Bit[];
	pairs?: TimePair[];
	/** Along the ruler, by days. */
	at: number;
	/** The figure against the largest of every stop and try, from zero. */
	size?: number;
	/** What is owed, or what was put in, against the figure. */
	line?: number;
	/** How much of the term is behind it. */
	gone?: number;
	/** The keys of the facts and sentences it lights. */
	lights?: string[];
}
export interface TimePair {
	key: string;
	label: string;
	fig?: Fig;
	text?: string;
	tone?: 'own' | 'owed' | 'in' | 'grew' | 'up' | 'down';
	apart?: boolean;
}

export type Drawing =
	FlatDraw | HomeDraw | SliceDraw | StepsDraw | PayoutsDraw | TermDraw | HoldingDraw | PlanDraw | GraphDraw;
