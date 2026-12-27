/** The count of one headline figure (CountUp.svelte), kept apart from what it draws so its effect can be tested. */
import { untrack } from 'svelte';
import type { Decimal } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { browserCountEnv, countUp, type CountEnv, type CountPace } from './count.ts';

export interface Counted {
	fig: Fig;
	/** False where the page has already counted it once. */
	count: boolean;
	/** Amounts are hidden, by the reader or by a document masked for a viewer: there is no count. */
	hidden: boolean;
	pace: CountPace;
}

/** Counts a figure once, as it is first shown. `frame` is what it shows part-way, and nothing once it has landed. A
 * figure put in another currency lands at once: what was counted is not an amount of the new one. Called as a component
 * is made. */
export function countOnce(
	read: () => Counted,
	env: () => CountEnv = browserCountEnv
): { readonly frame: Decimal | undefined } {
	let frame = $state<Decimal | undefined>();
	const currency = $derived(read().fig.currency);
	/** The currency it is counted in, once it has been. */
	let first: string | undefined;
	$effect(() => {
		const now = currency;
		return untrack(() => {
			const { fig, count, hidden, pace } = read();
			if (first !== undefined || !count) return;
			first = now;
			return countUp(fig.amount, (figure) => (frame = figure), hidden, env(), pace);
		});
	});
	return {
		get frame() {
			return frame;
		}
	};
}
