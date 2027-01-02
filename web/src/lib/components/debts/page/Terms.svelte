<script lang="ts">
	// A debt's terms in one line (MA-496): whose it is, its payment, and the month it ends as the drawing has it, never as an
	// older note on the record says it. The dots between them are the
	// style's (`.dr-terms`), which leaves none at the end of a line; the month stays with its year.
	import Money from '#lib/components/records/Money.svelte';
	import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';

	let { debt, until, more }: { debt: DebtOnPage; until: string; more?: string | undefined } = $props();
	const small = $derived(until.replace('To be paid off', 'payoff').replace(/^[A-Z]/, (c) => c.toLowerCase()));
</script>

<span class="dr-terms">
	<span>{debt.who}</span>
	{#if debt.pay}
		<span>
			<Money fig={debt.pay.own ?? debt.pay.fig} />
			{debt.pay.interestOnly ? 'interest a month' : 'a month'}
		</span>
	{/if}
	<span class="nowrap">{small}</span>
	{#if more}<span class="nowrap">{more}</span>{/if}
</span>
