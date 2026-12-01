/** The Assets filters and the kinds opened under More (MA-217): kept for the visit, so going from the list to a record
 * and back, or to another page and back, keeps them. They change the view only, never a record. */
import { SvelteSet } from 'svelte/reactivity';
import { NO_FILTERS, type AssetFilters } from '#lib/wealth/records.ts';

class AssetsView {
	filters = $state<AssetFilters>({ ...NO_FILTERS });
	/** The kinds whose folded rows are shown. */
	readonly opened = new SvelteSet<string>();

	set(next: Partial<AssetFilters>): void {
		this.filters = { ...this.filters, ...next };
	}

	clear(): void {
		this.filters = { ...NO_FILTERS };
	}

	get filtered(): boolean {
		return this.filters.kind !== 'all' || this.filters.country !== 'all' || this.filters.matures !== 'any';
	}

	toggle(kind: string): void {
		if (this.opened.has(kind)) this.opened.delete(kind);
		else this.opened.add(kind);
	}
}

export const assetsView = new AssetsView();
