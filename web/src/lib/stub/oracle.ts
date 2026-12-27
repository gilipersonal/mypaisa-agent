/** For the tests only (MA-380): the oracle every area's tests assert against. Its figures are the generators' own,
 * worked out in Python (`docs/design/figures/make_household_v5.py`, `make_scenes_v5.py`, `make_future_plans_v5.py`),
 * never by the stub function under test. And copies to plant a fault in: at most one structuredClone per biting case
 * (MA-370). */
import householdJson from './household-v5.json';
import {
	PLANS,
	SCENES,
	assertPlans,
	assertScenes,
	type ExpectFigures,
	type ExpectStage,
	type FanYear,
	type ForecastRun,
	type FuturePlans,
	type Scenes
} from './figures-v5.ts';
import {
	assertV5,
	v5Figures,
	type FigureSet,
	type HouseholdV5,
	type RecordCurrency,
	type StubHousehold,
	type StubMember
} from './household.ts';
import type { View } from './sums.ts';

/** household-v5 as the generator wrote it. Never mutate it: take `v5Copy()`. */
export const V5: HouseholdV5 = assertV5(householdJson);

/** The household's members, the admin first where the set lists them so. */
export const MEMBERS: readonly StubMember[] = V5.members;

/** The set's admin, and the members who are not. */
export function adminOf(set: HouseholdV5 = V5): StubMember {
	const admin = set.members.find((m) => m.admin);
	if (!admin) throw new Error('The set has no admin.');
	return admin;
}

export function nonAdmins(set: HouseholdV5 = V5): StubMember[] {
	return set.members.filter((m) => !m.admin);
}

/** A member's name by id, or a failure naming the id. */
export function nameOf(id: string, set: HouseholdV5 = V5): string {
	const m = set.members.find((x) => x.id === id);
	if (!m) throw new Error(`No member ${id} in the set.`);
	return m.name;
}

/** household-v5's own totals for a view, in pounds and rupees as it holds them: the household's, or a member's. */
export function totalsOf(view: View, set: HouseholdV5 = V5): HouseholdV5['totals']['by_ccy'] {
	const t = view === 'household' ? set.totals.by_ccy : set.totals.by_member[view];
	if (!t) throw new Error(`No totals for ${view} in the set.`);
	return t;
}

/** The scenes' figures at a step of the day: own, owe and net in pounds, net in rupees, by country, by member and
 * what is liquid. */
export function expectAt(stage: ExpectStage): ExpectFigures {
	return SCENES.expect[stage];
}

/** What a household is worth in rupees, from its records as they stand: a rupee record as its rupees, a pound record at the
 * day's rate, what is owned and owed each added up and rounded once, as Assets and Debts total them (MA-486). The scenes'
 * own `net_inr` is the rounded pounds converted, up to about 60 rupees from it. */
export function rupeesOf(h: StubHousehold): number {
	const total = (records: readonly { ccy: RecordCurrency; n: number }[]) =>
		Math.round(records.reduce((all, r) => all + (r.ccy === 'INR' ? r.n : r.n * SCENES.clock.gbp_inr), 0));
	return (
		total(h.assets.map((a) => ({ ccy: a.ccy, n: a.value }))) - total(h.debts.map((d) => ({ ccy: d.ccy, n: d.balance })))
	);
}

/** The figure set's plan items' ids (v4's three, carried into v5 with their ids: MA-380, Q2). */
export const PLAN_ITEM_IDS: readonly string[] = PLANS.plan_items.map((p) => p.id);

/** A run's fan by year: `base` (the records at the clock), `R1` (the schooling saved) or the wedding's. */
export function fanOf(run: 'base' | 'R1' | 'wedding', plans: FuturePlans = PLANS): readonly FanYear[] {
	if (run === 'base') return plans.base.fan;
	if (run === 'wedding') return plans.evening2.wedding.fan;
	const fan = plans.runs.R1.fan;
	if (!fan) throw new Error('R1 holds no fan.');
	return fan;
}

/** A run's year of the fan, or a failure naming it. */
export function fanYear(run: 'base' | 'R1' | 'wedding', year: number, plans: FuturePlans = PLANS): FanYear {
	const row = fanOf(run, plans).find((r) => r.year === year);
	if (!row) throw new Error(`No year ${String(year)} in the ${run} fan.`);
	return row;
}

/** A run's Budget forecast: R1, R2 (the pot applied) or W (the wedding). */
export function forecastOf(run: keyof FuturePlans['forecast'], plans: FuturePlans = PLANS): ForecastRun {
	return plans.forecast[run];
}

/** A year of a run's Budget forecast, or a failure naming it. */
export function forecastYear(
	run: keyof FuturePlans['forecast'],
	year: number,
	plans: FuturePlans = PLANS
): ForecastRun['years'][number] {
	const row = forecastOf(run, plans).years.find((r) => r.year === year);
	if (!row) throw new Error(`No year ${String(year)} in the ${run} forecast.`);
	return row;
}

/** A fresh copy of household-v5, to plant a fault in. */
export function v5Copy(): HouseholdV5 {
	return assertV5(structuredClone(householdJson));
}

/** A figure set from a copy of household-v5 with one fault planted: `new StubHousehold({ figures: figuresWith(...) })`. */
export function figuresWith(mutate: (set: HouseholdV5) => void): FigureSet {
	const set = v5Copy();
	mutate(set);
	return v5Figures(assertV5(set));
}

/** A copy of the scenes with one fault planted: `new StubHousehold({ scenes: scenesWith(...) })`. */
export function scenesWith(mutate: (scenes: Scenes) => void): Scenes {
	const scenes = structuredClone(SCENES);
	mutate(scenes);
	return assertScenes(scenes);
}

/** A copy of the future plans with one fault planted: `new StubHousehold({ plans: plansWith(...) })`. */
export function plansWith(mutate: (plans: FuturePlans) => void): FuturePlans {
	const plans = structuredClone(PLANS);
	mutate(plans);
	return assertPlans(plans);
}

/** An asset of a set by id, or a failure naming it. */
export function assetOf(id: string, set: HouseholdV5 = V5): HouseholdV5['assets'][number] {
	const found = set.assets.find((a) => a.id === id);
	if (!found) throw new Error(`No asset ${id} in the set.`);
	return found;
}

/** A debt of a set by id, or a failure naming it. */
export function debtOf(id: string, set: HouseholdV5 = V5): HouseholdV5['debts'][number] {
	const found = set.debts.find((d) => d.id === id);
	if (!found) throw new Error(`No debt ${id} in the set.`);
	return found;
}
