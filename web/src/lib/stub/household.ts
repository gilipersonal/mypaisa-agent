/** The illustrative household behind the stubbed pages (Arun, 25 Nov 2026: "complete all the UX implementation work that
 * we designed using stubbed data"). Its records are the design figure set's own, `docs/design/figures/household-v4.json`,
 * copied to `household.json` and held equal by a test, so a stubbed page and its board show the same figures. The
 * household starts as the boards do before the first record (£439,951 across 20 records) and takes the records the
 * chat's Confirm adds. Each phase's backend story replaces what reads this with the api; nothing here is the product's
 * engine. Every name, balance and account is illustrative. */
import type { Rates } from '#lib/formatting/fx.ts';
import type { Currency } from '#lib/formatting/money.ts';
import figures from './household.json';
import { stubRates } from './rates.ts';

export type Country = 'UK' | 'IN';
/** A record's own currency: the household's are in pounds and rupees; one in dollars or euros is converted at the day's
 * rate as they are (MA-213: a US or euro-area record is data, not code). */
export type RecordCurrency = Currency;
/** A member's id and their percentage of a record. */
export type Share = readonly [member: string, percent: number];

export interface StubMember {
	id: string;
	name: string;
	role: string;
	admin: boolean;
}

export interface StubAsset {
	id: string;
	/** Bought on a day for an amount (a property). */
	bought?: readonly [day: string, amount: number];
	opened?: string;
	principal?: number;
	units?: number;
	nav?: number;
	price?: number;
	sip?: readonly [amount: number, day: number];
	invested?: number;
	xirr?: number | null;
	xirr_note?: string;
	premium_year?: number;
	premium_due?: string;
	credited?: string;
	rent_month?: number;
	value_note?: string;
	on_maturity?: string;
	compounding?: string;
	kind: string;
	name: string;
	account?: string;
	country: Country;
	ccy: RecordCurrency;
	owners: readonly Share[];
	value: number;
	/** `liquid`, `locked`, `locked until 57`, or `locked until <the day it matures>`. */
	liquidity: string;
	valued?: string;
	/** The day of the valuation a correction in place replaced. */
	valued_was?: string;
	valuation_due?: string;
	rate?: number;
	matures?: string;
	at_maturity?: number;
	sum_assured?: number;
	unlocks_at?: number;
}

export interface StubDebt {
	id: string;
	principal?: number;
	term_months?: number;
	first_payment?: string;
	payment_day?: number;
	payments_made?: number;
	overpaid?: readonly (readonly [day: string, amount: number, what: string])[];
	linked?: string;
	kind: string;
	name: string;
	country: Country;
	ccy: RecordCurrency;
	owners: readonly Share[];
	balance: number;
	payment?: number;
	rate?: number;
	rate_note?: string;
	ends?: string;
	autopay: boolean;
	statement?: { date?: string; balance: number; minimum?: number; due: string; paid: string };
	next_statement?: { date: string; due: string };
}

/** A figure of an asset or a debt an admin corrected in place on its sheet (MA-217, MA-214): kept with what it was, as
 * the write service keeps the audit row. */
export interface StubRecordCorrection {
	recordId: string;
	field: string;
	/** The new value and the old, as a correction sends them: "428000", "7.25", "2026-03-12", "25.0506". */
	value: string;
	was: string;
	by: string;
	at: Date;
}

/** A plan item as the figure set holds it: a one-off (`repeat` null) or a yearly flow from `when` to `until`. */
export interface StubPlanItem {
	id: string;
	what: string;
	ccy: RecordCurrency;
	amount: number;
	when: string;
	repeat: string | null;
	until?: string;
}

/** A milestone from the records: its day, what happens, and the amount it pays or the payment it frees, as written. */
export interface StubMilestone {
	when: string;
	what: string;
	amount?: string;
	frees?: string;
}

