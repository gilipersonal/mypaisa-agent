<script lang="ts">
	// What is left on each loan at the month shown (MA-477, the pick 1a): its bar against what is owed on it today, "Paid
	// off" from the month it ends, and its end as a way to that month. At today every bar is full, so it is a thin line;
	// a loan that never clears is striped, so it is not read by colour alone. Past five loans the first three stay and the
	// rest open over the page (MA-465).
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeLoan } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { leftAt, slid } from './cards.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import MonthPill from './MonthPill.svelte';

	let { choice }: { choice: HomeChoice } = $props();
	const uid = $props.id();
	const loans = $derived(choice.page.loans);
	const first = $derived(loans.slice(0, keptCount(loans.length)));
</script>

{#snippet rows(some: readonly HomeLoan[])}
	<ul class="hm-rows" class:hm-direct={choice.reading !== undefined}>
		{#each some as loan (loan.id)}
			{@const left = leftAt(loan, choice.at)}
			<li class="hm-loan" class:done={!left} data-testid={TestIDs.homeLoan}>
				<a class="hm-n hm-open" href={resolve(loan.href)} title={loan.name} data-testid={TestIDs.homeRecord}>
					<span>{loan.name}</span>
				</a>
				<span class="hm-v">
					{#if left}<Amount fig={left.fig} />{:else}<Check class="lc" aria-hidden="true" />Paid off{/if}
				</span>
				<span class="hm-bar" class:thin={!choice.ahead} class:stays={loan.atMonth === undefined} aria-hidden="true">
					<i style:transform={slid(left?.share ?? 0)}></i>
				</span>
				<span class="hm-s">
					{#if loan.payment}<Amount fig={loan.payment} />{:else}{loan.stays ?? ''}{/if}
				</span>
				<span class="hm-e"><MonthPill {choice} words={loan.ends} month={loan.atMonth} /></span>
			</li>
		{/each}
	</ul>
{/snippet}

<section class="mp-card hm-c hm-loans" aria-labelledby="{uid}-t">
	<CardHead id="{uid}-t" title="What is left on each loan" href="/debts" link="Debts">
		{#snippet sub()}
			{#if choice.ahead}
				<Amount fig={choice.month.owed} /> left in {choice.month.label}, if every payment is made
			{:else}
				<Amount fig={choice.month.owed} />
				{choice.page.debt === 'falls' ? 'today. A bar empties as its loan is paid.' : 'owed today'}
			{/if}
		{/snippet}
	</CardHead>
	{@render rows(first)}
	{#if first.length < loans.length}
		<ShowAll title="What is left on each loan" noun="loans" groups={[{ id: 'all', rows: loans }]} {rows}>
			{#snippet total()}
				{#if choice.ahead}<Amount fig={choice.month.owed} /> left in {choice.month.label}{:else}<Amount
						fig={choice.month.owed}
					/>{/if}
			{/snippet}
		</ShowAll>
	{/if}
</section>
