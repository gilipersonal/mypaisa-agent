/** Where the wealth pages read from (MA-208). Today a stub of the design figure set stands behind it
 * (`#lib/stub/source.ts`; the owner, 25 Nov 2026: the whole UX on stubbed data first); each phase's backend story puts the
 * api behind the same seam, and no page changes. Shared by both doors: types only. */
import type { BudgetMonth, BudgetAsk, BudgetCorrection, BudgetView } from '../wealth/budget.ts';
import type { Rates } from '../formatting/fx.ts';
import type { BudgetForecast } from '../wealth/forecast.ts';
import type { Home } from '../wealth/home.ts';
import type { DisplayCurrency, InvestedOwed, Overview, OwnOwe } from '../wealth/overview.ts';
import type { Horizon, MoneyBasis, Projection, ProjectionCorrection } from '../wealth/projection.ts';
import type { PlanChange, Plans } from '../wealth/plans.ts';
import type { Portfolio } from '../wealth/portfolio.ts';
import type { AssetFilters, AssetsPage, DebtsPage, Kept, RecordCorrection, RecordSheet } from '../wealth/records.ts';

export interface WealthSource {
	/** The day's ECB reference rates every converted figure is at (MA-213): a chat card's pounds are shown in the
	 * member's currency at them. */
	rates(): Promise<Rates>;
	/** Home, pick a month (MA-477): what is owned, what is owed each month until the last loan clears, and what pays out,
	 * for the household or one member's id. A household with no records has no `page`. */
	home(view: string, currency: DisplayCurrency): Promise<Home>;
	/** The Overview for the household (`household`) or one member's id, in the currency the member reads totals in. */
	overview(view: string, currency: DisplayCurrency): Promise<Overview>;
	/** Home's What we own and owe (MA-359): what is owned by kind and owed by loan, on one scale, for the view. */
	ownOwe(view: string, currency: DisplayCurrency): Promise<OwnOwe>;
	/** Home's Invested against owed (MA-359): the plan's path of what is invested and what is owed, the month one passes
	 * the other and where the growth comes from at each horizon. The household's, in pounds, as the run is. */
	investedOwed(view: string, currency: DisplayCurrency): Promise<InvestedOwed>;
	/** The Projection's Net worth view (MA-224): the fan to a horizon in years, in each year's money or today's, in the
	 * currency the member reads totals in. The whole household's; there is no member's view of it. */
	projection(horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency): Promise<Projection>;
	/** An admin's correction in place to one of the Projection's figures: an assumption or a plan item. It is refused
	 * for a member who is not an admin, and for a value the figure cannot take; the next read shows it. */
	correctProjection(correction: ProjectionCorrection): Promise<void>;
	/** The Projection's Plans view (MA-222): each plan item on a timeline to the horizon, in the money and currency the
	 * member reads totals in. A plan's figures are corrected through `correctProjection`, naming the figure's part. */
	plans(horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency): Promise<Plans>;
	/** An admin pauses, resumes or ends a plan item in place; refused for a member who is not an admin. */
	changePlan(change: PlanChange): Promise<void>;
	/** The Projection's Budget forecast view (MA-262): each year to a horizon against the admins' floor, in each year's
	 * money or today's, with one year's lines, months and the flows behind its spending; the year the chart leads with
	 * when none is asked for. The whole household's, as the Net worth view is. */
	budgetForecast(
		horizon: Horizon,
		money: MoneyBasis,
		currency: DisplayCurrency,
		year?: number
	): Promise<BudgetForecast>;
	/** Assets (MA-217): the records of what is owned in the view, filtered, with the summary beside them, in the currency
	 * the member reads totals in. */
	assets(view: string, currency: DisplayCurrency, filters: AssetFilters): Promise<AssetsPage>;
	/** The chat's Portfolio card (MA-36): the holdings in the view (funds, shares, ETFs and the silver ETC, never a
	 * pension), each valued at the day's close with its move, in the currency the member reads totals in. A view this
	 * member has no tab for is answered for the household. */
	portfolio(view: string, currency: DisplayCurrency): Promise<Portfolio>;
	/** One asset's sheet; a sheet marked `missing` when no record is at that id. */
	asset(id: string, currency: DisplayCurrency): Promise<RecordSheet>;
	/** Debts (MA-214): the loans and cards in the view, what is coming up, and what is owed and how it runs off. */
	debts(view: string, currency: DisplayCurrency): Promise<DebtsPage>;
	/** One loan's or card's sheet; `missing` when no record is at that id. */
	debt(id: string, currency: DisplayCurrency): Promise<RecordSheet>;
	/** An admin's correction in place to a figure of an asset or a debt (ARCHITECTURE §4.10). Refused for a member who
	 * is not an admin, for a value the figure cannot take, and when the record has moved since the screen showed it;
	 * the refusal's message is the reason, in the words the sheet shows. Kept, it answers who and when (MA-459); the same
	 * `id` sent again writes nothing more. */
	correctRecord(correction: RecordCorrection): Promise<Kept>;
	/** The Budget page's month (MA-263): this month's planned surplus, income and plan, with any line a rearrangement
	 * put in and its audit row, in the currency the member reads totals in. */
	budgetMonth(currency: DisplayCurrency): Promise<BudgetMonth>;
	/** An admin's Undo of a way applied to cover a gap, from its audit row on the Budget page; refused for a member who
	 * is not an admin, and for a way that no longer stands. */
	undoWay(id: string): Promise<void>;
	/** The Budget page (MA-96, board Web v4 · Budget 1a): a month's ledger that adds up to its surplus, what makes each
	 * line, and the months so far, in whose view and currency the member reads it. */
	budget(ask: BudgetAsk): Promise<BudgetView>;
	/** An admin's correction in place on the Budget page: a category's plan or key, or a figure of income. Refused for
	 * a member who is not an admin and for a value the figure cannot take; the next read shows it. */
	correctBudget(correction: BudgetCorrection): Promise<void>;
	/** An admin's Undo, on the Budget page, of a change made to the budget in the chat; refused for a member. */
	undoBudget(id: string): Promise<void>;
}
