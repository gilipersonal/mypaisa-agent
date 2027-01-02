/** The TanStack Query definitions over the api client, shared by both doors (MA-165): one place for each query's key and
 * its fetch. Plain option objects with no framework import, so Svelte Query and React Query take the same definitions. */
import type { components } from '../api-types.d.ts';
import { emptyTimeline, type Timeline } from '../chat/timeline.ts';
import type { BudgetAsk, BudgetCorrection, BudgetMonth, BudgetView } from '../wealth/budget.ts';
import type { Rates } from '../formatting/fx.ts';
import type { BudgetForecast } from '../wealth/forecast.ts';
import type { Home } from '../wealth/home.ts';
import type { DisplayCurrency, InvestedOwed, Overview, OwnOwe } from '../wealth/overview.ts';
import type { Horizon, MoneyBasis, Projection, ProjectionCorrection } from '../wealth/projection.ts';
import type { PlanChange, Plans } from '../wealth/plans.ts';
import type { Portfolio } from '../wealth/portfolio.ts';
import type { AssetFilters, AssetsPage, DebtsPage, Kept, RecordCorrection, RecordSheet } from '../wealth/records.ts';
import { toApiError, type ApiClient } from './client.ts';
import type { ApiWealthSource, Members } from './wealth-api.ts';
import type { WealthSource } from './wealth.ts';

export type Liveness = components['schemas']['LivenessOut'];
export type Readiness = components['schemas']['ReadinessOut'];

export const keys = {
	health: ['health'] as const,
	ready: ['health', 'ready'] as const
};

/** The chat's conversation (MA-199): filled by the stream's frames, never fetched, so it never goes stale. */
export const chatKeys = { timeline: ['chat', 'timeline'] as const };

export function chatTimelineQuery() {
	return {
		queryKey: chatKeys.timeline,
		queryFn: (): Promise<Timeline> => Promise.resolve(emptyTimeline()),
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY
	};
}

/** The household's wealth (MA-208): everything under `all` is refetched when the stream says `records.changed`. */
export const wealthKeys = {
	all: ['wealth'] as const,
	rates: ['wealth', 'rates'] as const,
	home: (view: string, currency: DisplayCurrency) => ['wealth', 'home', view, currency] as const,
	overview: (view: string, currency: DisplayCurrency) => ['wealth', 'overview', view, currency] as const,
	ownOwe: (view: string, currency: DisplayCurrency) => ['wealth', 'own-owe', view, currency] as const,
	investedOwed: (view: string, currency: DisplayCurrency) => ['wealth', 'invested-owed', view, currency] as const,
	projection: (horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency) =>
		['wealth', 'projection', horizon, money, currency] as const,
	correctProjection: ['wealth', 'projection', 'correct'] as const,
	plans: (horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency) =>
		['wealth', 'plans', horizon, money, currency] as const,
	changePlan: ['wealth', 'plans', 'change'] as const,
	budgetForecast: (horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency, year: number | undefined) =>
		['wealth', 'forecast', horizon, money, currency, year ?? 'first'] as const,
	assets: (view: string, currency: DisplayCurrency, filters: AssetFilters) =>
		['wealth', 'assets', view, currency, filters.kind, filters.country, filters.matures] as const,
	asset: (id: string, currency: DisplayCurrency) => ['wealth', 'asset', id, currency] as const,
	portfolio: (view: string, currency: DisplayCurrency) => ['wealth', 'portfolio', view, currency] as const,
	debts: (view: string, currency: DisplayCurrency) => ['wealth', 'debts', view, currency] as const,
	debt: (id: string, currency: DisplayCurrency) => ['wealth', 'debt', id, currency] as const,
	correctRecord: ['wealth', 'record', 'correct'] as const,
	budgetMonth: (currency: DisplayCurrency) => ['wealth', 'budget-month', currency] as const,
	undoWay: ['wealth', 'undo-way'] as const,
	budget: (ask: BudgetAsk) => ['wealth', 'budget', ask.month ?? 'open', ask.view, ask.currency] as const,
	correctBudget: ['wealth', 'budget', 'correct'] as const,
	undoBudget: ['wealth', 'budget', 'undo'] as const
};

