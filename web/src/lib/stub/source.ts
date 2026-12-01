/** The stub behind the wealth pages' seam: every answer is worked out from the stub household when it is asked for, so
 * a record the chat has just confirmed is in the next read. */
import type { WealthSource } from '#lib/api/wealth.ts';
import type { BudgetMonth } from '#lib/wealth/budget.ts';
import type { Rates } from '#lib/formatting/fx.ts';
import type { BudgetForecast } from '#lib/wealth/forecast.ts';
import type { DisplayCurrency, InvestedOwed, Overview, OwnOwe } from '#lib/wealth/overview.ts';
import type { Horizon, MoneyBasis, Projection, ProjectionCorrection } from '#lib/wealth/projection.ts';
import type { PlanChange, Plans } from '#lib/wealth/plans.ts';
import type { StubHousehold } from './household.ts';
import { buildInvestedOwed, buildOwnOwe } from './home-charts.ts';
import { buildOverview } from './overview.ts';
import { buildBudgetForecast, type ForecastRun } from './forecast.ts';
import { buildBudgetMonth } from './budget.ts';
import { undoWay } from './ways.ts';
import { setPlanStatus } from './plan-state.ts';
import { buildPlans } from './plans.ts';
import { buildProjection, correctProjection } from './projection.ts';

export class StubWealthSource implements WealthSource {
	constructor(
		private readonly household: StubHousehold,
		/** The clock a correction's audit line reads; a test passes its own. */
		private readonly now: () => Date = () => new Date(),
		/** Which of the evening's runs the Budget forecast shows (`./forecast.ts`): the school fees just saved, unless
		 * the session opens on a later state. */
		private readonly forecastRun: ForecastRun = 'R1'
	) {}

	rates(): Promise<Rates> {
		return Promise.resolve(this.household.rates);
	}

	overview(view: string, currency: DisplayCurrency): Promise<Overview> {
		return Promise.resolve(buildOverview(this.household, view, currency));
	}

	ownOwe(view: string, currency: DisplayCurrency): Promise<OwnOwe> {
		return Promise.resolve(buildOwnOwe(this.household, view, currency));
	}

	investedOwed(view: string, currency: DisplayCurrency): Promise<InvestedOwed> {
		return Promise.resolve(buildInvestedOwed(this.household, view, currency));
	}

	projection(horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency): Promise<Projection> {
		return Promise.resolve(buildProjection(this.household, horizon, money, currency));
	}

	budgetForecast(
		horizon: Horizon,
		money: MoneyBasis,
		currency: DisplayCurrency,
		year?: number
	): Promise<BudgetForecast> {
		return Promise.resolve(buildBudgetForecast(this.household, this.forecastRun, horizon, money, currency, year));
	}

	/** Keeps the correction and its audit line. The stub holds one stored run and no engine, so the fan the next read
	 * draws is the same one: only the corrected row and its saved state change (`./projection.ts`). */
	correctProjection(correction: ProjectionCorrection): Promise<void> {
		// A refusal thrown here is the promise's rejection, as the api's 403 or 422 would be.
		return new Promise<void>((resolve) => {
			correctProjection(this.household, correction, this.now());
			resolve();
		});
	}

	/** The Plans view (MA-222): worked out from the plans as they stand; its middle path is a stored run of the
	 * figure set's, where it holds one for them (`./plans.ts`). */
	plans(horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency): Promise<Plans> {
		return Promise.resolve(buildPlans(this.household, horizon, money, currency));
	}

	changePlan(change: PlanChange): Promise<void> {
		return new Promise<void>((resolve) => {
			setPlanStatus(this.household, change, this.now());
			resolve();
		});
	}

	/** This month's budget (MA-263): November as the figure set has it, with the pot while its way stands. */
	budgetMonth(currency: DisplayCurrency): Promise<BudgetMonth> {
		return Promise.resolve(buildBudgetMonth(this.household, currency));
	}

	/** An admin's Undo from the Budget page: the way stays in the history with its audit row, written "in place". */
	undoWay(id: string): Promise<void> {
		return new Promise<void>((resolve) => {
			undoWay(this.household, id, this.now(), 'in place');
			resolve();
		});
	}
}

/** Which household the stub starts with: `?stub=empty` in the address opens the app with no records, to see the empty
 * states; anything else is the illustrative household. */
export function startsEmpty(search: string): boolean {
	return new URLSearchParams(search).get('stub') === 'empty';
}

/** Who the stubbed session is signed in as: `?as=asha` in the address opens the app as Asha, a member who is not an
 * admin, to see what she sees; anything else is the owner. */
export function signedInAs(search: string): string | undefined {
	return new URLSearchParams(search).get('as') ?? undefined;
}
