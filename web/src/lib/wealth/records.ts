/** What the Assets and Debts pages show (MA-217, MA-214; board Web v4 · Assets and debts 1a): a list of the records,
 * grouped, beside a summary until a record is chosen, then that record on one sheet. Every amount is a decimal string
 * with its currency, formatted and hidden at the door; the door works out no figure. Words that carry an amount are
 * plain strings, hidden at the door by the amount they hold. Types only: no framework, no Intl. */
import type { DebtDrawn, DebtsDrawn } from './debt-drawn.ts';
import type { Change } from './change.ts';
import type { Bit, CurveSection, GainFig, PaymentWay } from './curve.ts';
import type { Isles } from './isles.ts';
import type { DisplayCurrency, Fig } from './overview.ts';
import type { GrewSection, IncomeSection, OneValueSection } from './pension.ts';
import type { Picture } from './picture.ts';
import type { Saved } from './projection.ts';
import type { TagPart, Tags, TagTotal } from './tags.ts';
import type { KindTrail, RowGain, RowPic, SheetTrail, Trail, TrailPart } from './trail.ts';
import type { AssetWhat, WhatForm } from './what.ts';

/** Home's five kinds, in Home's order (MA-359); a debt is a loan or a card. */
export type KindId = 'property' | 'pensions' | 'investments' | 'deposits' | 'cash';
export type GroupTone = 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'owed';

export type CountryFilter = 'all' | 'UK' | 'IN';
/** Any time, within a year, in one to five years, after five (the pensions' age), or no date at all. */
export type MaturesFilter = 'any' | 'year' | 'five' | 'later' | 'none';

export interface AssetFilters {
	kind: KindId | 'all';
	country: CountryFilter;
	matures: MaturesFilter;
}

export const NO_FILTERS: AssetFilters = { kind: 'all', country: 'all', matures: 'any' };

/** A chip: what a row or a record carries ("Valuation due Fri 30 Oct", "Liquid", "Locked until 57"). */
export interface RecChip {
	tone: 'pause' | 'add' | 'neutral' | 'liquid' | 'hold';
	/** A lucide icon's name: clock, check, circle-question-mark, droplet, repeat, lock, circle-check, calendar. */
	icon?: string;
	text: string;
	/** What it reads with amounts hidden, when hiding them would leave the chip saying less than nothing. */
	hidden?: string;
}

export interface ListRow {
	id: string;
	href: string;
	/** Two letters that stand for the record until it has an icon (MA-241). */
	lead: string;
	name: string;
	note: string;
	chip?: RecChip;
	/** In the record's own currency first; the head's currency beside it when they differ. */
	fig: Fig;
	alt?: Fig;
	/** A loan's progress: how much of what was borrowed is repaid. */
	repaid?: { share: number; text: string };
	/** MA-381: the ISO day it matures, for the order "Matures soonest". */
	when?: string;
	/** MA-381: the id of the period it matures in, on its kind's page of its own (`KindPeriod`). */
	period?: string;
	/** MA-217 (2c): the method chip, a mark beside the row's figure. */
	xirr?: XirrMark;
	/** MA-217: the rest line its group leaves when this row, past the first ones, is chosen and shown after them. */
	restIf?: GroupRest;
	/** MA-469: what it rose or fell by, its small picture, and its part of each step of the page's money trail. */
	gain?: RowGain;
	pic?: RowPic;
	moved?: TrailPart[];
	/** MA-484: its part of its kind's total, 0 to 1; a viewer's copy has none. */
	part?: number;
	/** MA-491: its two tags, and its note without the day or the age its tag already says. */
	tags?: Tags;
	about?: string;
	/** MA-492: what it rose or fell by. */
	change?: Change;
	/** MA-503: what it is, which its picture shows; its country, "GB" or "IN"; and a variation of the picture. */
	what?: AssetWhat;
	where?: string;
	form?: WhatForm;
}

/** MA-217 (2c): how an XIRR came. */
export type XirrMethod = 'xirr' | 'valuation_xirr' | 'default';

/** The method chip as a row wears it: a mark, never a button (the row is one link). */
export interface XirrMark {
	method: XirrMethod;
	/** "XIRR 6% · Default" */
	text: string;
	tone: 'neutral' | 'pause';
}

