/** The illustrative household behind the stubbed pages (the owner, 25 Nov 2026: "complete all the UX implementation work
 * that we designed using stubbed data"). MA-380: its records are household-v5's (`docs/design/figures/household-v5.json`,
 * the shape of a real household with every figure made up), copied to `household-v5.json` and held equal by a test, with
 * its scenes (`scenes-v5.json`) and its future plans (`future-plans-v5.json`, `./figures-v5.ts`). The household starts as
 * the day does before the first record and takes the records the chat's Confirm adds. Each phase's backend story
 * replaces what reads this with the api; nothing here is the product's engine. Every name, balance and account is made
 * up.
 *
 * MA-378: on the owner's laptop alone, `pnpm dev:local` lays his own figures over the records through the dev-only
 * `virtual:mypaisa/local-figures` (`web/local-figures.ts`); every build, preview, test and CI run gets null there, and
 * the household is household-v5's. */
import type { Rates } from '#lib/formatting/fx.ts';
import type { Currency } from '#lib/formatting/money.ts';
import local from 'virtual:mypaisa/local-figures';
import { PLANS, SCENES, type FuturePlans, type Scenes } from './figures-v5.ts';
import v5json from './household-v5.json';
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
	/** MA-378: what the member may do; one admin per household. */
	access?: 'admin' | 'standard';
	/** What the household calls them, when it is not their name. */
	called?: string;
	/** Take-home pay a month in pounds, by year ("2026"). */
	salary_net_month_gbp?: Readonly<Record<string, number>>;
}

/** How a record's growth is worked out (MA-378): to its maturity, from its dated flows, at the default rate, from its
 * valuations, at a property's rate, or not at all. */
export type GrowthMethod = 'fixed_maturity' | 'xirr' | 'default' | 'valuation_xirr' | 'valuation_cagr' | 'none';

/** The asset kinds household-v5 holds: the real household's, then the ones kept from household-v4's scenes. `kind` stays a
 * string, so a record of a kind not listed here still reads. */
export const ASSET_KINDS_V5 = [
	'cash',
	'savings_account',
	'share',
	'fixed_deposit',
	'endowment',
	'mutual_fund',
	'property',
	'workplace_pension',
	'mis',
	'kvp',
	'nps',
	'ulip',
	'property_under_construction',
	'rent_deposit',
	/* v4 extras */ 'oeic',
	'etf',
	'commodity_etc',
	'fixed_saver',
	'sipp',
	'ppf'
] as const;

/** The debt kinds household-v5 holds, then household-v4's extras. */
export const DEBT_KINDS_V5 = [
	'home_loan',
	'car_loan',
	'personal_loan',
	'bnpl',
	/* v4 extras */ 'mortgage',
	'credit_card'
] as const;

/** Dated amounts: a day and what went in (negative) or came out. */
type Flows = readonly (readonly [day: string, amount: number])[];

/** One of a record's own dated flows (MA-110, the owner's answer of 11 Dec 2026): `[day, amount]`,
 * `[day, amount, units]` or `{ date, amount, units? }`; units null, in either form, is units not given. The day is
 * YYYY-MM-DD, never after the record's figure date, and the amount is in the record's currency with at most two decimal
 * places, positive for money put in (a contribution, or a buy with units) and negative for money taken out (a
 * withdrawal, or a sell with units); never zero. Units, when given, are more than zero. The seed reads this shape
 * (`backend/src/mypaisa_agent/seed/plan.py`), and the figure check (`docs/design/figures/household_v5.py`) the same. */
export type GrowthFlow =
	| readonly [day: string, amount: number]
	| readonly [day: string, amount: number, units: number | null]
	| { readonly date: string; readonly amount: number; readonly units?: number | null };

