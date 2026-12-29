<script lang="ts">
	// What there is to know of the loan in front (MA-496, 1d): its payment, the day it ends with the record's own beside it
	// where the two differ, whose it is, its part of all that is owed, and what its end gives back. Then the way to its page.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Bits from '#lib/components/records/Bits.svelte';
	import Money from '#lib/components/records/Money.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { goneBy, recordSays } from '../bits/ends.ts';
	import { rowOf } from '../facts.ts';
	import { sayMonth, type Loan } from './months.ts';
	import type { Walk } from './walk.svelte.ts';

	let { walk, loan }: { walk: Walk; loan: Loan } = $props();
	const privacy = usePrivacy();
	const end = $derived(loan.end);
	const repaid = $derived(rowOf(walk.page, loan.id)?.repaid);
</script>

<dl class="dr-facts">
	<div>
		<dt>Each month</dt>
		<dd>
			{#if loan.pay}
				<b><Money fig={loan.pay.fig} /></b>
				{#if loan.pay.own}<span><Money fig={loan.pay.own} /></span>{/if}
				{#if loan.pay.interestOnly}<span>interest only</span>{/if}
			{:else}<b>None</b><span>on record</span>{/if}
		</dd>
	</div>
	<div>
		<dt>{end.how === 'payoff' && !goneBy(end) ? 'Planned payoff' : 'Ends'}</dt>
		<dd>
			{#if loan.ends !== null}
				<b>{end.label ?? sayMonth(loan.ends)}</b>
				{#if goneBy(end)}<span>taken as cleared; planned for {end.recorded}</span>
				{:else if end.recorded}<span>{recordSays(end)}</span>{/if}
			{:else if end.recorded}
				<b>{end.recorded}</b><span>its end date on record</span>
			{:else}
				<b>Not known</b><span>no date on record</span>
			{/if}
		</dd>
	</div>
	<div>
		<dt>Whose</dt>
		<dd>
			<b>{loan.who}</b>
			{#if repaid && !privacy.on}<span>{repaid.text}</span>{/if}
		</dd>
	</div>
	{#if loan.pct}
		<div>
			<dt>Of all we owe</dt>
			<dd><b>{loan.pct}</b></dd>
		</div>
	{/if}
</dl>
<p class="dr-say">
	<Bits bits={end.say} />
	{#if end.frees}{loan.pay?.interestOnly ? 'That frees' : 'It frees'}
		<span class="nowrap"><Money fig={end.frees} /></span> a month.{/if}
</p>
<a class="dr-open" href={resolve('/debts/[id]', { id: loan.id })} data-testid={TestIDs.isleOpen}>
	<span>Open its page</span><ChevronRight class="lc" aria-hidden="true" />
</a>