export interface WorkingRow {
	label: string;
	fig?: Fig;
	text?: string;
	years: string;
	strong?: boolean;
}

/** MA-462: a rate beside the one that fits: what the payments come to at it, its bar against the longest ("82.4%"), and
 * how far it misses the balance; `hidden` stands in the note's place while amounts are hidden. */
export interface WorkingTry {
	rate: string;
	fig: Fig;
	bar: string;
	note: Bit;
	hidden: string;
	fits?: boolean;
}

/** MA-467: the formula every payment goes through; `down` when the rate is a loss. */
export interface WorkingFormula {
	/** "Worth today", or "Worth then" for a balance read before today. */
	worth: string;
	down?: boolean;
}

/** MA-467: one payment put through the formula, each line following from those above it as they are written. */
export interface WorkingExample {
	/** Its button: "First", "Withdrawn", "Fee", "Newest". */
	name: string;
	way: PaymentWay;
	label: string;
	paid: Fig;
	on: string;
	/** Whose account it is in, when the rate is over several. */
	whose?: string;
	years: string;
	/** "1,267 days ÷ 365.25" */
	counted: string;
	sign: '+' | '−';
	rate: string;
	growth: string;
	worth: Fig;
	/** How much of the bar the payment is, "73.3%"; the rest is what the rate added or took. */
	kept: string;
	change?: Fig;
	up?: boolean;
	note?: string;
}

/** MA-462: one step of the working. */
export interface WorkingStep {
	title: string;
	text: Bit[];
	/** What this step needs is not on record. */
	missing?: boolean;
	/** A payment whose amount was estimated, named. */
	estimate?: Bit[];
	tries?: WorkingTry[];
	formula?: WorkingFormula;
	examples?: WorkingExample[];
}

/** MA-463: where a figure came from: the kept file that gave it (`file` and its number `n`, absent when the reader may
 * not open it), typed in, or an estimate; `changed` when it was corrected after the file was tied to it. */
export interface RowSource {
	kind: 'file' | 'typed' | 'estimate';
	file?: string;
	n?: number;
	/** MA-466: a detail's name among what the file gave (`rate`), whose line the file opens at. */
	mark?: string;
	changed?: true;
}

/** MA-464: one payment of a record's whole history: `day` as the list writes it under its year, `on` with the year. */
export interface HistoryRow {
	id: string;
	day: string;
	on: string;
	what: string;
	fig: Fig;
	/** What a payment was; absent for a payout. */
	way?: PaymentWay;
	source?: RowSource;
	/** An admin's two pencils. */
	edits?: { amount: RecordEdit; day: RecordEdit };
}

/** MA-464: a record's whole history, newest first, opened over the page by the button that says `open`. `worked` is what
 * the rows were worked out from when none was read one by one (a deposit's payouts, a loan's payments). */
export interface History {
	open: string;
	title: string;
	sub: Bit[];
	years: { label: string; said: Bit[]; rows: HistoryRow[] }[];
	worked?: { title: string; text: Bit[]; source?: RowSource };
	foot: Bit[];
}

/** MA-463: one figure a file gave, and where it is read on the photo, parts of its height. `id` is its history row's. */
export interface GaveMark {
	id: string;
	label: string;
	fig?: Fig;
	text?: string;
	top?: number;
	height?: number;
}

/** MA-462: a payment, how long it was in ("3 yr 6 mo") and what it comes to at the rate. */
export interface WorkingPayment {
	day: string;
	/** Its colour and its mark. */
	way: PaymentWay;
	/** "withdrawn", or "fee, withdrawn". */
	what?: string;
	estimate?: boolean;
	span: string;
	paid: Fig;
	worth: Fig;
	source?: RowSource;
}

export interface WorkingPayments {
	/** "Check it: all 43 payments" */
	label: string;
	heads: readonly [string, string, string, string];
	rows: WorkingPayment[];
	total: { label: string; paid: Fig; worth: Fig };
}

