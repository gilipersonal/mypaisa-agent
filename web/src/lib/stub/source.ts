/** The stub behind the wealth pages' seam: every answer is worked out from the stub household when it is asked for, so
 * a record the chat has just confirmed is in the next read. */
import type { WealthSource } from '#lib/api/wealth.ts';
import type { BudgetAsk, BudgetCorrection, BudgetMonth, BudgetView } from '#lib/wealth/budget.ts';
import type { Rates } from '#lib/formatting/fx.ts';
import type { BudgetForecast } from '#lib/wealth/forecast.ts';
import type { DisplayCurrency, InvestedOwed, Overview, OwnOwe } from '#lib/wealth/overview.ts';
import type { Horizon, MoneyBasis, Projection, ProjectionCorrection } from '#lib/wealth/projection.ts';
import type { PlanChange, Plans } from '#lib/wealth/plans.ts';
import type { Portfolio } from '#lib/wealth/portfolio.ts';
import type {
	AssetFilters,
	AssetsPage,
	DebtsPage,
	InvestmentsPage,
	Kept,
	RecordCorrection,
	RecordSheet
} from '#lib/wealth/records.ts';
import { buildAssets, clock } from './assets.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { dayLabel } from './dates.ts';
import { buildDebts, buildDebtSheet } from './debts.ts';
import { correctRecord } from './record-correct.ts';
import type { StubHousehold } from './household.ts';
import { buildInvestedOwed, buildOwnOwe } from './home-charts.ts';
import { buildOverview, type HomeReview } from './overview.ts';
import { buildBudgetForecast, type ForecastRun } from './forecast.ts';
import { buildBudgetMonth } from './budget.ts';
import { buildBudget, type StatementStage } from './budget-page.ts';
import { correctBudget, undoBudget } from './budget-plan.ts';
import { undoWay } from './ways.ts';
import { setPlanStatus } from './plan-state.ts';
import { buildPlans } from './plans.ts';
import { buildPortfolio } from './portfolio.ts';
import { buildProjection, correctProjection } from './projection.ts';

export class StubWealthSource implements WealthSource {
	constructor(
		private readonly household: StubHousehold,
		/** The clock a correction's audit line reads; a test passes its own. */
		private readonly now: () => Date = () => new Date(),
		/** Which of the evening's runs the Budget forecast shows (`./forecast.ts`): the school fees just saved, unless
		 * the session opens on a later state. */
		private readonly forecastRun: ForecastRun = 'R1',
		/** The Budget page's review states (MA-96): November before it closed, and a read or a Save that fails. */
		private readonly budgetReview: BudgetReview = {},
		/** How the Assets and Debts reads behave (`recordsMode`): as they are, slow, failing, or with three prices a
		 * close behind. */
		private readonly records?: RecordsMode,
		/** Home's review states (MA-95): the cash flow and what moved net worth on another day or month (`homeReviewOf`). */
		private readonly homeReview: HomeReview = {}
	) {}

	#budgetReads = 0;
	/** A read of the records, as the mode asks: after a pause, or refused as the api's 503 would be. */
	#read<T>(make: () => T): Promise<T> {
		if (this.records === 'fail') return Promise.reject(new Error('The records could not be read.'));
		if (this.records === 'slow')
			return new Promise((resolve) =>
				setTimeout(() => {
					resolve(make());
				}, 4000)
			);
		return Promise.resolve(make());
	}

	assets(view: string, currency: DisplayCurrency, filters: AssetFilters): Promise<AssetsPage> {
		return this.#read(() => buildAssets(this.household, view, currency, filters, this.records === 'behind'));
	}

	/** The Portfolio card (MA-36) reads as the records do: slow, failing or three prices a close behind with them. */
	portfolio(view: string, currency: DisplayCurrency): Promise<Portfolio> {
		return this.#read(() => buildPortfolio(this.household, view, currency, this.records === 'behind'));
	}

	asset(id: string, currency: DisplayCurrency): Promise<RecordSheet> {
		return this.#read(() => buildAssetSheet(this.household, id, currency, this.records === 'behind'));
	}

	debts(view: string, currency: DisplayCurrency): Promise<DebtsPage> {
		return this.#read(() => buildDebts(this.household, view, currency));
	}

	debt(id: string, currency: DisplayCurrency): Promise<RecordSheet> {
		return this.#read(() => buildDebtSheet(this.household, id, currency));
	}

	/** Only the api answers it (MA-459): household-v5 holds no investment account, and no stub stands in for one. */
	investments(): Promise<InvestmentsPage> {
		return Promise.reject(new Error(INVESTMENTS_ON_API));
	}

	/** Keeps the correction and its audit row, or rejects with the reason (`./record-correct.ts`). */
	correctRecord(correction: RecordCorrection): Promise<Kept> {
		return new Promise<Kept>((resolve) => {
			const at = this.now();
			correctRecord(this.household, correction, at);
			const { me, today, recordCorrections } = this.household;
			resolve({
				version: recordCorrections.length,
				changed: true,
				by: this.household.member(me)?.name ?? me,
				day: dayLabel(today),
				time: clock(at)
			});
		});
	}

	rates(): Promise<Rates> {
		return Promise.resolve(this.household.rates);
	}

	overview(view: string, currency: DisplayCurrency): Promise<Overview> {
		return Promise.resolve(buildOverview(this.household, view, currency, this.homeReview));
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

	/** This month's budget (MA-263): December as the figure set has it, with the pot while its way stands. */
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

	/** The Budget page (MA-96), worked out from the household as it stands. A review state may hold the first read,
	 * fail it, fail every read after the first, or take a few seconds over every read after the first. */
	budget(ask: BudgetAsk): Promise<BudgetView> {
		this.#budgetReads += 1;
		const first = this.#budgetReads === 1;
		const { read, statements } = this.budgetReview;
		if (read === 'loading') return new Promise<BudgetView>(() => undefined);
		if (read === 'fail' || (read === 'refail' && !first)) return Promise.reject(new Error(BUDGET_UNREAD));
		const view = () => buildBudget(this.household, ask, this.now(), statements);
		if (read === 'slow' && !first)
			return new Promise<BudgetView>((resolve) => {
				setTimeout(() => {
					resolve(view());
				}, SLOW_MS);
			});
		return Promise.resolve(view());
	}

	correctBudget(correction: BudgetCorrection): Promise<void> {
		return new Promise<void>((resolve) => {
			if (this.budgetReview.save === 'unreached') throw new Error(UNREACHED);
			correctBudget(this.household, correction.id, correction.value, this.now(), correction.seen);
			resolve();
		});
	}

	undoBudget(id: string): Promise<void> {
		return new Promise<void>((resolve) => {
			undoBudget(this.household, id, this.now(), 'in place');
			resolve();
		});
	}
}

