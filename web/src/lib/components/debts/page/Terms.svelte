<script lang="ts">
	// A debt's terms in one line (MA-496): whose it is, its payment, and the month it ends as the drawing has it, never as an
	// older note on the record says it. The dot stays with the word before it, and the month with its year.
	import Money from '#lib/components/records/Money.svelte';
	import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';

	let { debt, until, more }: { debt: DebtOnPage; until: string; more?: string | undefined } = $props();
	const small = $derived(until.replace('To be paid off', 'payoff').replace(/^[A-Z]/, (c) => c.toLowerCase()));
</script>

{debt.who}&nbsp;·
{#if debt.pay}
	<Money fig={debt.pay.own ?? debt.pay.fig} />
	{debt.pay.interestOnly ? 'interest a month' : 'a month'}&nbsp;·
{/if}
<span class="nowrap">{small}</span>{#if more}&nbsp;· <span class="nowrap">{more}</span>{/if}