/** What the chip's popover (a sheet on a phone) shows: every word the backend's. */
export interface XirrWorking {
	title: string;
	/** A pension's opening line, or why there is no XIRR; a return from payments opens with `lead`. */
	intro?: string;
	/** MA-462: what the rate means, in one sentence. */
	lead?: Bit[];
	/** MA-462: how the rate was reached, or which part of the sum is not on record. */
	steps?: WorkingStep[];
	/** MA-462: every payment, none folded away, down to a total that is the balance. */
	payments?: WorkingPayments;
	/** The table's three heads: "Date and valuation", "Amount", "Years". */
	heads?: readonly [string, string, string];
	rows: WorkingRow[];
	solve: string[];
	note?: string;
	/** An admin's: opens the chat on the record with `ask`. */
	offer?: { label: string; note: string; ask: string };
	/** A member who is not an admin: "Only an admin adds pay-ins or valuations; ask one in the chat." */
	lock?: string;
}

/** The method chip on the record: the button that opens its working. */
export interface XirrChip extends XirrMark {
	working: XirrWorking;
}

/** The summary card "How each XIRR is worked out". */
export interface XirrMethods {
	title: string;
	aside: string;
	rows: { method: XirrMethod; label: string; count: string; note: string }[];
	foot?: string;
}

/** MA-381: an opened group's line for the rows after its first ones: "The other 26 deposits" and what they hold. */
export interface GroupRest {
	label: string;
	total: Fig;
	/** MA-484: their part of the kind's total, 0 to 1; a viewer's copy has none. */
	part?: number;
}

/** MA-381: one period a kind's records mature in ("Jan to Mar 2027"), on the kind's page of its own. */
export interface KindPeriod {
	id: string;
	/** The group card's heading: "This month, December 2026". */
	label: string;
	/** The summary's line: "Dec 2026". */
	short: string;
	count: number;
	total: Fig;
	/** Of the kind's total, 0 to 1. */
	share: number;
}

/** MA-381: a line of Needs a look: what to look at first, and the way to it. */
export interface LookRow {
	id: string;
	icon: string;
	title: string;
	note: string;
	/** Where it leads: a record's own page, or a kind's page of its own. */
	to: RecordTo | KindTo;
}

/** Where a press leads: a record's own sheet, a kind's page of its own, or a member's view of the page (MA-446). */
export interface RecordTo {
	record: string;
}
export interface KindTo {
	kind: string;
}
export interface ViewTo {
	view: string;
}

/* ---------- MA-446 (option A): the card at the top of Assets and Debts, a bar of the whole split by a switch ---------- */

/** A part's colour: the house chart tokens in their fixed order, or the quiet ink of what is owed. */
export type PartTone = GroupTone;

/** A line of a part's panel: `label`, then its `fig` (and `alt`, the same in the other currency) or `text` in its place;
 * `note` the line under the label; `to` the record it opens. In a `fact` list the lines are read together ("Akash
 * £325,719, Mashu £325,719"); in a `rows` list each is a row of its own. */
export interface PartLine {
	label: string;
	fig?: Fig;
	alt?: Fig;
	text?: string;
	note?: string;
	to?: RecordTo;
}

/** What a part holds: one labelled fact ("Whose", "Where", "Payment") or rows under a heading ("Largest first"). */
export interface PartList {
	title: string;
	kind: 'fact' | 'rows';
	lines: PartLine[];
}

/** One part of the bar: a kind, an owner, a loan or a member. */
export interface ChartPart {
	id: string;
	label: string;
	/** The line under its name in the list: "5 homes", "£1,456 a month · ends Oct 2045". */
	sub: string;
	/** The line beside its name in the panel: "5 homes · of what we own", "UK · mortgage". */
	head: string;
	tone: PartTone;
	/** In the page's currency. */
	fig: Fig;
	/** In rupees, or in pounds when the page is in rupees. */
	alt?: Fig;
	/** Of the whole, 0 to 1: the part's length on the bar. */
	share: number;
	/** As a row writes it: "55.6%", "under 0.1%". */
	shareText: string;
	lists: PartList[];
	/** Where a second tap, or its one button, goes; absent when the reader has nowhere to go. */
	to?: KindTo | ViewTo | RecordTo;
	/** Its button: "Open Property", "Open the loan", "See Akash’s view". */
	open?: string;
}