/** A record's growth and the evidence behind its rate (MA-378). */
export interface StubGrowth {
	method: GrowthMethod;
	rate: number | null;
	from?: string | null;
	to?: string | null;
	note?: string;
	/** The record's own dated flows (MA-110); empty when it has none. */
	flows?: readonly GrowthFlow[];
	/** fixed_maturity */
	value_until_maturity?: number;
	at_maturity?: number | null;
	contract_rate?: number | null;
	maturity_irr?: { rate: number; cashflows: Flows; flows?: readonly string[]; note?: string };
	/** valuation_xirr, xirr */
	valuations?: number;
	cashflows?: Flows;
	/** default */
	observed_cagr?: {
		rate: number;
		from: string;
		to: string;
		start_value: number;
		alternative_rate?: number;
		flows?: readonly string[];
		note?: string;
	};
	payments_xirr?: {
		rate: number;
		from: string;
		to: string;
		cashflows: Flows;
		flows?: readonly string[];
		note?: string;
	};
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
	/** `liquid`, `matured` (MA-378: counts as liquid), `locked`, `locked until 57`, or `locked until <the day it
	 * matures>`. */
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
	/** MA-378, household-v5: member ids that hold it jointly and own 0% of it. */
	joint_holders?: readonly string[];
	/** Its value is old and it is left out of the totals. */
	stale?: boolean;
	estimate?: boolean;
	estimate_basis?: string;
	growth?: StubGrowth;
	earlier_values?: readonly { what?: string; value: number; as_of: string | null }[];
	avg_cost?: number;
	cost_total?: number;
	owner_estimate?: number;
	premium_years?: number;
	monthly_payout?: number;
	rate_implied_by_maturity?: number;
	at_completion?: number;
	premium_frequency?: string;
	premiums_until?: string;
	payout_text?: string;
	expected_possession?: string;
	area_sqft?: { rera_carpet?: number; super_built_up?: number };
	/** MA-452: the key details the record keeps as words (the account number its digits alone), and the kept document
	 * they were read from; household-v5 carries none of them, so each reads Not applicable. */
	account_number?: string;
	held_with?: string;
	scheme?: string;
	holders?: string;
	details_from?: string;
	nominee?: string;
	/** What a property is (MA-503): house, flat, villa or plot; household-v5's homes say it in no field. */
	form?: string;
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
	/** MA-378, household-v5: the member whose account pays it. */
	paid_from?: string;
	/** Its balance is old and it is left out of the totals. */
	stale?: boolean;
	estimate?: boolean;
	estimate_basis?: string;
	planned_payoff?: string;
	sanctioned?: number;
	sanction_after_top_up?: number;
	pre_emi_schedule?: readonly { stage: string; year: number; payment: number }[];
	/** The payment from a month ("YYYY-MM") on. */
	payment_change?: { from: string; amount: number };
	value_note?: string;
	/** MA-452: the key details the record keeps as words (the account number its digits alone), and the kept document
	 * they were read from; household-v5 carries none of them, so each reads Not applicable. */
	account_number?: string;
	held_with?: string;
	scheme?: string;
	holders?: string;
	details_from?: string;
}

/** MA-309: a record or a plan item deleted through the chat (ARCHITECTURE §4.10): hidden from every view, total and
 * Projection run, never erased; a restore puts it back where it was. */
export interface StubDeleted {
	id: string;
	kind: 'asset' | 'debt' | 'plan';
	/** The record as it stood; none for a plan item, which the Plans view keeps. */
	record?: StubAsset | StubDebt;
	/** Its place in its list, so a restore puts it back there. */
	index: number;
	by: string;
	at: Date;
	/** The chat-made plan items paused with it, to resume on a restore. */
	paused: readonly string[];
}

/** MA-309: a record's status, as ARCHITECTURE §4.1 names them: `closed` and `deleted` beside `open`. */
export type RecordStatus = 'open' | 'closed' | 'deleted';

/** A child or another person the household plans for, who is not a member (MA-378). */
export interface StubDependant {
	id: string;
	name: string;
	relation: string;
	/** The members they are a dependant of. */
	of: readonly string[];
	school_year?: string;
	/** The plan records for them. */
	plans: readonly string[];
}

/** A line of income: pay, rent, interest or a payout, each month, quarter or year (MA-378). */
export interface StubIncome {
	id: string;
	what: string;
	member_id: string;
	ccy: RecordCurrency;
	amount: number;
	every: 'month' | 'quarter' | 'year';
	until?: string;
	linked?: string;
	joint_holders?: readonly string[];
}

