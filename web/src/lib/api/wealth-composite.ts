/** Home, Assets and Debts on the api, with the stub beside them for every page whose backend is not built (MA-388, H1;
 * MA-217, AC8; MA-185; MA-447; MA-477): the api answers Home, the overview, What we own and owe, the rates, Assets and one asset's
 * sheet, and Debts and one debt's sheet, for the member its session names. Home's five cards the api does not compose
 * yet are never drawn from the stub beside real figures (OQ-6, the owner, 13 Dec 2026: "Accept all"): since MA-477 they
 * are on no page until their backend lands, and the empty Home closes up around them; Assets hides nothing (the owner, 14 Dec 2026: "Nothing to hide"), and Debts are
 * shown to everyone, viewers included (the owner, 20 Dec 2026). A correction in place
 * to a record is the api's too (MA-459). Every other method is the stub's (the chat's Portfolio card, Projection, Plans,
 * Budget and the rest).
 * Shared by both doors (lesson 48): no Svelte, no Svelte Query, no `import.meta.env`, nothing from `#lib/stub/`. */
import type { Rates } from '../formatting/fx.ts';
import type { BudgetAsk, BudgetCorrection, BudgetMonth, BudgetView } from '../wealth/budget.ts';
import type { BudgetForecast } from '../wealth/forecast.ts';
import type { Home } from '../wealth/home.ts';
import type { CardRow, DisplayCurrency, InvestedOwed, Overview, OwnOwe, WealthCard } from '../wealth/overview.ts';
import type { PlanChange, Plans } from '../wealth/plans.ts';
import type { Portfolio } from '../wealth/portfolio.ts';
import type { Horizon, MoneyBasis, Projection, ProjectionCorrection } from '../wealth/projection.ts';
import type { AssetFilters, AssetsPage, DebtsPage, Kept, RecordCorrection, RecordSheet } from '../wealth/records.ts';
import type { ApiReads } from './wealth-api.ts';
import type { WealthSource } from './wealth.ts';

/** Home's cards that wait for their backend, by id: what's due, the month's cash flow, what moved net worth, where the
 * saving went, and invested against owed. The api keeps a place for each (a held card, `id` only). */
export const WAITING_CARDS = ['due', 'cash-flow', 'moved', 'saving', 'invested-owed'] as const;

/** What Invested against owed answers while it waits: its card is hidden, so nothing should ask. */
export const INVESTED_OWED_WAITS = 'Invested against owed is hidden until its backend lands (OQ-6).';

function waiting(id: string): boolean {
	return (WAITING_CARDS as readonly string[]).includes(id);
}

/** The place the api keeps for a card that waits for its backend. */
export function heldCard(id: string): WealthCard {
	return { id, title: '', aside: '', parts: [] };
}

/** The stub's overview as the api composes it: a row of waiting cards only is dropped, every other waiting card is held
 * in its place, and nothing else changes. The golden files the parity gate compares the api with are written through
 * it (`#lib/stub/golden-home.test.ts`; kept until the owner retires them, lesson 41). */
export function heldOverview(stub: Overview): Overview {
	const rows = stub.rows
		.filter((row) => !row.columns.every((column) => column.every((card) => waiting(card.id))))
		.map((row) => ({
			...row,
			columns: row.columns.map((column) => column.map((card) => (waiting(card.id) ? heldCard(card.id) : card)))
		}));
	return { ...stub, rows };
}

/** The api's overview with the waiting cards hidden (Home charts, block 7, composeOverview's old rule for a card the
 * api leaves out): a row left with no card goes, a column left empty goes, and a two-column row left with one column is
 * one. Every other card keeps its order and its column, and every field beside the rows (the hero, the views, the head,
 * the foot, `masked`) is the api's. */