/** The Projection's inputs in the figure set: where it starts, its rates, its plan items and its milestones. */
export interface ProjectionFigures {
	start_net_gbp: number;
	assumptions: Record<string, number>;
	inflation: { UK: number; IN: number };
	plan_items: StubPlanItem[];
	milestones: StubMilestone[];
}

interface FigureSet {
	clock: { today: string; today_label: string; prices_label: string; fx: { gbp_inr: number; source: string } };
	members: StubMember[];
	assets: StubAsset[];
	debts: StubDebt[];
	totals_after_correction: { net_gbp: number; net_inr: number };
	projection: ProjectionFigures;
}

/** The last record the household took: which, when and how, so Home can say what moved the total. */
export interface Change {
	recordId: string;
	at: Date;
	how: string;
	/** For a payment to a debt (MA-205): its balance before, so Home can say what the payment moved. */
	before?: number;
	/** What Home's hero says of it, when that is not "<the record>, <how>" (MA-205). */
	line?: string;
}

/** A check-in's answer, as the stub keeps it (MA-205): which answer, and when. */
export interface StubAnswer {
	answer: string;
	at: Date;
}

/** A figure of the Projection an admin corrected in place: kept with its audit line, as the write service would. */
export interface StubCorrection {
	target: 'assumption' | 'plan';
	id: string;
	/** The new value, as typed and checked. */
	value: string;
	/** Who made it: a member's id. */
	by: string;
	at: Date;
	/** What the figure was, in words ("4.17%, his history and prior"), or the amount it was. */
	was: string;
	wasAmount?: { amount: string; currency: RecordCurrency; pre: string };
	audit: string;
}

/** A plan item the chat added on an admin's Confirm (MA-222), in the fields the Plans view shows and corrects: a new
 * monthly flow, a change to a flow from a date, or an event on a record. Its figures are the ones the chat settled. */
export interface StubPlan {
	id: string;
	effect: 'new_flow' | 'change_flow' | 'record_event';
	/** A new flow paid once, not each month (MA-263: the wedding), with its category. */
	once?: { category: string };
	what: string;
	type: 'spend' | 'income';
	ccy: RecordCurrency;
	/** Whole units a month; an event that pays a balance has none. */
	amount?: string;
	/** "YYYY-MM". */
	start: string;
	end?: string;
	/** Per cent a year, as typed: "4.5". */
	growth?: string;
	paidFrom?: string;
	/** The admin's own words (source_text). */
	words: string;
	by: string;
	at: Date;
	/** True while its figures are exactly the figure set's, so the set's stored impact speaks for it. */
	asSet: boolean;
}

/** A change to a plan item made in place on the Plans view (MA-222): a figure corrected, or the plan paused, resumed
 * or ended; kept with its audit line, as the write service would. */
export interface StubPlanChange {
	id: string;
	field: 'amount' | 'start' | 'end' | 'growth' | 'status';
	/** The new value: a decimal, a "YYYY-MM", or `active`, `paused` or `ended`. */
	value: string;
	by: string;
	at: Date;
	audit: string;
}

/** A way to cover a gap an admin applied in the chat (MA-263): which, against which gap, its audit rows, and its Undo
 * once undone. Kept apart from the plan items: the stub's pages read it for this month's budget and the chat for what
 * is still short. */
export interface StubRearrangement {
	/** The way's id, unique across the evening: `pot`, `trim`, `isa`, `wedding-isa`, `wedding-move`, `wedding-pot`. */
	id: string;
	/** The gap it covers: the surplus under the floor, or cash below zero. */
	gap: 'floor' | 'cash';
	by: string;
	at: Date;
	/** Its audit rows, as written when it was applied. */
	audit: string[];
	undone?: { by: string; at: Date; audit: string };
}

/** A change to the budget (MA-96): a category's plan or inflation key, a new category, a member's pay from a month, or
 * a figure of income corrected in place; kept with its audit row, as the write service would, and its Undo once undone.
 * `target` is the category's name, `<member>:now`, `<member>:<year>` or `rent`. */
