<script lang="ts">
	// The months so far (MA-96, board 1): each month's surplus, newest first, the one on screen marked; a tap shows it.
	// The months ahead are the Budget forecast's, on the Projection. A list that grows by a month a month never runs on
	// (MA-381, option a): eight months (five on a phone), then the rest as one line and "Show all", in the page.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import type { BudgetMonthRow } from '#lib/wealth/budget.ts';
	import BudgetSaid from './BudgetSaid.svelte';
	import Fold from './Fold.svelte';
	import { limitFor } from './tiles.ts';

	let {
		months,
		current,
		note,
		compact,
		onPick
	}: {
		months: readonly BudgetMonthRow[];
		current: string;
		note: string;
		/** Under 600 px: five months before "Show all", not eight. */
		compact: boolean;
		onPick: (id: string) => void;
	} = $props();
</script>

<section class="mp-card cpad bud-months" aria-labelledby="bud-months-h">
	<div class="ctl">
		<h2 id="bud-months-h" class="mp-hl pp">The months so far</h2>
		<span class="mp-foot mp-ink2">surplus, take-home</span>
	</div>
	<div class="lg">
		<Fold rows={months} limit={limitFor(compact)} noun="months" key={(m: BudgetMonthRow) => m.id}>
			{#snippet item(m: BudgetMonthRow)}
				<button
					type="button"
					class="lgl"
					class:sel={m.id === current}
					aria-current={m.id === current ? 'true' : undefined}
					onclick={() => {
						onPick(m.id);
					}}
				>
					<span class="grow1">
						<span class="ltl">
							<span class="mp-sub mp-w6">{m.label}</span>
							<span class="mp-chip chip-s {m.open ? 'mp-hold' : 'mp-neutral'}">{m.open ? 'Open' : 'Closed'}</span>
						</span>
						<span class="mp-foot mp-ink2"><BudgetSaid parts={m.sub} /></span>
					</span>
					<span class="fig"><Amount fig={m.fig} /></span>
					<ChevronRight class="lc chv" aria-hidden="true" />
				</button>
			{/snippet}
		</Fold>
	</div>
	<div class="note">
		<span class="mp-foot grow1">{note}</span>
		<button
			type="button"
			class="mp-btn mp-btn-tinted mp-btn-small"
			onclick={() => {
				void goto(resolve('/projection'));
			}}
		>
			<TrendingUp class="lc lc-s" aria-hidden="true" />Budget forecast
		</button>
	</div>
</section>
