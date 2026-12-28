/** Figures that roll where they stand when theirs change (MA-477; MA-492 for the lit ones): OwedLine's two together, and a
 * lit figure's own. While `still` says so (a finger on the line, amounts hidden) and in another currency they are simply
 * the new ones. */
import { untrack } from 'svelte';
import type { Currency, Decimal } from '#lib/formatting/money.ts';
import type { CountEnv } from '#lib/components/loading/count.ts';
import { rollTo } from './roll.ts';

export interface Standing {
	currency: Currency;
	figures: readonly Decimal[];
}

/** Called while its component is made, as an effect is. */
export function rolled(
	now: () => Standing,
	still: () => boolean,
	env?: Pick<CountEnv, 'reduced' | 'frame' | 'cancel'>
): { readonly figures: readonly Decimal[] } {
	let rolling = $state.raw<readonly Decimal[] | undefined>();
	let was = untrack(now);
	$effect(() => {
		const to = now();
		const straight = still();
		return untrack(() => {
			const from = rolling ?? was.figures;
			const alike = was.currency === to.currency;
			was = to;
			if (straight || !alike) {
				rolling = undefined;
				return;
			}
			return rollTo(from, to.figures, (figures) => (rolling = figures), env);
		});
	});
	return {
		get figures() {
			return rolling ?? now().figures;
		}
	};
}
