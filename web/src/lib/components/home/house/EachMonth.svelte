<script lang="ts">
	// What goes out each month (MA-504, h1): a pole with a cloth for every loan that is paid, as wide as its part of the
	// payments, and each is let go when its loan ends. The figure at a month is the api's own. The cloths open every loan.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Bits from '#lib/components/records/Bits.svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import { oweTitle, restOf } from '../isles/sky.ts';
	import { leftAt } from '../month/cards.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { doorway } from './door.ts';
	import { outgoingAt, owing } from './house.ts';

	let {
		choice,
		cloths,
		even,
		part,
		onloans
	}: {
		choice: HomeChoice;
		cloths: ReadonlyMap<string, string>;
		/** Amounts are hidden: every cloth is as wide as the next. */
		even: boolean;
		/** Someone's part is picked, and this is still the household's. */
		part: boolean;
		onloans: () => void;
	} = $props();
	const uid = $props.id();
	const page = $derived(choice.page);
	const step = $derived(outgoingAt(page, choice.at));
	/** Nothing goes out a month when nothing is owed, and also when no loan that is left has a payment on record. */
	const left = $derived(owing(page.loans, choice.at));
	/** In the order they hang on the house: the one that stays longest first. */
	const hung = $derived.by(() => {
		const order = [...cloths.keys()];
		return page.loans
			.filter((loan) => (step ? loan.payment !== undefined : true))
			.toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
	});
	const wide = (pays: number | undefined) => (even || pays === undefined ? 1 : Math.max(0.001, pays));
</script>

<section class="hh-card hh-month" aria-labelledby="{uid}-t">
	<div class="hh-h">
		<h3 id="{uid}-t">{step ? 'Each month' : oweTitle(page)}</h3>
		<a class="isl-link" href={resolve('/debts')} use:doorway={{ tone: 'stone' }}>
			Debts<ChevronRight class="lc" aria-hidden="true" />
		</a>
	</div>
	<p class="hh-lead" data-testid={TestIDs.homeOwed}>
		<b><Amount fig={step?.fig ?? choice.month.owed} /></b>
		<span>
			{#if !step}{choice.last > 0 ? restOf(page) : ''}
			{:else if left.length === 0}nothing more to pay
			{:else if left.every((loan) => loan.payment === undefined)}no monthly payment is on record for what is left
			{:else if choice.ahead}{#if step.says}<Bits bits={step.says} />{:else}the same as today{/if}
			{:else if part}the whole household
			{:else if page.outgoing?.interest}<Amount fig={page.outgoing.interest} /> interest still to pay
			{:else}to the lenders{/if}
		</span>
	</p>
	<button type="button" class="hh-hang" aria-haspopup="dialog" data-testid={TestIDs.homeLoans} onclick={onloans}>
		<i class="hh-pole" aria-hidden="true"></i>
		<span class="hh-cloths" aria-hidden="true">
			{#each hung as loan (loan.id)}
				<span style:flex="{wide(loan.pays)} 1 0" style:--w={cloths.get(loan.id)}>
					<i class:gone={!leftAt(loan, choice.at)}></i>
				</span>
			{/each}
		</span>
		<span class="hh-go">
			{page.loans.length > 1 ? 'Every loan' : 'The loan'}<ChevronRight class="lc" aria-hidden="true" />
		</span>
	</button>
</section>
