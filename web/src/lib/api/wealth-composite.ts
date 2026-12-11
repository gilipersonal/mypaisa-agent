/** Home and Assets on the api, with the stub beside it (MA-388, H1; MA-217, AC8): the api answers the overview, What
 * we own and owe, the rates, Assets and one asset's sheet; five Home cards it does not compose yet stay on the stub,
 * each in its own place on the page. The api names the place of the cards it keeps for the stub with a held card (`id`
 * only); the stub's card goes in there. Every other method is the stub's (Debts, the Portfolio card and the rest),
 * except a correction in place, which waits for MA-28 (the owner, 11 Dec 2026, D4).
 * Shared by both doors (lesson 48): no Svelte, no Svelte Query, no `import.meta.env`, nothing from `#lib/stub/`. */
import type { Rates } from '../formatting/fx.ts';
import type { BudgetAsk, BudgetCorrection, BudgetMonth, BudgetView } from '../wealth/budget.ts';
import type { BudgetForecast } from '../wealth/forecast.ts';
import type { CardRow, DisplayCurrency, InvestedOwed, Overview, OwnOwe, WealthCard } from '../wealth/overview.ts';
import type { PlanChange, Plans } from '../wealth/plans.ts';
import type { Portfolio } from '../wealth/portfolio.ts';
import type { Horizon, MoneyBasis, Projection, ProjectionCorrection } from '../wealth/projection.ts';
import type { AssetFilters, AssetsPage, DebtsPage, RecordSheet } from '../wealth/records.ts';
import type { ApiReads } from './wealth-api.ts';
import type { WealthSource } from './wealth.ts';

/** The cards the stub still draws on Home in api mode, by id: what's due, the month's cash flow, what moved net worth,
 * where the saving went, and invested against owed. */
export const STUBBED_CARDS = ['due', 'cash-flow', 'moved', 'saving', 'invested-owed'] as const;

/** What a correction in place says in api mode until MA-28 brings its route (D4). */
export const SAVE_WAITS = 'Saving a correction here comes with MA-28. Nothing has changed; your figure is still here.';

function stubbed(id: string): boolean {
	return (STUBBED_CARDS as readonly string[]).includes(id);
}

/** The place the api keeps for a card the stub draws. */
export function heldCard(id: string): WealthCard {
	return { id, title: '', aside: '', parts: [] };
}

function cardsOf(rows: readonly CardRow[]): WealthCard[] {
	return rows.flatMap((row) => row.columns.flat());
}

/** The stub's overview as the api composes it: a row of stubbed cards only is dropped, every other stubbed card is
 * held in its place, and nothing else changes. The golden files the parity gate compares the api with are written
 * through it (`#lib/stub/golden-home.test.ts`). */
export function heldOverview(stub: Overview): Overview {
	const rows = stub.rows
		.filter((row) => !row.columns.every((column) => column.every((card) => stubbed(card.id))))
		.map((row) => ({
			...row,
			columns: row.columns.map((column) => column.map((card) => (stubbed(card.id) ? heldCard(card.id) : card)))
		}));
	return { ...stub, rows };
}

function sameIds(a: readonly WealthCard[], b: readonly WealthCard[]): boolean {
	return a.length === b.length && a.every((card, i) => card.id === b[i]?.id);
}

/** The page in api mode. When the api's cards are the stub's own, in the stub's order, the stub's rows are the
 * skeleton (so the cards the api drops, what moved and invested against owed, keep their rows) with the api's card in
 * every place that is not stubbed. Otherwise the api's rows lead: each held card becomes the stub's, a held card the
 * stub lacks goes, and so do the columns and rows left empty; a two-column row left with one column is one. Every
 * field beside the rows (the hero, the views, the head, the foot, `masked`) is the api's. */
export function composeOverview(api: Overview, stub: Overview): Overview {
	const fromApi = new Map(cardsOf(api.rows).map((card) => [card.id, card]));
	const fromStub = new Map(cardsOf(stub.rows).map((card) => [card.id, card]));
	const apiOwn = cardsOf(api.rows).filter((card) => !stubbed(card.id));
	const stubOwn = cardsOf(stub.rows).filter((card) => !stubbed(card.id));
	if (sameIds(apiOwn, stubOwn)) {
		const rows = stub.rows.map((row) => ({
			...row,
			columns: row.columns.map((column) =>
				column.map((card) => (stubbed(card.id) ? card : (fromApi.get(card.id) ?? card)))
			)
		}));
		return { ...api, rows };
	}
	const rows: CardRow[] = [];
	for (const row of api.rows) {
		const columns = row.columns
			.map((column) =>
				column.flatMap((card) => {
					if (!stubbed(card.id)) return [card];
					const drawn = fromStub.get(card.id);
					return drawn ? [drawn] : [];
				})
			)
			.filter((column) => column.length > 0);
		if (columns.length === 0) continue;
		rows.push({ ...row, layout: columns.length === 1 ? 'one' : row.layout, columns });
	}
	return { ...api, rows };
}

/** The wealth seam in api mode (`AppShell.svelte` chooses it when `VITE_WEALTH_SOURCE` is `api`). */
export class CompositeWealthSource implements WealthSource {
	constructor(
		private readonly api: ApiReads,
		private readonly stub: WealthSource
	) {}

	/** The api's overview first, then the stub's for the view the api answered (a view without a tab is the
	 * household's), composed. */
	async overview(view: string, currency: DisplayCurrency): Promise<Overview> {
		const api = await this.api.overview(view, currency);
		const stub = await this.stub.overview(api.view, currency);
		return composeOverview(api, stub);
	}

	ownOwe(view: string, currency: DisplayCurrency): Promise<OwnOwe> {
		return this.api.ownOwe(view, currency);
	}

	rates(): Promise<Rates> {
		return this.api.rates();
	}

	/** Refused until MA-28: the api has no correction route yet, and the stub's would move a figure the api never sees. */
	correctRecord(): Promise<void> {
		return Promise.reject(new Error(SAVE_WAITS));
	}

	investedOwed(view: string, currency: DisplayCurrency): Promise<InvestedOwed> {
		return this.stub.investedOwed(view, currency);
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

	debts(view: string, currency: DisplayCurrency): Promise<DebtsPage> {
		return this.stub.debts(view, currency);
	}

	debt(id: string, currency: DisplayCurrency): Promise<RecordSheet> {
		return this.stub.debt(id, currency);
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