/** One way to split the whole: Kind or Owner on Assets, Loan or Member on Debts. */
export interface PartSwitch {
	id: 'kind' | 'owner' | 'loan' | 'member';
	label: string;
	/** The card's first sentence: "£1,178,527, by kind." */
	line: string;
	/** The same with amounts hidden: "What we own, by kind." */
	hidden: string;
	parts: ChartPart[];
}

export interface PartCross {
	a: string;
	b: string;
	share: number;
}

export interface PartsChart {
	/** "What it is made of", "What we owe, part by part". */
	title: string;
	/** What a share is of: "of what we own". */
	of: string;
	switches: PartSwitch[];
	/** MA-484: the whole split both ways at once: `a` is a part of the first switch, `b` a part of the second, `share` of
	 * the whole. A viewer's copy has none. */
	cross?: PartCross[];
	/** Under the card: "Colour is the kind of loan …". */
	foot?: string;
}

export interface ListGroup {
	id: string;
	label: string;
	tone: GroupTone;
	/** The kind's total in the head's currency, counting every record, folded or not. */
	total: Fig;
	rows: ListRow[];
	/** Rows after this many fold under More; absent, none fold. */
	fold?: number;
	/** "2 more", and what the folded rows hold together. */
	more?: { label: string; total: Fig };
	/** MA-381 (board Web v5 · Lists 1a): the kind's name alone ("Deposits"), and what one and many of it are called. */
	name?: string;
	noun?: { one: string; many: string };
	/** How many records it holds, its share of the page's whole (0 to 1, shown with amounts hidden too) and that share
	 * in words, and one plain line, what needs a look first: "3 mature this month · 18 in 2027". */
	count?: number;
	share?: number;
	shareText?: string;
	line?: string;
	/** Past five rows it shows its three largest, then this line for the rest (MA-465); absent when every row shows. */
	rest?: GroupRest;
	/** "Show all 34 deposits", which opens them over the page; `href` is the kind's address, the page with it open. */
	all?: { label: string; href: string };
	/** MA-469: its bar in the list, and its own money trail when a record in it says what went in. */
	bar?: KindTrail;
	trail?: Trail;
	/** MA-491: its total by how soon it is money. */
	split?: TagPart[];
	/** MA-492: what its records rose by and what they fell by, in that order, each only when there is one. */
	changes?: Change[];
}

/** One choice of a filter's menu, with how many records it holds. */
export interface FilterOption {
	id: string;
	title: string;
	sub?: string;
	count: number;
}

export interface FilterMenu {
	id: 'kind' | 'country' | 'matures';
	/** The pill's name while it is not set: "Kind". */
	label: string;
	/** The menu's heading: "Matures or unlocks". */
	heading: string;
	value: string;
	/** What the pill reads while set: "India". */
	valueLabel?: string;
	options: FilterOption[];
	footer?: string;
}

/** A figure of a summary or a sheet: a label, an amount or words, and the quiet line under it. */
export interface Stat {
	id: string;
	label: string;
	fig?: Fig;
	text?: string;
	/** The value carries ▲ in the gain colour. */
	up?: boolean;
	note: string;
	/** The figure an admin may correct in place. */
	edit?: RecordEdit;
	/** MA-466: the kept file it was read from. */
	source?: RowSource;
	/** It is being corrected beside it: "being corrected". */
	editing?: boolean;
}

export interface SummaryHero {
	/** "What we own · Household", "Matching · 3 of 17 records". */
	over: string;
	aside: string;
	/** "India · matures in 1 to 5 years", under the over line while filtered. */
	under?: string;
	total: Fig;
	alt?: Fig;
	line: string;
	parts: Stat[];
}

export interface KindBar {
	id: KindId;
	label: string;
	tone: GroupTone;
	fig: Fig;
	share: number;
	shareText: string;
}