export interface StubBudgetEdit {
	id: string;
	kind: 'plan' | 'key' | 'add' | 'salary' | 'income';
	target: string;
	/** What it was and what it is: an amount in its own currency, or a key's name. */
	from: string;
	to: string;
	/** A new category's inflation key, or `none`. */
	key?: string;
	how: 'in place' | 'in the chat';
	by: string;
	at: Date;
	audit: string;
	undone?: { by: string; at: Date; audit: string };
}

const SET = figures as unknown as FigureSet;

export class StubHousehold {
	readonly members: readonly StubMember[] = SET.members;
	/** Rupees to the pound, the figure set's ECB reference rate. */
	readonly fx = SET.clock.fx.gbp_inr;
	/** The day's rates for all four currencies (MA-213), the rupee's the figure set's own (`./rates.ts`). */
	readonly rates: Rates = stubRates(SET.clock.fx.gbp_inr);
	/** The figure set's own clock: the boards' "today", an ISO date. */
	readonly today = SET.clock.today;
	/** The signed-in member of the stubbed session: the owner, unless the session opens as another member. */
	readonly me: string;
	/** The Projection's inputs, and the rupee total the figure set gives for its start. */
	readonly projection = SET.projection;
	readonly projectionStartInr = SET.totals_after_correction.net_inr;
	lastChange: Change | undefined;
	#assets: StubAsset[];
	#debts: StubDebt[];
	#corrections: StubCorrection[] = [];
	#plans: StubPlan[] = [];
	#planChanges: StubPlanChange[] = [];
	#rearrangements: StubRearrangement[] = [];
	#budget: StubBudgetEdit[] = [];
	#answers = new Map<string, StubAnswer>();
	#closed: StubDebt[] = [];
	#added = new Map<string, Date>();
	#recordCorrections: StubRecordCorrection[] = [];

	constructor(options: { empty?: boolean; me?: string } = {}) {
		this.#assets = options.empty ? [] : [...SET.assets];
		this.#debts = options.empty ? [] : [...SET.debts];
		this.me = this.members.find((m) => m.id === options.me)?.id ?? 'arun';
	}

	get assets(): readonly StubAsset[] {
		return this.#assets;
	}

	get debts(): readonly StubDebt[] {
		return this.#debts;
	}

	get empty(): boolean {
		return this.#assets.length === 0 && this.#debts.length === 0;
	}

	member(id: string): StubMember | undefined {
		return this.members.find((m) => m.id === id);
	}

	/** The Projection's corrections, oldest first. */
	get corrections(): readonly StubCorrection[] {
		return this.#corrections;
	}

	/** Keeps a correction to one of the Projection's figures. The figure set's own file never changes. */
	correct(correction: StubCorrection): void {
		this.#corrections = [...this.#corrections, correction];
	}

	/** The plan items the chat added, oldest first (MA-222). */
	get plans(): readonly StubPlan[] {
		return this.#plans;
	}

	/** Adds a plan item, as the chat's Confirm does; a second with the same id replaces the first. */
	addPlan(plan: StubPlan): void {
		this.#plans = [...this.#plans.filter((p) => p.id !== plan.id), plan];
	}

	/** The changes made to plan items in place, oldest first (MA-222). */
	get planChanges(): readonly StubPlanChange[] {
		return this.#planChanges;
	}

	changePlan(change: StubPlanChange): void {
		this.#planChanges = [...this.#planChanges, change];
	}

	/** The ways applied to cover a gap, oldest first, undone ones included (MA-263). */
	get rearrangements(): readonly StubRearrangement[] {
		return this.#rearrangements;
	}

	/** The way applied against a gap and not undone, if any. */
	standingWay(gap: StubRearrangement['gap']): StubRearrangement | undefined {
		return this.#rearrangements.findLast((r) => r.gap === gap && !r.undone);
	}

