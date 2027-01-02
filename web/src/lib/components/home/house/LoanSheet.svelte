<script lang="ts">
	// One loan, in the sheet over the page (MA-504, h1): what it bought or is, what is left of it at the month shown, its
	// payment, when it is paid off, how much of what is owed it is, whose it is and how much of it is repaid. Its own page is
	// one press on.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import Pic from '#lib/pictures/Pic.svelte';
	import { countryFor, debtOf, repaidOf } from '#lib/pictures/tone.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeLoan } from '#lib/wealth/home.ts';
	import type { IsleStone } from '#lib/wealth/isles.ts';
	import { leftAt } from '../month/cards.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import MonthPill from '../month/MonthPill.svelte';

	let {
		choice,
		loan,
		stone,
		onall
	}: {
		choice: HomeChoice;
		loan: HomeLoan;
		/** What the page's other copy of it says: how much is repaid, and whether it bought a home. */
		stone: IsleStone | undefined;
		/** Every loan; left out when this is the only one. */
		onall: (() => void) | undefined;
	} = $props();
	const privacy = usePrivacy();
	const left = $derived(leftAt(loan, choice.at));
	const change = $derived(left ? left.change : loan.cleared);
	const pct = (share: number) => `${(share * 100).toFixed(1)}%`;
</script>

<div class="hh-loan">
	<div>
		<p class="hh-big">
			{#if left}<Amount fig={left.fig} />{:else}Paid off{/if}
			{#if change}<Lit {change} />{/if}
		</p>
		<p class="hh-sub">
			{left ? (choice.ahead ? `left in ${choice.month.label}` : 'left to pay today') : `by ${choice.month.label}`}
		</p>
	</div>
	{#if loan.what}
		{@const what = debtOf(loan.what)}
		<Pic
			{what}
			size={72}
			look={{
				id: loan.id,
				country: countryFor(loan.where),
				form: loan.form,
				full: repaidOf(what, stone?.repaid),
				hidden: privacy.on
			}}
		/>
	{/if}
</div>
<dl class="hh-facts">
	<div>
		<dt>Each month</dt>
		<dd>
			{#if loan.payment}<Amount fig={{ ...loan.payment, post: '' }} />{:else}None{/if}
		</dd>
		{#if loan.stays}<dd class="hh-no">{loan.stays}</dd>{/if}
	</div>
	<div>
		<dt>Paid off</dt>
		<dd>
			{#if loan.endLabel}<MonthPill {choice} words={loan.endLabel} month={loan.atMonth} />{:else}{loan.ends}{/if}
		</dd>
		{#if loan.endLabel}<dd class="hh-no">if every payment is made</dd>{/if}
	</div>
	{#if loan.part !== undefined}
		<div>
			<dt>Of what is owed</dt>
			<dd>{loan.partPct ?? pct(loan.part)}</dd>
			<dd class="hh-no">today</dd>
		</div>
	{/if}
	{#if loan.whose}
		<div>
			<dt>Whose</dt>
			<dd>{loan.whose}</dd>
		</div>
	{/if}
	<!-- with amounts hidden a debt's own page does not say it either (MA-504) -->
	{#if stone?.repaid !== undefined && !privacy.on}
		<div>
			<dt>Repaid so far</dt>
			<dd>{pct(stone.repaid)}</dd>
			<dd class="hh-no">of what was borrowed</dd>
		</div>
	{/if}
</dl>
{#if stone?.on === 'property'}<p class="hh-small">It bought a home.</p>{/if}
<div class="hh-goes">
	<a class="isl-more" href={resolve(loan.href)} data-testid={TestIDs.homeRecord}>
		Open {loan.short}<ChevronRight class="lc" aria-hidden="true" />
	</a>
	{#if onall}
		<button type="button" class="isl-more" onclick={onall}>
			All {choice.page.loans.length} loans<ChevronRight class="lc" aria-hidden="true" />
		</button>
	{/if}
</div>
