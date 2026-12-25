<script lang="ts">
	// What pays out next (MA-477, the pick 1a): the five soonest, ticked once the month shown has seen them paid, with what
	// they have paid by then. Each day is a way to its month. When there are more than the five the words say where,
	// and never when: some of those may have paid by this month too.
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Payouts } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { isPaid, paidBy } from './cards.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import MonthPill from './MonthPill.svelte';

	let { choice, payouts }: { choice: HomeChoice; payouts: Payouts } = $props();
	const uid = $props.id();
	const n = $derived(payouts.items.length);
	const by = $derived(paidBy(payouts, choice.at));
	/** A policy's sum assured is no deposit. */
	const noun = $derived(payouts.items.some((p) => p.note !== undefined) ? 'payout' : 'deposit');
</script>

<section class="mp-card hm-c hm-pay" aria-labelledby="{uid}-t">
	<CardHead
		id="{uid}-t"
		title={choice.ahead ? `Paying out by ${choice.month.label}` : 'Paying out next'}
		href="/assets/kind/deposits"
		link="Deposits"
	>
		{#snippet sub()}
			{#if !choice.ahead}
				<Amount fig={payouts.total} /> from the next {n === 1 ? noun : `${String(n)} ${noun}s`}
			{:else if !by.last}
				Nothing yet. The first is {by.next?.day}
			{:else if by.next}
				{by.count} paid, <Amount fig={by.last.soFar} />. Next is {by.next.day}
			{:else if payouts.more > 0}
				These {n} paid, <Amount fig={by.last.soFar} />. {payouts.more} more in Assets
			{:else}
				{n === 1 ? 'Paid' : `All ${String(n)} paid`}, <Amount fig={by.last.soFar} />. No others listed yet
			{/if}
		{/snippet}
	</CardHead>
	<ul class="hm-rows">
		{#each payouts.items as p (p.id)}
			{@const paid = isPaid(p, choice.at)}
			<li class="hm-p" class:done={paid} class:next={p === by.next} data-testid={TestIDs.homePayout}>
				<i class="hm-due"><Check class="lc" aria-hidden="true" /></i>
				<a class="hm-n hm-open" href={resolve(p.href)} title={p.name} data-testid={TestIDs.homeRecord}>
					<span>{p.name}</span>
				</a>
				<span class="hm-v"><Amount fig={p.gets} /></span>
				<span class="hm-s">
					{p.whose}{#if p.note}{p.whose ? ' · ' : ''}{p.note}{/if}{#if paid}<span class="sr-only">, paid out</span>{/if}
				</span>
				<span class="hm-e"><MonthPill {choice} words={p.day} month={p.atMonth} /></span>
			</li>
		{/each}
	</ul>
</section>
