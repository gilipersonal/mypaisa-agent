/** The scenes and the future plans of household-v5 (MA-380), typed: `scenes-v5.json`, the prototype's scenes rebuilt
 * from their host records at v5's clock (Wed 2 Dec, prices at the Tue 1 Dec close), and `future-plans-v5.json`, the
 * made-up household run forward month by month from that day, each record by its own growth method. Both are generated
 * in Python (`docs/design/figures/make_scenes_v5.py`, `make_future_plans_v5.py`) and copied here byte for byte, held so
 * by `scripts/privacy_gate.py ci`. Nothing here is an engine: every figure is the generator's. Every figure and every
 * person is made up. */
import type { Country, RecordCurrency, StubAsset, StubMilestone, StubPlanItem } from './household.ts';
import plansJson from './future-plans-v5.json';
import scenesJson from './scenes-v5.json';

/** A year-keyed figure, as the generators write them: `{ "2031": 1183000, "2036": 1690000, "2046": 3914000 }`. */
export type ByYear = Readonly<Record<string, number>>;

// ---- scenes-v5 ----

/** The scenes' one clock: today, the prices' close, and the day's rates (£1 = ₹110.18 · $1.2485 · €1.17). */
export interface ScenesClock {
	/** ISO date: "2026-12-02". */
	today: string;
	/** "Wed 2 Dec". */
	today_label: string;
	/** The close the prices are at, ISO: "2026-12-01". */
	prices_as_of: string;
	/** "Tue 1 Dec close". */
	prices_label: string;
	/** The ECB reference day the rates are for, ISO. */
	rate_day: string;
	gbp_inr: number;
	usd_per_gbp: number;
	eur_per_gbp: number;
}

/** A check-in the daily worker puts in the chat: its id is `<record>:<YYYY-MM>`, or `budget:<YYYY-MM>` for the month's
 * close, which has no record. `amount` is written as the card shows it. */
export interface SceneCheckIn {
	id: string;
	/** ISO date-time. */
	when: string;
	what: string;
	asks: string;
	record?: string;
	amount?: string;
}

/** The HDFC EMI the check-in records: the balance before and after it, its interest, and what paying it off would take. */
export interface SceneEmi {
	record: string;
	due: string;
	next: string;
	payment: number;
	before: number;
	interest: number;
	after: number;
	payoff: number;
}

/** A line of a statement: card or bank. */
export interface StatementLine {
	date: string;
	merchant: string;
	amount_gbp: number;
	category: string;
	/** Which statement it came from: `card`, `monzo`, ... */
	source: string;
	/** The category is sure, or MyPaisa asks. */
	sure: boolean;
}

/** The card's statement that arrives on the 1st. */
export interface SceneCardBill {
	record: string;
	statement: string;
	due: string;
	balance: number;
	minimum: number;
	lines: StatementLine[];
}

/** A budget category's plan and what was spent. */
export interface BudgetCloseRow {
	category: string;
	plan: number;
	actual: number;
}

/** November's close (Q4): plans per category, the seeded actuals, and the two statements that sum to them. */
export interface SceneBudgetClose {
	/** "2026-11". */
	month: string;
	closes: string;
	income_gbp: number;
	emis_gbp: number;
	sip_gbp: number;
	plan: BudgetCloseRow[];
	spend_plan: number;
	spend_actual: number;
	surplus_plan: number;
	surplus_actual: number;
	savings_rate_actual: number;
	current_statement: {
		recognised: { date: string; what: string; amount_gbp: number; as: string }[];
		spend_lines: StatementLine[];
	};
}

/** The household's figures at one step of the day, worked out in Python with sums.ts's rounding: the tests' oracle. */
export interface ExpectFigures {
	own_gbp: number;
	owe_gbp: number;
	net_gbp: number;
	net_inr: number;
	by_country_gbp: Readonly<Record<Country, number>>;
	/** By member id. */
	by_member_gbp: Readonly<Record<string, number>>;
	liquid_gbp: number;
}

/** The day's steps: before the first record, after it (09:41), after the correction (09:52), after the EMI, after the
 * card's statement. */
export type ExpectStage = 'start' | 'after_first_record' | 'after_correction' | 'after_emi' | 'after_card_statement';

export interface Scenes {
	schema: 'scenes-v5';
	about: string;
	clock: ScenesClock;
	/** The record the chat's first Confirm adds, and when (ISO date-time). */
	first_record: { record: StubAsset; registered: string };
	/** The correction in place on Home's valuation. */
	correction: { record: string; field: string; from: number; to: number; at: string; via: string; label: string };
	check_ins: SceneCheckIn[];
	emi: SceneEmi;
	card_bill: SceneCardBill;
	budget_close: SceneBudgetClose;
	expect: Readonly<Record<ExpectStage, ExpectFigures>>;
}

// ---- future-plans-v5 ----

/** A year of a run's fan: the 10th, 50th and 90th percentile and the path with no market swings. */
export interface FanYear {
	year: number;
	p10: number;
	p50: number;
	p90: number;
	deterministic: number;
}

