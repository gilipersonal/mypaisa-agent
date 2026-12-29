<script lang="ts">
	// The loan in front, in one glance (MA-496, 1d): the head of the card beside the picture, and on a phone the first line of
	// the sheet that stands on it. At a month walked to it says what is left of it then, or that it is free.
	import Money from '#lib/components/records/Money.svelte';
	import { goneBy } from '../bits/ends.ts';
	import { owedAt } from '../facts.ts';
	import { fullName, sayMonth, untilWord, type Loan } from './months.ts';
	import type { Walk } from './walk.svelte.ts';

	let { walk, loan, phone, head }: { walk: Walk; loan: Loan; phone: boolean; head: string } = $props();
	const free = $derived(walk.free(loan));
	const now = $derived(owedAt(walk.page, loan.id, walk.n) ?? loan.now);
	const own = $derived(walk.page.groups.flatMap((g) => g.rows).find((r) => r.id === loan.id && r.alt)?.fig);
	const until = $derived(untilWord(loan, walk.month));
</script>

{#snippet figure()}<b class="fg">
		{#if free}Free{:else}<Money fig={now} />{/if}
	</b>{/snippet}
{#snippet beside()}
	<span class="al">
		{#if walk.n > 0}{free ? 'since' : 'after'}
			{free ? (loan.end.label ?? '') : sayMonth(walk.month)}{:else if own}<Money fig={own} />{/if}
	</span>
{/snippet}

<div class="dr-hd" class:phone>
	{#if phone}
		<h3 class="nm">{loan.short}</h3>
		{@render figure()}
		<span class="no">{until}</span>
		{@render beside()}
	{:else}
		<span class="kd">{head}</span>
		<h3 class="nm">{loan.short === loan.title ? fullName(loan) : loan.by}</h3>
		{@render figure()}
		{@render beside()}
		<span class="no">{free && !goneBy(loan.end) ? 'You are free of this' : until}</span>
	{/if}
</div>