/** A plan record of household-v5 (MA-378): a spend, an income, a change to a flow, a loan's draw or an event. */
export interface StubPlanRecord {
	id: string;
	what: string;
	member_id: string;
	type: 'spend' | 'income' | 'change_flow' | 'loan_draw' | 'event';
	ccy: RecordCurrency;
	amount: number | null;
	amount_known?: boolean;
	when: string | null;
	undated?: boolean;
	repeat: 'monthly' | 'termly' | 'yearly' | null;
	until?: string;
	terms?: readonly { when: string; amount: number; growth_steps?: number }[];
	breakdown?: Readonly<Record<string, number>>;
	breakdown_sum?: number;
	dependant?: string;
	linked?: string;
	amount_if_applied?: number;
	alternative_per_term?: number;
	growth_note?: string;
	source_text?: string;
}

/** A line of a month's budget (MA-378). */
export interface StubBudgetLine {
	id: string;
	month: string;
	member_id: string;
	label: string;
	category: string;
	flow: 'spend' | 'debt' | 'saving';
	ccy: RecordCurrency;
	amount: number;
	linked?: string;
}

/** The household's budget by month, each member's and the household's (MA-378). */
export interface StubBudget {
	ccy: RecordCurrency;
	what: string;
	steady_month: string;
	steady_why?: string;
	months: readonly {
		month: string;
		label: string;
		income: Readonly<Record<string, number>>;
		lines: readonly StubBudgetLine[];
		household_left: number;
		totals: Readonly<Record<string, { income: number; spend: number; debt: number; saving: number; left: number }>>;
	}[];
	living_costs: {
		items: Readonly<Record<string, number>>;
		stated_total: number;
		sum_of_items: number;
		note?: string;
	};
	months_before_today_skipped?: readonly string[];
}

/** A property under construction's payment stages (MA-378). */
export interface StubPaymentSchedule {
	/** The asset's id; the schedule's key is the same id. */
	property: string;
	ccy: RecordCurrency;
	stages: readonly {
		stage: string;
		pct: number;
		amount: number;
		year: number;
		tds?: number;
		stamp_duty?: number;
		registration?: number;
		reg_fees?: number;
		reg_fees_others?: number;
		pre_emi?: number;
	}[];
	figures: Readonly<Record<string, number>>;
	notes?: Readonly<Record<string, string>>;
}

/** The UK pot's projection (MA-378): simple interest a year, credited monthly pro rata on principal, never on interest. */
export interface StubPotProjection {
	what: string;
	start: { month: string; pot_inr: number; pot_gbp: number };
	growth: { method: 'simple_interest'; annual: number; crediting: string };
	monthly_additions: readonly { from: string; to: string; gbp: number; note?: string; ref?: string }[];
	months: readonly { month: string; principal_inr: number; interest_to_date_inr: number; pot_inr: number }[];
	years: readonly { year: number; principal_inr: number; interest_inr: number; pot_inr: number; pot_gbp: number }[];
}

/** Which growth method each class of record takes, and the default rates (MA-378). */
export interface StubGrowthPolicy {
	default_rate: number;
	property_cagr: number;
	pot_simple_rate: number;
	classes: Record<
		'fixed_maturity' | 'xirr_or_default' | 'valuation_xirr' | 'valuation_cagr' | 'none',
		readonly string[]
	>;
	note?: string;
}

interface Own {
	own: number;
	owe: number;
	net: number;
}

/** household-v5's totals: every record that is not stale, by member and by currency (MA-378). */
export interface StubTotals {
	by_member: Record<string, { GBP: Own; INR: Own }>;
	by_ccy: { GBP: Own; INR: Own };
	counted_ids: readonly string[];
	stale_ids: readonly string[];
}