export interface PlansSettings {
	floor_gbp_month: number;
	floor_note: string;
	surplus_rule: string;
	/** "UK", "India", "UK school fees": a rate a year. */
	inflation_keys: Readonly<Record<string, number>>;
	categories: { category: string; inflation_key: string; plan_today: number; ccy: RecordCurrency }[];
	horizon_default_years: number;
	horizon_choices: number[];
	cash_rate: number;
	salary_growth: number;
	rent_growth: number;
	pension_draw: number;
	/** By member id: the month they retire, "2051-01". */
	retire: Readonly<Record<string, string>>;
	retirement: string;
	floor_while: string;
	fx_drift: string;
	plans_counted: string[];
	plans_left_out: { id: string; what: string; why: string }[];
}

export interface PlansClock {
	day: string;
	day_label: string;
	evening: string;
	why: string;
	net_worth_today: number;
	fx: number;
	base_run: string;
}

/** The base run: the records as household-v5 holds them at the clock. Its `start` is the household's net worth today. */
export interface BaseRun {
	when: string;
	after: string;
	start: number;
	fan: FanYear[];
}

/** A growth class's rate (or the pot's), where it comes from and why. */
export interface Assumption {
	/** A growth class (`fixed_maturity`, `xirr_or_default`, ...) or `pot`. */
	id: string;
	name: string;
	rate: number | null;
	source: string;
	why: string;
}

export interface PlanGrowth {
	kind: string;
	pct: number;
	key?: string;
	note?: string;
}

/** A plan as the Plans view and the chat hold it: a new flow, a change to a flow, or an event on a record. */
export interface SetPlan {
	id: string;
	what: string;
	effect: 'new_flow' | 'change_flow' | 'record_event';
	type: 'spend' | 'income';
	member_id: string;
	category: string;
	/** "YYYY-MM". */
	start: string;
	ccy: RecordCurrency;
	source_text: string;
	status: string;
	version: number;
	amount?: number;
	one_off?: boolean;
	one_off_event?: boolean;
	recurring?: string;
	end?: string;
	growth?: PlanGrowth | null;
	funded_from?: string | null;
	created?: string;
	corrected?: string;
	for_member?: string | null;
	dependant?: string;
	for_note?: string;
	target_ref?: { how: string; commitment?: string; record?: string };
}

/** A turn of the evening's conversation. */
export interface ConversationTurn {
	t: string;
	who: string;
	says?: string;
	asks?: { slot: string; q: string; chips: string[]; answer: string }[];
	known?: Readonly<Record<string, string>>;
	card?: string;
	taps?: string;
	audit?: string | string[];
}

export interface PlansRun {
	when: string;
	after: string;
	plans?: string[];
	fan?: FanYear[];
}

/** What saving the schooling plan does: the middle path before and after, the surplus by year, the months under the
 * floor. */
export interface PlanImpact {
	plan: string;
	middle_path_before: ByYear;
	middle_path_after: ByYear;
	change: ByYear;
	surplus_by_year_before: ByYear;
	surplus_by_year_after: ByYear;
	below_floor_months: number;
	first_below_floor: string;
	last_below_floor: string;
	lowest_month: string;
	lowest_surplus: number;
	cash_negative: string | null;
	cash_lowest: number;
	new_milestones: StubMilestone[];
}

/** A way to cover the gap (MA-263); each carries whether it covers the whole gap. */
export interface PlansWay {
	id: string;
	rank: number;
	title: string;
	levers: string[];
	touches_this_month: boolean;
	changes: string[];
	why: string;
	effect: { surplus_by_year: ByYear; below_floor_months: number; middle_path: ByYear; vs_plan_saved: ByYear };
	drawn: number;
	covers: boolean;
}

export interface Rearrange {
	gap_total: number;
	gap_by_year: ByYear;
	first: string;
	last: string;
	months: number;
	options: PlansWay[];
	more: { title: string; lever: string; note: string }[];
	applied: string;
}

/** A year or a month of the Budget forecast, in pounds: each line by its name, and the totals. */
export interface ForecastRow {
	income: Readonly<Record<string, number>>;
	income_total: number;
	spend: Readonly<Record<string, number>>;
	spend_total: number;
	emis: Readonly<Record<string, number>>;
	emis_total: number;
	sip: number;
	premium: number;
	plans: Readonly<Record<string, number>>;
	to_pot: number;
	from_pot: number;
	from_investments: number;
	surplus: number;
	savings_rate: number;
	one_offs: Readonly<Record<string, number>>;
	maturities: Readonly<Record<string, number>>;
	loans_closed: Readonly<Record<string, number>>;
	from_a_pool_to_cash: number;
	opening_cash: number;
	closing_cash: number;
	below_floor: number;
	below_floor_months: string[];
	lowest_month: string;
	lowest_surplus: number;
	cash_negative: string | null;
	fx_avg: number;
	deflator: number;
}

export interface ForecastYear extends ForecastRow {
	year: number;
	/** "Dec–Dec", "Jan–Dec". */
	span: string;
}