	/** Keeps a way applied on an admin's Confirm; a second with the same id while it stands is refused. */
	rearrange(way: StubRearrangement): void {
		if (this.#rearrangements.some((r) => r.id === way.id && !r.undone)) throw new Error('That way is applied already.');
		this.#rearrangements = [...this.#rearrangements, way];
	}

	/** Undoes a way still standing: it stays in the history with its Undo's audit row. */
	undoRearrangement(id: string, undone: NonNullable<StubRearrangement['undone']>): StubRearrangement {
		const way = this.#rearrangements.findLast((r) => r.id === id && !r.undone);
		if (!way) throw new Error('Nothing standing to undo.');
		const done = { ...way, undone };
		this.#rearrangements = this.#rearrangements.map((r) => (r === way ? done : r));
		return done;
	}

	/** The budget's changes, oldest first, undone ones included (MA-96). */
	get budgetEdits(): readonly StubBudgetEdit[] {
		return this.#budget;
	}

	editBudget(edit: StubBudgetEdit): void {
		this.#budget = [...this.#budget, edit];
	}

	/** Undoes a budget change still standing: it stays in the history with its Undo's audit row. */
	undoBudgetEdit(id: string, undone: NonNullable<StubBudgetEdit['undone']>): StubBudgetEdit {
		const edit = this.#budget.find((e) => e.id === id && !e.undone);
		if (!edit) throw new Error('Nothing standing to undo.');
		const done = { ...edit, undone };
		this.#budget = this.#budget.map((e) => (e === edit ? done : e));
		return done;
	}

	/** Adds a record, as the chat's Confirm does, and remembers it as the last change. A second record with the same
	 * id replaces the first, so a card confirmed twice counts once. */
	add(asset: StubAsset, at: Date, how: string): void {
		this.#assets = [...this.#assets.filter((a) => a.id !== asset.id), asset];
		this.#added.set(asset.id, at);
		this.lastChange = { recordId: asset.id, at, how };
	}

	/** When a record the chat added was confirmed; none for the figure set's own records. */
	addedAt(id: string): Date | undefined {
		return this.#added.get(id);
	}

	/** The corrections made in place on the Assets and Debts sheets, oldest first (MA-217, MA-214). */
	get recordCorrections(): readonly StubRecordCorrection[] {
		return this.#recordCorrections;
	}

	/** Keeps a correction to a record's figure and the record as it now stands; the figure set's file never changes. */
	correctRecord(correction: StubRecordCorrection, record: StubAsset | StubDebt): void {
		this.#recordCorrections = [...this.#recordCorrections, correction];
		if (this.#assets.some((a) => a.id === record.id)) {
			this.#assets = this.#assets.map((a) => (a.id === record.id ? (record as StubAsset) : a));
		} else {
			this.#debts = this.#debts.map((d) => (d.id === record.id ? (record as StubDebt) : d));
		}
	}

	/** The check-ins' answers (MA-205), by the check-in's id. */
	answerOf(id: string): StubAnswer | undefined {
		return this.#answers.get(id);
	}

	/** Keeps a check-in's answer; none clears it. */
	answer(id: string, answer: StubAnswer | undefined): void {
		if (answer) this.#answers.set(id, answer);
		else this.#answers.delete(id);
	}

	/** Replaces a debt with its new state, as a payment the check-in recorded leaves it, and remembers the change. */
	setDebt(debt: StubDebt, change?: Change): void {
		this.#debts = this.#debts.map((d) => (d.id === debt.id ? debt : d));
		if (change) this.lastChange = change;
	}

	/** Closes a debt paid off in full: it leaves what is owed and is kept in the history. */
	closeDebt(id: string, change?: Change): void {
		const debt = this.#debts.find((d) => d.id === id);
		if (!debt) return;
		this.#debts = this.#debts.filter((d) => d.id !== id);
		this.#closed = [...this.#closed, debt];
		if (change) this.lastChange = change;
	}

	/** The debts closed by a payoff, kept in the history. */
	get closed(): readonly StubDebt[] {
		return this.#closed;
	}
}
