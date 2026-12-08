/** What Assets and Debts keep for the visit (MA-217, MA-381): the kind opened (one at a time), the order its first rows
 * take, and the filters of a kind's page of its own. Going to a record or to a kind's page and back keeps them, so
 * Back returns to Assets with Deposits still open. They change the view only, never a record. */
import { NO_FILTERS, type AssetFilters } from '#lib/wealth/records.ts';
import type { RowOrder } from './kinds.ts';

class ListView {
	/** The kind opened in the page; one at a time. */
	open = $state<string | undefined>(undefined);
	/** The order of the opened kind's first rows: it only reorders them, never adds any. */
	order = $state<RowOrder>('largest');

	/** Opens a kind, closing the one open, or closes it when it is the one open. */
	toggle(kind: string): void {
		this.open = this.open === kind ? undefined : kind;
		this.order = 'largest';
	}
}

class AssetsView extends ListView {
	/** A kind's page's filters: the kind is the page's own; Country narrows it. */
	filters = $state<AssetFilters>({ ...NO_FILTERS });

	set(next: Partial<AssetFilters>): void {
		this.filters = { ...this.filters, ...next };
	}

	clear(): void {
		this.filters = { ...NO_FILTERS };
	}

	get filtered(): boolean {
		return this.filters.country !== 'all' || this.filters.matures !== 'any';
	}
}

export const assetsView = new AssetsView();
export const debtsView = new ListView();