export interface ForecastMonth extends ForecastRow {
	/** "Jan 2029". */
	month: string;
}

/** A run's forecast: every year, and the months of the years it shows by month. */
export interface ForecastRun {
	years: ForecastYear[];
	months_2026?: ForecastMonth[];
	months_2027?: ForecastMonth[];
	months_2029?: ForecastMonth[];
}

/** The evening's second scene: the wedding saved, cash short, the ways, one applied and undone. */
export interface WeddingScene {
	when: string;
	plan: SetPlan;
	saved: string;
	middle_path_before: ByYear;
	middle_path_after: ByYear;
	fan: FanYear[];
	/** The month cash is lowest, and how low. */
	cash_short: readonly [month: string, gbp: number];
	cash_back_above_zero: string;
	negative_months: readonly (readonly [month: string, gbp: number])[];
	judged_before: string;
	options: {
		id: string;
		title: string;
		changes: string[];
		why: string;
		middle_path: ByYear;
		drawn: number;
		rank: number;
	}[];
	applied: { when: string; option: string; audit: string };
	undone: { when: string; audit: string; state: string };
}

/** A month of Home's Invested against owed. */
export interface InvestedOwedMonth {
	month: string;
	invested: number;
	owed: number;
}

/** A horizon of Where the growth comes from; `saved_from_income` may be negative. */
export interface GrowthHorizon {
	to: string;
	invested: number;
	owed: number;
	held_today: number;
	saved_from_income: number;
	growth_and_interest: number;
	growth_share: number;
}

/** Home's two chart cards (MA-355). */
export interface HomeCharts {
	about: string;
	invested_is: string;
	owed_is: string;
	run: string;
	when: string;
	path: string;
	today: { label: string; invested: number; owed: number };
	months: InvestedOwedMonth[];
	/** The month invested first passes owed; none when it already has. */
	crossing: (InvestedOwedMonth & { month_before: InvestedOwedMonth }) | null;
	/** By horizon in years: "5", "10", "20", "30". */
	horizons: Readonly<Record<string, GrowthHorizon>>;
	parts: { held_today: string; saved_from_income: string; growth_and_interest: string };
}

export interface FuturePlans {
	schema: 'future-plans-v5';
	about: string;
	settings: PlansSettings;
	clock: PlansClock;
	base: BaseRun;
	assumptions: Assumption[];
	plan_items: StubPlanItem[];
	milestones: StubMilestone[];
	plans: { existing: SetPlan[]; schooling: SetPlan; salary_step: SetPlan; hdfc_close: SetPlan };
	conversation: ConversationTurn[];
	runs: { R1: PlansRun; R2: PlansRun };
	impact: PlanImpact;
	rearrange: Rearrange;
	forecast: { R1: ForecastRun; R2: ForecastRun; W: ForecastRun };
	later: {
		salary_step: {
			middle_path_before: ByYear;
			middle_path_after: ByYear;
			member_id: string;
			take_home_aug_2028: number;
			set_to: number;
		};
		hdfc_close: {
			balance_mar_2029_inr: number;
			fd_inr: number;
			middle_path_before: ByYear;
			middle_path_after: ByYear;
			left_over_inr: number;
			frees_inr_a_month: number;
			emis_saved: number;
		};
	};
	evening2: { wedding: WeddingScene };
	home_charts: HomeCharts;
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Reads a value as a scenes-v5 set, or throws naming the first block that is missing; never prints a value. */
export function assertScenes(value: unknown): Scenes {
	if (!isObject(value) || value.schema !== 'scenes-v5') throw new Error('Not a scenes-v5 set: schema.');
	for (const block of ['clock', 'first_record', 'correction', 'emi', 'card_bill', 'budget_close', 'expect']) {
		if (!isObject(value[block])) throw new Error(`Not a scenes-v5 set: ${block} is missing.`);
	}
	if (!Array.isArray(value.check_ins)) throw new Error('Not a scenes-v5 set: check_ins is not a list.');
	return value as unknown as Scenes;
}

/** Reads a value as a future-plans-v5 set, or throws naming the first block that is missing; never prints a value. */
export function assertPlans(value: unknown): FuturePlans {
	if (!isObject(value) || value.schema !== 'future-plans-v5') throw new Error('Not a future-plans-v5 set: schema.');
	const blocks = ['settings', 'clock', 'base', 'plans', 'runs', 'impact', 'rearrange', 'forecast', 'later'];
	for (const block of [...blocks, 'evening2', 'home_charts']) {
		if (!isObject(value[block])) throw new Error(`Not a future-plans-v5 set: ${block} is missing.`);
	}
	for (const block of ['assumptions', 'plan_items', 'milestones', 'conversation']) {
		if (!Array.isArray(value[block])) throw new Error(`Not a future-plans-v5 set: ${block} is not a list.`);
	}
	return value as unknown as FuturePlans;
}

/** household-v5's scenes, as the generator wrote them. */
export const SCENES: Scenes = assertScenes(scenesJson);

/** household-v5's future plans, as the generator wrote them. */
export const PLANS: FuturePlans = assertPlans(plansJson);