/** A dated line: a maturity ahead, an event on a record, a payment coming up. */
export interface DatedRow {
	id: string;
	icon: string;
	title: string;
	note: string;
	fig?: Fig;
	/** A second figure under the first: the head's currency, or what it is ("at maturity"). */
	sub?: Fig;
	subText?: string;
	/** Words in place of a figure: "open", "to come". */
	text?: string;
	chip?: { tone: 'info' | 'add' | 'pause'; text: string };
	/** The heading it sits under in its full list (MA-465): its month, "December 2026", or its year. */
	under?: string;
}

export interface Split {
	label: string;
	fig: Fig;
	note: string;
}

export interface AssetsSummary {
	hero: SummaryHero;
	/** Three prices a close behind: said once, above the summary. */
	stale?: { title: string; text: string };
	byKind?: KindBar[];
	maturing: { rows: DatedRow[]; foot: string };
	/** MA-217 (2c): how each XIRR is worked out, counted by method. */
	methods?: XirrMethods;
	/** "Whose and where", or "Where" in a member's view. */
	whose?: { title: string; members: Split[]; places: Split[]; foot?: string };
	/** Under the summary while filtered. */
	foot?: string;
	/** MA-381: Needs a look, the few things to look at first. */
	look?: LookRow[];
	/** MA-446: What it is made of, the card at the top. */
	chart?: PartsChart;
}

export interface AssetsPage {
	/** No asset is on record: the page says how to begin in the chat. */
	empty: boolean;
	/** Under the title: "17 assets in the UK and India"; never "Illustrative figures" (MA-217 Q3). */
	head: string;
	admin: boolean;
	/** The household's admin, by name, named to a member on the empty page. */
	adminName: string;
	filters: AssetFilters;
	menus: FilterMenu[];
	/** "3 of 17 records", while a filter is set. */
	matching?: string;
	/** While the filters leave nothing: why, and what they are. */
	noMatch?: { line: string; text: string };
	groups: ListGroup[];
	summary: AssetsSummary;
	currency: DisplayCurrency;
	/** MA-381: 12 records or fewer, so nothing folds: the page lists them all under their kinds, and says why. */
	few?: { title: string; text: string };
	/** MA-381: while the Kind filter is set and the kind's records have dates, the periods they mature in. */
	periods?: KindPeriod[];
	/** MA-469: how everything shown got to what it is. */
	trail?: Trail;
	/** MA-491: how many records on the page carry each word and what they add up to; a word none carries is left out. */
	tags?: TagTotal[];
	/** MA-492: what the records that say what went in rose or fell by. */
	change?: Change;
	/** MA-497: what the view owns as islands, with no filter set; left out when nothing is owned. */
	isles?: Isles;
	/** The api masked it for a viewer (MA-396): every amount is "0", and it is drawn as amounts hidden. The stub never
	 * sets it. */
	masked?: boolean;
}

/** A row of By member on Debts. */
export interface OweRow {
	label: string;
	owes: Fig;
	month: Fig;
	interest: Fig;
	total?: boolean;
}

export interface DebtsSummary {
	hero: SummaryHero;
	/** What is owed month by month to the day the last loan ends, in the head's currency. */
	runoff: RunoffChart;
	byMember?: { rows: OweRow[]; note: string };
	/** In a member's view, the joint mortgage in words. */
	joint?: { title: string; aside: string; text: string };
	card?: { title: string; aside: string; lead: string; text: string; rows: DatedRow[]; foot: string };
	/** MA-446: What we owe, part by part, the card at the top; absent when nothing is owed. */
	chart?: PartsChart;
}

export interface DebtsPage {
	empty: boolean;
	head: string;
	admin: boolean;
	groups: ListGroup[];
	comingUp: DatedRow[];
	summary: DebtsSummary;
	currency: DisplayCurrency;
	/** MA-381: 12 debts or fewer, so nothing folds: the page lists them all under their kinds. */
	few?: boolean;
	/** MA-496: what the page's drawing is drawn from, in either look. Absent from an older api and with nothing on record. */
	drawn?: DebtsDrawn;
}

/* ---------- one record's sheet ---------- */

