<script lang="ts">
	// One loan, in the sheet over the page (MA-497, 3a): what is left of it at the month shown, its payment, when it is paid
	// off, how much of what is owed it is, and how much of it is repaid. Its own page is one press on.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeLoan } from '#lib/wealth/home.ts';
	import type { IsleStone, Isle } from '#lib/wealth/isles.ts';
	import { leftAt } from '../month/cards.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import MonthPill from '../month/MonthPill.svelte';

	let {
		choice,
		loan,
		stone,
		kinds,
		onall
	}: {
		choice: HomeChoice;
		loan: HomeLoan;
		stone: IsleStone | undefined;
		kinds: readonly Isle[];
		/** Every loan; left out when this is the only one. */
		onall: (() => void) | undefined;
	} = $props();
	const left = $derived(leftAt(loan, choice.at));
	const change = $derived(left ? left.change : loan.cleared);
	const under = $derived(kinds.find((k) => k.id === stone?.on)?.label);
	const pct = (share: number) => `${(share * 100).toFixed(1)}%`;
</script>

<p class="hi-big">
	{#if left}<Amount fig={left.fig} />{:else}Paid off{/if}
	{#if change}<Lit {change} />{/if}
</p>
<p class="hi-sub">
	{left ? (choice.ahead ? `left in ${choice.month.label}` : 'left to pay today') : `by ${choice.month.label}`}
</p>
<dl class="hi-facts">
	<div>
		<dt>Each month</dt>
		<dd>
			{#if loan.payment}<Amount fig={{ ...loan.payment, post: '' }} />{:else}None{/if}
		</dd>
		{#if loan.stays}<dd class="hi-no">{loan.stays}</dd>{/if}
	</div>
	<div>
		<dt>Paid off</dt>
		<dd>
			{#if loan.endLabel}<MonthPill {choice} words={loan.endLabel} month={loan.atMonth} />{:else}{loan.ends}{/if}
		</dd>
		{#if loan.endLabel}<dd class="hi-no">if every payment is made</dd>{/if}
	</div>
	{#if loan.part !== undefined}
		<div>
			<dt>Of what is owed</dt>
			<dd>{pct(loan.part)}</dd>
			<dd class="hi-no">today</dd>
		</div>
	{/if}
	{#if stone?.repaid !== undefined}
		<div>
			<dt>Repaid so far</dt>
			<dd>{pct(stone.repaid)}</dd>
			<dd class="hi-no">of what was borrowed</dd>
		</div>
	{/if}
</dl>
{#if under}<p class="hi-note">It hangs under {under}: it bought a home.</p>{/if}
<div class="hi-goes">
	<a class="isl-more" href={resolve(loan.href)} data-testid={TestIDs.homeRecord}>
		Open {loan.short}<ChevronRight class="lc" aria-hidden="true" />
	</a>
	{#if onall}
		<button type="button" class="isl-more" onclick={onall}>
			All {choice.page.loans.length} loans<ChevronRight class="lc" aria-hidden="true" />
		</button>
	{/if}
</div>