/** What every investment together says when a page asks the stub for it (MA-459). */
export const INVESTMENTS_ON_API = 'Investments are read from the api; the stub holds none.';
/** What a refused Save says when the service cannot be reached (board 20, in the correction row's own words). */
export const UNREACHED = 'MyPaisa could not be reached. Nothing has changed; your figure is still here.';
export const BUDGET_UNREAD = 'The budget could not be read.';
/** How long a read again takes in the `slow` review state, so its banner can be seen. */
export const SLOW_MS = 4000;

/** The Budget page's review states, from the address (MA-96): `?statements=waiting|partly|in` puts November back
 * before it closed; `?budget=loading|fail|refail|slow` holds, fails or slows its reads; `?budget=unreached` refuses
 * every Save as if MyPaisa could not be reached. */
export interface BudgetReview {
	statements?: StatementStage | undefined;
	read?: 'loading' | 'fail' | 'refail' | 'slow' | undefined;
	save?: 'unreached' | undefined;
}

export function budgetReviewOf(search: string): BudgetReview {
	const params = new URLSearchParams(search);
	const asked = params.get('budget');
	const statements = params.get('statements');
	return {
		...(statements === 'waiting' || statements === 'partly' || statements === 'in' ? { statements } : {}),
		...(asked === 'loading' || asked === 'fail' || asked === 'refail' || asked === 'slow' ? { read: asked } : {}),
		...(asked === 'unreached' ? { save: 'unreached' as const } : {})
	};
}

/** Which household the stub starts with: `?stub=empty` in the address opens the app with no records, to see the empty
 * states; anything else is the illustrative household. */
export function startsEmpty(search: string): boolean {
	return new URLSearchParams(search).get('stub') === 'empty';
}

/** How the stub's Assets and Debts reads behave, for seeing their states (MA-217): `?records=slow` reads for four
 * seconds, `?records=fail` cannot read, `?records=behind` has three London prices a close behind; anything else reads
 * as the figure set is. */
export type RecordsMode = 'slow' | 'fail' | 'behind' | undefined;

export function recordsMode(search: string): RecordsMode {
	const mode = new URLSearchParams(search).get('records');
	return mode === 'slow' || mode === 'fail' || mode === 'behind' ? mode : undefined;
}

/** Who the stubbed session is signed in as: `?as=mashu` in the address opens the app as that member of the household
 * (on household-v5, Mashu, who is not an admin), to see what they see; anything else is the set's admin. */
export function signedInAs(search: string): string | undefined {
	return new URLSearchParams(search).get('as') ?? undefined;
}

/** Home's review states (MA-95): `?home=markets-fell`, `net-fell` or `no-prices` shows What moved net worth in that
 * month, and `?home=first-day` shows both new cards on the 1st, before money moves; anything else is Home as it is. */
export function homeReviewOf(search: string): HomeReview {
	const home = new URLSearchParams(search).get('home');
	if (home === 'first-day') return { day: 'first-day', moved: 'first-day' };
	if (home === 'markets-fell' || home === 'net-fell' || home === 'no-prices') return { moved: home };
	return {};
}