/** A figure an admin corrects in place (ARCHITECTURE §4.10): tap it, type, see before → after, Save. */
export interface RecordEdit {
	recordId: string;
	field: string;
	/** A rate in per cent, a whole amount, a full date ("12 Mar 2026"), a number of shares (four decimals), or words
	 * (MA-452: a key detail, as who it is held with; an account number, its digits). */
	kind: 'rate' | 'amount' | 'date' | 'shares' | 'text';
	/** "Value of Home, Reading", "Rate, a year". */
	label: string;
	/** The value as it stands, in the form a correction sends: "415000", "7.1", "2026-03-10", "24.0506". */
	current: string;
	/** What stands before the digits ("£") and after them ("%"). */
	lead?: string;
	unit?: string;
	currency?: DisplayCurrency;
	/** The line under Save. */
	note: string;
	/** The quieter line under the figure's name as the editor opens (MA-201): "Valued Thu 30 Apr 2026, a valuation". */
	sub?: string;
}

export interface RecordCorrection {
	recordId: string;
	field: string;
	value: string;
	/** The value the screen showed when it was typed over: refused if the record has moved since. */
	seen: string;
	/** MA-459: this Save's own id, the same when it is sent again, so a Save whose answer was lost is written once. */
	id: string;
}

/** MA-459: what the write service answers once it has a correction: the record's version, whether anything moved (a
 * Save sent twice, or a figure that already reads so, moves nothing), and who and when for the saved line. No figure. */
export interface Kept {
	version: number;
	changed: boolean;
	/** "Akash", "Mon 21 Dec", "09:52". */
	by: string;
	day: string;
	time: string;
}

export interface ChartTick {
	label: string;
	/** Where along the axis, 0 to 1. */
	at: number;
	/** An amount on the scale, hidden with the rest. */
	amount?: boolean;
}

/** A value or a balance over time, drawn in the house style: the line, its area, a dashed line beside it. */
export interface LineChart {
	kind: 'line';
	/** Each series as points of 0 to 1 across and 0 to 1 up. */
	value: readonly (readonly [number, number])[];
	/** Drawn as steps (a valuation, a quarter's interest) rather than straight. */
	steps?: boolean;
	dashed?: readonly (readonly [number, number])[];
	/** Where the value line stops and its area with it, when the dashed line carries on (a loan's schedule ahead). */
	ys: ChartTick[];
	xs: ChartTick[];
	/** The scale at the right, for a falling line. */
	scaleRight?: boolean;
	dots: { x: number; y: number; label?: string; amount?: Fig; pre?: string; below?: boolean }[];
	legend: { key: 'line' | 'dash' | 'dot'; text: string }[];
	aria: string;
}

/** MA-446: the run-off read at one month, under a finger, the pointer or the arrow keys. */
export interface RunoffMonth {
	/** "2030-01". */
	month: string;
	/** "Jan 2030". */
	label: string;
	/** What is left once that month's payments are made. */
	left: Fig;
	/** The same in rupees (in pounds when the page is in rupees), at today's rate. */
	alt?: Fig;
	/** What is left by kind of loan. */
	kinds: PartLine[];
	/** Each loan still running that month, adding up to `left`. */
	loans: { id: string; fig: Fig }[];
	/** The loans whose last payment falls in the month. */
	note?: string;
}

export interface RunoffChart extends Omit<LineChart, 'kind'> {
	kind: 'runoff';
	/** MA-446: the line read at each of its points, one per point, in the same order. */
	months: RunoffMonth[];
}

export interface BarYear {
	label: string;
	/** Of the tallest year's EMIs, 0 to 1. */
	interest: number;
	principal: number;
	ahead: boolean;
	now: boolean;
	/** Shown under the bar. */
	tick: boolean;
}