/** The household-v5 figure set (MA-378), and the shape of the owner's local overlay. */
export interface HouseholdV5 {
	schema: 'household-v5';
	about: string;
	clock: { today: string; today_label?: string; prices_as_of?: string; prices_label?: string };
	fx: {
		as_of: string;
		source: string;
		/** GBPEUR joined with MA-388 (D1): the euro rate the api's Home is at. */
		rates: { GBPINR: number; USDINR?: number; GBPUSD?: number; GBPEUR?: number; USDPLN?: number };
	};
	members: StubMember[];
	dependants: StubDependant[];
	assets: StubAsset[];
	debts: StubDebt[];
	income: StubIncome[];
	budget: StubBudget;
	payment_schedules: Record<string, StubPaymentSchedule>;
	plans: StubPlanRecord[];
	pot_projection: StubPotProjection;
	growth_policy: StubGrowthPolicy;
	totals: StubTotals;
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

/** A figure set the stub runs on: a clock, the members and the records, and household-v5's other blocks (MA-380: the
 * Projection's inputs and the scenes' totals are no longer here; they are the future plans' and the scenes'). */
export interface FigureSet {
	clock: {
		today: string;
		today_label: string;
		prices_as_of?: string;
		prices_label: string;
		fx: { gbp_inr: number; source: string };
	};
	members: StubMember[];
	assets: StubAsset[];
	debts: StubDebt[];
	/** MA-378: household-v5's blocks, present on every v5 set (`v5Figures`, `overlayRecords`). */
	fx?: HouseholdV5['fx'];
	dependants?: StubDependant[];
	income?: StubIncome[];
	budget?: StubBudget;
	payment_schedules?: Record<string, StubPaymentSchedule>;
	plans?: StubPlanRecord[];
	pot_projection?: StubPotProjection;
	growth_policy?: StubGrowthPolicy;
	totals?: StubTotals;
}

/** Lays a household-v5 set's record blocks and rates over a figure set (MA-378): `pnpm dev:local` lays the owner's over
 * household-v5. The clock takes v5's day and every clock field v5 holds, and keeps the base's for the rest. */
export function overlayRecords(base: FigureSet, local: HouseholdV5): FigureSet {
	const { clock } = local;
	return {
		...base,
		clock: {
			...base.clock,
			today: clock.today,
			today_label: clock.today_label ?? base.clock.today_label,
			prices_label: clock.prices_label ?? base.clock.prices_label,
			...(clock.prices_as_of === undefined ? {} : { prices_as_of: clock.prices_as_of })
		},
		fx: local.fx,
		members: local.members,
		dependants: local.dependants,
		assets: local.assets,
		debts: local.debts,
		income: local.income,
		budget: local.budget,
		payment_schedules: local.payment_schedules,
		plans: local.plans,
		pot_projection: local.pot_projection,
		growth_policy: local.growth_policy,
		totals: local.totals
	};
}

/** A household-v5 set as a figure set the stub runs on (MA-378 AC3, MA-380 AC1): its records, clock and rates. The
 * clock's rate is v5's GBPINR. */
export function v5Figures(v5: HouseholdV5): FigureSet {
	const base: FigureSet = {
		clock: {
			today: v5.clock.today,
			today_label: v5.clock.today_label ?? v5.clock.today,
			prices_label: v5.clock.prices_label ?? v5.clock.prices_as_of ?? v5.clock.today,
			fx: { gbp_inr: v5.fx.rates.GBPINR, source: v5.fx.source }
		},
		members: [],
		assets: [],
		debts: []
	};
	return overlayRecords(base, v5);
}

/** The ids a record's `linked` names: one id, or several separated by commas (household-v5's budget lines and plans:
 * "personal_loan_1, personal_loan_2"). */
export function linkedIds(linked: string | undefined): string[] {
	return (linked ?? '')
		.split(',')
		.map((id) => id.trim())
		.filter((id) => id !== '');
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Reads a value as a household-v5 set, or throws naming the first block that is missing or of the wrong shape. It
 * checks the blocks the stub reads, never prints a value, and fails closed. */
export function assertV5(value: unknown): HouseholdV5 {
	const fail = (what: string): never => {
		throw new Error(`Not a household-v5 figure set: ${what}.`);
	};
	if (!isObject(value)) return fail('not an object');
	if (value.schema !== 'household-v5') fail('schema is not household-v5');
	const { clock, fx } = value;
	if (!isObject(clock) || typeof clock.today !== 'string') fail('clock.today is missing');
	if (!isObject(fx) || !isObject(fx.rates) || typeof fx.rates.GBPINR !== 'number') fail('fx.rates.GBPINR is missing');
	for (const block of ['members', 'dependants', 'assets', 'debts', 'income', 'plans']) {
		if (!Array.isArray(value[block])) fail(`${block} is not a list`);
	}
	for (const block of ['budget', 'payment_schedules', 'pot_projection', 'growth_policy', 'totals']) {
		if (!isObject(value[block])) fail(`${block} is missing`);
	}
	return value as unknown as HouseholdV5;
}

/** What the shell puts before every page's title while the owner's local figures are on, so they are never mistaken
 * for the stub's. */
export const LOCAL_TITLE = 'Local figures · ';

/** A page's title, marked as the local figures' once. */
export function localTitle(title: string): string {
	return title.startsWith(LOCAL_TITLE) ? title : LOCAL_TITLE + title;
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
	/** MA-309: what a delete, a restore or a close moved the household's net worth by, in pounds ("▲ £8,644 · car loan
	 * deleted"); the household's own figure, so a member's view says only how many records it holds. */
	moved?: number;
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
	/** MA-309: the record a `record_event` acts on (ARCHITECTURE §4.1 `target_ref`): the loan it pays. A plan item that
	 * pays a deleted record pauses with it and comes back with it on a restore. */
	target?: string;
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

/** household-v5, the stub's figure set (MA-380 AC1). */
const V5 = v5Figures(assertV5(v5json));

/** True only under `pnpm dev:local` with the owner's file in place: the dev-only plugin gives null everywhere else. */
export const LOCAL_FIGURES = local !== null;

/** The figure set a household starts from: household-v5, with the owner's own records laid over it under
 * `pnpm dev:local` alone. */
const SET: FigureSet = local === null ? V5 : overlayRecords(V5, assertV5(local));

/** The member a household signs in as when no one is named: the set's admin, else its first member, else nobody. */
export function ownerOf(members: readonly StubMember[]): string {
	return (members.find((m) => m.admin) ?? members[0])?.id ?? '';
}

/** Who the stub's default household signs in as when no one is named (MA-380: household-v5's admin). */
export const DEFAULT_MEMBER = ownerOf(SET.members);

/** The stub's default household's members, for what is drawn before a household is made (the sign-in, an invite). */
export const DEFAULT_MEMBERS: readonly StubMember[] = SET.members;

/** A record put back into the live or the stale list, as its own `stale` says: mapped in place where it stays in the
 * same list, appended where it moves (MA-380). */
function move<T extends { id: string }>(live: T[], old: T[], record: T, stale: boolean): [T[], T[]] {
	const into = stale ? old : live;
	const from = stale ? live : old;
	const kept = into.some((r) => r.id === record.id)
		? into.map((r) => (r.id === record.id ? record : r))
		: [...into, record];
	const left = from.filter((r) => r.id !== record.id);
	return stale ? [left, kept] : [kept, left];
}

export class StubHousehold {
	/** The figure set this household runs on. */
	readonly figures: FigureSet;
	readonly members: readonly StubMember[];
	/** Rupees to the pound, the figure set's ECB reference rate. */
	readonly fx: number;
	/** The day's rates for all four currencies (MA-213), the rupee's the figure set's own (`./rates.ts`). */
	readonly rates: Rates;
	/** The figure set's own clock: the boards' "today", an ISO date. */
	readonly today: string;
	/** The signed-in member of the stubbed session: the set's admin, unless the session opens as another member. */
	readonly me: string;
	/** household-v5's scenes (MA-380): the clock, the day's records, the check-ins and the oracle's totals. */
	readonly scenes: Scenes;
	/** household-v5's future plans (MA-380): the runs, the plans, the forecast and Home's chart figures. */
	readonly plansSet: FuturePlans;
	lastChange: Change | undefined;
	#assets: StubAsset[];
	#debts: StubDebt[];
	/** MA-378: records whose value is old (`stale`), left out of every list and total; their sheets still open. */
	#staleAssets: StubAsset[];
	#staleDebts: StubDebt[];
	#corrections: StubCorrection[] = [];
	#plans: StubPlan[] = [];
	#planChanges: StubPlanChange[] = [];
	#rearrangements: StubRearrangement[] = [];
	#budget: StubBudgetEdit[] = [];
	#answers = new Map<string, StubAnswer>();
	#closed: StubDebt[] = [];
	/** MA-309: what the chat deleted, kept for good and restorable. */
	#deleted: StubDeleted[] = [];
	#added = new Map<string, Date>();
	#recordCorrections: StubRecordCorrection[] = [];
	#told = new Map<string, string>();

	constructor(
		options: { figures?: FigureSet; scenes?: Scenes; plans?: FuturePlans; empty?: boolean; me?: string } = {}
	) {
		const set = options.figures ?? SET;
		this.figures = set;
		this.scenes = options.scenes ?? SCENES;
		this.plansSet = options.plans ?? PLANS;
		this.members = set.members;
		this.fx = set.fx?.rates.GBPINR ?? set.clock.fx.gbp_inr;
		// The scenes' rates, with the set's own rupee rate, and its dollar and euro rates and day where it holds them
		// (the euro's since MA-388 D1, so the api's Home and the stub's are at one rate).
		const { clock } = this.scenes;
		this.rates = stubRates({
			...clock,
			gbp_inr: this.fx,
			usd_per_gbp: set.fx?.rates.GBPUSD ?? clock.usd_per_gbp,
			eur_per_gbp: set.fx?.rates.GBPEUR ?? clock.eur_per_gbp,
			rate_day: set.fx?.as_of ?? clock.rate_day
		});
		this.today = set.clock.today;
		this.#assets = options.empty ? [] : set.assets.filter((a) => a.stale !== true);
		this.#debts = options.empty ? [] : set.debts.filter((d) => d.stale !== true);
		this.#staleAssets = options.empty ? [] : set.assets.filter((a) => a.stale === true);
		this.#staleDebts = options.empty ? [] : set.debts.filter((d) => d.stale === true);
		// The set's admin, unless the session opens as another member of it; never a name written here.
		this.me = this.members.find((m) => m.id === options.me)?.id ?? ownerOf(this.members);
	}

	/** The records counted: every one but the stale. */
	get assets(): readonly StubAsset[] {
		return this.#assets;
	}

	get debts(): readonly StubDebt[] {
		return this.#debts;
	}

	/** The stale records (MA-378): left out of every list and total; their sheets still open. */
	get staleAssets(): readonly StubAsset[] {
		return this.#staleAssets;
	}

	get staleDebts(): readonly StubDebt[] {
		return this.#staleDebts;
	}

	get empty(): boolean {
		return this.#assets.length === 0 && this.#debts.length === 0;
	}

	member(id: string): StubMember | undefined {
		return this.members.find((m) => m.id === id);
	}

	/** MA-35: how often a member is told things, as their first-run setup saved it: their own preference, with no audit
	 * row. Unset until they answer, and until then they are told nothing unasked. */
	toldHow(member: string): string | undefined {
		return this.#told.get(member);
	}

	setToldHow(member: string, how: string): void {
		this.#told.set(member, how);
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
		// The record lands in the list its own `stale` names (MA-380): a stale record whose value is corrected counts
		// again. Where it stays in the same list it keeps its place.
		const stale = record.stale === true;
		if ([...this.#assets, ...this.#staleAssets].some((a) => a.id === record.id)) {
			const [live, old] = move(this.#assets, this.#staleAssets, record as StubAsset, stale);
			this.#assets = live;
			this.#staleAssets = old;
		} else {
			const [live, old] = move(this.#debts, this.#staleDebts, record as StubDebt, stale);
			this.#debts = live;
			this.#staleDebts = old;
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

	/** MA-309: Undo on a close, until the loan next changes: the debt counts again, where it was. */
	reopenDebt(id: string, change?: Change): StubDebt | undefined {
		const debt = this.#closed.find((d) => d.id === id);
		if (!debt) return undefined;
		this.#closed = this.#closed.filter((d) => d.id !== id);
		const at = this.figures.debts.findIndex((d) => d.id === id);
		this.#debts = placed(this.#debts, debt, at, this.figures.debts);
		if (change) this.lastChange = change;
		return debt;
	}

	/** MA-309: everything deleted and not restored, oldest first. */
	get deleted(): readonly StubDeleted[] {
		return this.#deleted;
	}

	isDeleted(id: string): boolean {
		return this.#deleted.some((d) => d.id === id);
	}

	/** A record's status (ARCHITECTURE §4.1): deleted, closed by a payoff, or open; none for an id it never held. */
	statusOf(id: string): RecordStatus | undefined {
		if (this.isDeleted(id)) return 'deleted';
		if (this.#closed.some((d) => d.id === id)) return 'closed';
		return [...this.#assets, ...this.#debts].some((r) => r.id === id) ? 'open' : undefined;
	}

	/** MA-309: a record or a plan item deleted on an admin's Confirm and second check: it leaves every list and total and
	 * is kept; a chat-made plan item that pays it pauses with it. A second delete of the same id is refused. */
	deleteRecord(id: string, by: string, at: Date): StubDeleted {
		if (this.isDeleted(id)) throw new Error('That is deleted already.');
		const paused = this.#plans.filter((p) => p.target === id && planStatus(this, p.id) === 'active').map((p) => p.id);
		const assetAt = this.#assets.findIndex((a) => a.id === id);
		const debtAt = this.#debts.findIndex((d) => d.id === id);
		const asset = this.#assets[assetAt];
		const debt = this.#debts[debtAt];
		let gone: StubDeleted;
		if (asset) {
			gone = { id, kind: 'asset', record: asset, index: assetAt, by, at, paused };
			this.#assets = this.#assets.filter((a) => a.id !== id);
		} else if (debt) {
			gone = { id, kind: 'debt', record: debt, index: debtAt, by, at, paused };
			this.#debts = this.#debts.filter((d) => d.id !== id);
		} else if ([...this.plansSet.plan_items, ...this.#plans].some((p) => p.id === id)) {
			gone = { id, kind: 'plan', index: -1, by, at, paused: [] };
		} else {
			throw new Error('No such record.');
		}
		for (const plan of paused)
			this.changePlan({ id: plan, field: 'status', value: 'paused', by, at, audit: 'paused with the loan it pays' });
		this.#deleted = [...this.#deleted, gone];
		this.lastChange = { recordId: id, at, how: 'deleted in the chat' };
		return gone;
	}

	/** MA-309: a restore, on an admin's Confirm and second check: the record comes back where it was, with its history,
	 * and the plan items paused with it resume. */
	restoreRecord(id: string, by: string, at: Date): StubDeleted {
		const gone = this.#deleted.find((d) => d.id === id);
		if (!gone) throw new Error('That is not deleted.');
		this.#deleted = this.#deleted.filter((d) => d !== gone);
		if (gone.kind === 'asset' && gone.record) {
			const record = gone.record as StubAsset;
			this.#assets = [...this.#assets.slice(0, gone.index), record, ...this.#assets.slice(gone.index)];
		} else if (gone.kind === 'debt' && gone.record) {
			const record = gone.record as StubDebt;
			this.#debts = [...this.#debts.slice(0, gone.index), record, ...this.#debts.slice(gone.index)];
		}
		for (const plan of gone.paused)
			this.changePlan({ id: plan, field: 'status', value: 'active', by, at, audit: 'back with the loan it pays' });
		this.lastChange = { recordId: id, at, how: 'restored in the chat' };
		return gone;
	}
}

/** A plan item's status from its own changes: the last status change, else active. */
function planStatus(h: StubHousehold, id: string): string {
	return h.planChanges.findLast((c) => c.id === id && c.field === 'status')?.value ?? 'active';
}

/** A debt put back in the list in the figure set's order (MA-309's Undo on a close). */
function placed(list: readonly StubDebt[], debt: StubDebt, at: number, order: readonly StubDebt[]): StubDebt[] {
	if (at < 0) return [...list, debt];
	const rank = (d: StubDebt) => order.findIndex((x) => x.id === d.id);
	const i = list.findIndex((d) => rank(d) > at || rank(d) === -1);
	return i === -1 ? [...list, debt] : [...list.slice(0, i), debt, ...list.slice(i)];
}