export function hideWaiting(api: Overview): Overview {
	const rows: CardRow[] = [];
	for (const row of api.rows) {
		const columns = row.columns
			.map((column) => column.filter((card) => !waiting(card.id)))
			.filter((column) => column.length > 0);
		if (columns.length === 0) continue;
		rows.push({ ...row, layout: columns.length === 1 ? 'one' : row.layout, columns });
	}
	return { ...api, rows };
}

/** The wealth seam (`AppShell.svelte`): Home, Assets and Debts from the api, every page with no backend yet from the stub. */
export class CompositeWealthSource implements WealthSource {
	constructor(
		private readonly api: ApiReads,
		private readonly stub: WealthSource
	) {}

	/** The api's (MA-477): the stub has no such page. */
	home(view: string, currency: DisplayCurrency): Promise<Home> {
		return this.api.home(view, currency);
	}

	/** The api's overview, with the cards that wait for their backend hidden. */
	async overview(view: string, currency: DisplayCurrency): Promise<Overview> {
		return hideWaiting(await this.api.overview(view, currency));
	}

	ownOwe(view: string, currency: DisplayCurrency): Promise<OwnOwe> {
		return this.api.ownOwe(view, currency);
	}

	rates(): Promise<Rates> {
		return this.api.rates();
	}

	/** The api's (MA-459): every record's figure on Home, Assets and Debts is read from it, so it is corrected there. */
	correctRecord(correction: RecordCorrection): Promise<Kept> {
		return this.api.correctRecord(correction);
	}

	/** Hidden on Home until its backend lands: never the stub's figures beside the api's. */
	investedOwed(): Promise<InvestedOwed> {
		return Promise.reject(new Error(INVESTED_OWED_WAITS));
	}

	projection(horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency): Promise<Projection> {
		return this.stub.projection(horizon, money, currency);
	}

	correctProjection(correction: ProjectionCorrection): Promise<void> {
		return this.stub.correctProjection(correction);
	}

	plans(horizon: Horizon, money: MoneyBasis, currency: DisplayCurrency): Promise<Plans> {
		return this.stub.plans(horizon, money, currency);
	}

	changePlan(change: PlanChange): Promise<void> {
		return this.stub.changePlan(change);
	}

	budgetForecast(
		horizon: Horizon,
		money: MoneyBasis,
		currency: DisplayCurrency,
		year?: number
	): Promise<BudgetForecast> {
		return this.stub.budgetForecast(horizon, money, currency, year);
	}

	/** The api's (MA-217): a viewer is refused with 403 `not_for_viewers` until MA-396, and the page shows its refusal. */
	assets(view: string, currency: DisplayCurrency, filters: AssetFilters): Promise<AssetsPage> {
		return this.api.assets(view, currency, filters);
	}

	portfolio(view: string, currency: DisplayCurrency): Promise<Portfolio> {
		return this.stub.portfolio(view, currency);
	}

	/** The api's (MA-217), as Assets is. */
	asset(id: string, currency: DisplayCurrency): Promise<RecordSheet> {
		return this.api.asset(id, currency);
	}

	/** The api's (MA-447): Debts are shown to every member, viewers included (the owner, 20 Dec 2026). */
	debts(view: string, currency: DisplayCurrency): Promise<DebtsPage> {
		return this.api.debts(view, currency);
	}

	/** The api's (MA-447), as Debts is. */
	debt(id: string, currency: DisplayCurrency): Promise<RecordSheet> {
		return this.api.debt(id, currency);
	}

	budgetMonth(currency: DisplayCurrency): Promise<BudgetMonth> {
		return this.stub.budgetMonth(currency);
	}

	undoWay(id: string): Promise<void> {
		return this.stub.undoWay(id);
	}

	budget(ask: BudgetAsk): Promise<BudgetView> {
		return this.stub.budget(ask);
	}

	correctBudget(correction: BudgetCorrection): Promise<void> {
		return this.stub.correctBudget(correction);
	}

	undoBudget(id: string): Promise<void> {
		return this.stub.undoBudget(id);
	}
}