export type SheetSection =
	| { kind: 'chart'; chart: LineChart }
	| { kind: 'single'; title: string; text: string }
	| { kind: 'stats'; title?: string; aside?: string; cols: 2 | 3 | 4; stats: Stat[]; note?: string; noteIcon?: string }
	/** `ask`: a question MyPaisa will put on a day; `warn`: a figure to read with care (a price a close behind). */
	| { kind: 'callout'; tone: 'ask' | 'warn'; title: string; text: string }
	| {
			kind: 'bars';
			title: string;
			aside: string;
			years: BarYear[];
			stats: Stat[];
			note: string;
	  }
	| {
			kind: 'whatifs';
			title: string;
			aside: string;
			rows: { id: string; icon: string; title: string; note: string; saves: string }[];
			note: string;
	  }
	| { kind: 'events'; title: string; aside: string; rows: DatedRow[]; history?: History; foot?: string }
	/** `title` when it is not "Files": a pension's "Where the figures came from" (MA-471). */
	| { kind: 'files'; title?: string; aside: string; rows: FileRow[]; empty?: string }
	/** MA-450, an MIS: the payout beside its rate, each cell drawn large with its note as its unit, the sentence that
	 * joins them and the payout in the head's money. */
	| { kind: 'payout'; title: string; aside: string; stats: Stat[]; text: string; foot?: string }
	/** MA-450, an MIS: the payouts paid and to come over a strip of `steps` steps, the first `done` paid, with the years
	 * under it; then the opening day and the last and next payout. */
	| {
			kind: 'payouts';
			title: string;
			aside: string;
			paid: string;
			soFar: Fig;
			toCome: string;
			ahead: Fig;
			steps: number;
			done: number;
			years: StripYear[];
			aria: string;
			stats: Stat[];
	  }
	/** MA-450, an MIS: what comes back at maturity, and the line under it. */
	| { kind: 'maturity'; title: string; aside: string; head: string; text: string }
	/** MA-452: the record's key details, just above Files (last on a sheet with none), and the line under them. */
	| { kind: 'details'; title: string; aside: string; rows: KeyDetail[]; foot?: string }
	/** MA-459, an investment account: its balance against the money put in; or, with one balance, what went in and today;
	 * its returns; every payment and balance by date; and what is inside it. */
	| CurveSection
	| WentInSection
	| ReturnsSection
	| LedgerSection
	| InsideSection
	/** MA-471, a pension: how it grew over the years, one value with no line yet, or the income it will pay. */
	| GrewSection
	| OneValueSection
	| IncomeSection;

/* ---------- MA-459: an investment account (board Web v4 · Investment account, 1a) ---------- */

/** One balance and a known total put in: the two as bars, and what to send for the curve. */
export interface WentInSection {
	kind: 'went_in';
	title: string;
	aside: string;
	/** Put in first, then the balance; `share` is of the larger, 0 to 1. */
	rows: { label: string; fig: Fig; share: number }[];
	text: string;
	/** An admin's: what the chat opens with. */
	ask?: string;
}

export interface ReturnsSection {
	kind: 'returns';
	cells: ReturnCell[];
	/** A line each: what the figures leave out, or a total that differs from the dated payments. */
	foot?: Bit[][];
}

export interface ReturnCell {
	id: 'put_in' | 'taken_out' | 'gain' | 'xirr' | 'first' | 'last';
	label: string;
	fig?: Fig;
	/** Words in the figure's place: "Nothing", "Not on record", "9.4%", a day. */
	text?: string;
	/** The way the gain went: ▲ in the gain colour, ▼ in the quiet one. */
	up?: boolean;
	/** Before the note: "19.0%" of what went in. */
	pct?: string;
	note: Bit[];
	chip?: XirrChip;
	edit?: RecordEdit;
}

export interface LedgerSection {
	kind: 'ledger';
	title: string;
	aside: string;
	/** `runs`: equal monthly payments folded into one row each, the newest three when there are more than five (MA-465);
	 * `history`: every payment, absent when the short list is all of them. */
	payments?: { label: string; runs: LedgerRow[]; history?: History };
	/** The newest `first` show on the page; `more` opens them all over it. */
	balances: { label: string; first: number; rows: LedgerRow[]; more?: string };
}

/** One payment, balance or run of payments. A payment's day is its note, a balance's its title. */
export interface LedgerRow {
	id: string;
	title: Bit[];
	note: Bit[];
	fig: Fig;
	/** What a payment was; absent for a balance. */
	way?: PaymentWay;
	alt?: Fig;
	gain?: GainFig;
	/** An admin's, on a single row only: its amount and its date, each corrected in the one editor. */
	edits?: { amount: RecordEdit; day: RecordEdit };
	source?: RowSource;
	/** A balance's year, its heading in the full list (MA-465). */
	under?: string;
}