/** Who is signed in, and the household's members with their names (MA-412): the api's alone, so only api mode asks. */
export const memberKeys = { all: ['members'] as const };

export function membersQuery(source: Pick<ApiWealthSource, 'members'>) {
	return {
		queryKey: memberKeys.all,
		queryFn: (): Promise<Members> => source.members()
	};
}

/** The day's rates (MA-213): one entry, read again with the rest of the wealth. */
export function ratesQuery(source: WealthSource) {
	return {
		queryKey: wealthKeys.rates,
		queryFn: (): Promise<Rates> => source.rates()
	};
}

/** Home, pick a month (MA-477): one entry for each view and currency; under `wealthKeys.all`, so a change confirmed in
 * the chat reads it again. */
export function homeQuery(source: WealthSource, view: string, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.home(view, currency),
		queryFn: (): Promise<Home> => source.home(view, currency)
	};
}

export function overviewQuery(source: WealthSource, view: string, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.overview(view, currency),
		queryFn: (): Promise<Overview> => source.overview(view, currency)
	};
}

/** Home's What we own and owe (MA-359): its own query, so the card loads and fails by itself. */
export function ownOweQuery(source: WealthSource, view: string, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.ownOwe(view, currency),
		queryFn: (): Promise<OwnOwe> => source.ownOwe(view, currency)
	};
}

/** Home's Invested against owed (MA-359): its own query, so the card loads and fails by itself. */
export function investedOwedQuery(source: WealthSource, view: string, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.investedOwed(view, currency),
		queryFn: (): Promise<InvestedOwed> => source.investedOwed(view, currency)
	};
}

/** The Projection's Net worth view (MA-224): one entry for each horizon, money and currency a member looks at. */
export function projectionQuery(source: WealthSource, horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.projection(horizon, money, currency),
		queryFn: (): Promise<Projection> => source.projection(horizon, money, currency)
	};
}

/** An admin's correction in place on the Projection. Whoever runs it reads the wealth again once it is kept
 * (`wealthKeys.all`), as a `records.changed` frame does. */
export function correctProjectionMutation(source: WealthSource) {
	return {
		mutationKey: wealthKeys.correctProjection,
		mutationFn: (correction: ProjectionCorrection): Promise<void> => source.correctProjection(correction)
	};
}

/** The Projection's Plans view (MA-222): one entry for each horizon, money and currency a member looks at. */
export function plansQuery(source: WealthSource, horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.plans(horizon, money, currency),
		queryFn: (): Promise<Plans> => source.plans(horizon, money, currency)
	};
}

/** An admin's pause, resume or end of a plan item. Whoever runs it reads the wealth again once it is kept. */
export function changePlanMutation(source: WealthSource) {
	return {
		mutationKey: wealthKeys.changePlan,
		mutationFn: (change: PlanChange): Promise<void> => source.changePlan(change)
	};
}

/** The Projection's Budget forecast view (MA-262): one entry for each horizon, money, currency and year looked at. */
export function budgetForecastQuery(
	source: WealthSource,
	horizon: Horizon,
	money: MoneyBasis,
	currency: DisplayCurrency,
	year?: number
) {
	return {
		queryKey: wealthKeys.budgetForecast(horizon, money, currency, year),
		queryFn: (): Promise<BudgetForecast> => source.budgetForecast(horizon, money, currency, year)
	};
}

/** Assets (MA-217): one entry for each view, currency and set of filters a member looks at. */
export function assetsQuery(source: WealthSource, view: string, currency: DisplayCurrency, filters: AssetFilters) {
	return {
		queryKey: wealthKeys.assets(view, currency, filters),
		queryFn: (): Promise<AssetsPage> => source.assets(view, currency, filters)
	};
}

/** The chat's Portfolio card (MA-36): read again whenever the records change, as every wealth read is. */
export function portfolioQuery(source: WealthSource, view: string, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.portfolio(view, currency),
		queryFn: (): Promise<Portfolio> => source.portfolio(view, currency)
	};
}

