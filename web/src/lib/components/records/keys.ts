/** The keys of a list of records (MA-217, MA-381): Tab reaches it, the arrows, Home and End move between its records and
 * its kinds' heads, Enter opens one, and Escape goes back to the page's summary. */

import { tick } from 'svelte';

/** What the arrows move between: a record, by its row or its name (MA-491), a kind's head, and a kind's Show all. */
export const KEY_STOPS = 'a.rr, a.lt-nm, button.l5-kth, button.ll-all';

/** Where the arrows go from `at` among `count` stops; undefined for a key the list does not take. */
export function stepTo(key: string, at: number, count: number): number | undefined {
	if (key === 'ArrowDown') return Math.min(count - 1, at + 1);
	if (key === 'ArrowUp') return Math.max(0, at - 1);
	if (key === 'Home') return 0;
	if (key === 'End') return count - 1;
	return undefined;
}

/** Brings a kind's head into view once the page has settled, for an address that names a kind with no list to open. */
export function bringIn(find: () => Element | null | undefined): void {
	void tick().then(() => {
		requestAnimationFrame(() => find()?.scrollIntoView({ block: 'start' }));
	});
}