export interface InsideSection {
	kind: 'inside';
	title: string;
	aside?: string;
	rows: InsidePart[];
	/** Nothing is on record of what is inside. */
	empty?: string;
	foot?: Bit[];
}

export interface InsidePart {
	name: string;
	fig?: Fig;
	/** How many it holds, hidden with the amounts. */
	units?: string;
	/** Of the account's balance, 0 to 1. */
	share?: number;
	shareText?: string;
}

/** MA-452 (board Web v4 · Key details): one key detail, always present in its place. `blank` when the record has none
 * ("Not applicable", drawn in secondary ink); `private` for an account number on record, which Hide amounts hides with
 * its Copy and pencil; `documentId` the kept file Read from opens; `edit` the field an admin corrects in place. */
export interface KeyDetail {
	id: string;
	label: string;
	value: string;
	/** MA-471: the detail when it is an amount ("May pay later", "Lump sum"); `value` is then empty. */
	fig?: Fig;
	note?: string;
	blank?: true;
	private?: true;
	documentId?: string;
	edit?: RecordEdit;
	/** MA-466: the kept file it was read from. */
	source?: RowSource;
}

/** A file kept with the record (MA-148): its name and note, and, once the api lists it, the document's `id`, which Open
 * asks the api to open (null when the api writes none, as the backend's model may). A row with no `id` opens the chat
 * on the file, as before. */
export interface FileRow {
	id?: string | null;
	name: string;
	note: string;
	/** MA-463: its place among the files that gave the record something ("Picture 3 of 5"), what it gave in a sentence,
	 * and each figure; absent when nothing says it gave any. */
	label?: string;
	gave?: Bit[];
	marks?: GaveMark[];
	/** The month it was sent, its heading in the full list (MA-465). */
	under?: string;
}

/** MA-450: a year under an MIS's strip of payouts, and how many of its steps fall in it. */
export interface StripYear {
	label: string;
	span: number;
}

/** What the sheet says once a correction is kept: the audit row's line and what follows, with the way to it. */
export interface SavedNote extends Saved {
	/** Which section it shows in: the value's, or the section of the figure corrected. */
	at: 'value' | 'section';
	section?: number;
}

export interface RecordSheet {
	id: string;
	kind: 'asset' | 'debt';
	/** No record at this address: a mistyped link, or a record deleted in the chat. */
	missing?: boolean;
	over: string;
	title: string;
	/** Under the title on the phone, where the title is the page's: "Direct Growth · MF folio · CAMS". */
	sub: string;
	value: Fig;
	alt?: Fig;
	/** After the value: "valued Thu 30 Apr", "left to pay". */
	valueNote?: string;
	valueEdit?: RecordEdit;
	/** MA-466: the kept file the value was read from: a deposit's, what was put in. */
	valueSource?: RowSource;
	/** A sentence of what the record is; `secret` is a part that gives the value away (units × price). */
	line?: string;
	secret?: string;
	chips: RecChip[];
	/** MA-217 (2c): the method chip, the button that opens how its XIRR is worked out. */
	xirr?: XirrChip;
	saved?: SavedNote;
	/** MA-469: an asset's money trail, first after its head. */
	trail?: SheetTrail;
	/** MA-491: an asset's two tags; MA-489: its page as one picture. Both absent only on the missing sheet, and on a debt. */
	tags?: Tags;
	picture?: Picture;
	/** MA-496: a debt's page as a drawing, in either look; never `picture`, which is an asset's. */
	drawn?: DebtDrawn;
	/** MA-503: what it is, which its picture shows; its country, "GB" or "IN"; and a variation of the picture. */
	what?: AssetWhat;
	where?: string;
	form?: WhatForm;
	sections: SheetSection[];
	admin: boolean;
	/** For a member who is not an admin: who corrects a figure (MA-201), "Only an admin corrects a figure; <the admin> is one.
	 * Ask about any figure in the chat." */
	lock?: string;
	/** What Ask and Update say in the chat. */
	ask: string;
	update: string;
	/** The api masked it for a viewer (MA-396): every amount is "0", and it is drawn as amounts hidden. The stub never
	 * sets it. */
	masked?: boolean;
}