/** A record whose page is open stays on it, with the figures it has, until they are read in the other currency (MA-501):
 * what is read under the new key has nothing yet, and a page without its record closes. Never another record's. */
const sameRecord =
	(id: string) =>
	(was: RecordSheet | undefined, of: { queryKey: readonly unknown[] } | undefined): RecordSheet | undefined =>
		of?.queryKey[2] === id ? was : undefined;

/** One asset's sheet (MA-217). */
export function assetQuery(source: WealthSource, id: string, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.asset(id, currency),
		queryFn: (): Promise<RecordSheet> => source.asset(id, currency),
		placeholderData: sameRecord(id)
	};
}

/** Debts (MA-214): one entry for each view and currency. */
export function debtsQuery(source: WealthSource, view: string, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.debts(view, currency),
		queryFn: (): Promise<DebtsPage> => source.debts(view, currency)
	};
}

/** One loan's or card's sheet (MA-214). */
export function debtQuery(source: WealthSource, id: string, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.debt(id, currency),
		queryFn: (): Promise<RecordSheet> => source.debt(id, currency),
		placeholderData: sameRecord(id)
	};
}

/** An admin's correction in place on a record's sheet. Whoever runs it reads the wealth again once it is kept. */
export function correctRecordMutation(source: WealthSource) {
	return {
		mutationKey: wealthKeys.correctRecord,
		mutationFn: (correction: RecordCorrection): Promise<Kept> => source.correctRecord(correction)
	};
}

/** A 503 is an answer only when its body is the api's readiness report, not a CDN's error page. */
function isReadiness(body: unknown): body is Readiness {
	return typeof body === 'object' && body !== null && 'checks' in body && 'status' in body;
}

export function livenessQuery(api: ApiClient) {
	return {
		queryKey: keys.health,
		queryFn: async (): Promise<Liveness> => {
			const { data, error, response } = await api.GET('/v1/health');
			if (data === undefined) throw toApiError(response.status, error);
			return data;
		}
	};
}

export function readinessQuery(api: ApiClient) {
	return {
		queryKey: keys.ready,
		// 503 is an answer, not a failure: the body names the check that failed.
		queryFn: async (): Promise<Readiness> => {
			const { data, error, response } = await api.GET('/v1/health/ready');
			if (data !== undefined) return data;
			if (response.status === 503 && isReadiness(error)) return error;
			throw toApiError(response.status, error);
		}
	};
}

/** The Budget page's month (MA-263): one entry for each currency a member reads it in. */
export function budgetMonthQuery(source: WealthSource, currency: DisplayCurrency) {
	return {
		queryKey: wealthKeys.budgetMonth(currency),
		queryFn: (): Promise<BudgetMonth> => source.budgetMonth(currency)
	};
}

/** An admin's Undo of a way from its audit row on the Budget page. Whoever runs it reads the wealth again once it is
 * kept, as a `records.changed` frame does. */
export function undoWayMutation(source: WealthSource) {
	return {
		mutationKey: wealthKeys.undoWay,
		mutationFn: (id: string): Promise<void> => source.undoWay(id)
	};
}

/** The Budget page (MA-96): one entry for each month, view and currency a member reads it in. */
export function budgetQuery(source: WealthSource, ask: BudgetAsk) {
	return {
		queryKey: wealthKeys.budget(ask),
		queryFn: (): Promise<BudgetView> => source.budget(ask)
	};
}

/** An admin's correction in place on the Budget page. Whoever runs it reads the wealth again once it is kept
 * (`wealthKeys.all`), as a `records.changed` frame does. */
export function correctBudgetMutation(source: WealthSource) {
	return {
		mutationKey: wealthKeys.correctBudget,
		mutationFn: (correction: BudgetCorrection): Promise<void> => source.correctBudget(correction)
	};
}

/** An admin's Undo, from its audit row on the Budget page, of a change the chat made. */
export function undoBudgetMutation(source: WealthSource) {
	return {
		mutationKey: wealthKeys.undoBudget,
		mutationFn: (id: string): Promise<void> => source.undoBudget(id)
	};
}
