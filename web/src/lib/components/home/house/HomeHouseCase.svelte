<script lang="ts">
	// For the tests only (MA-504): the home being paid for with a month and a part picked, amounts hidden or not; or one of
	// the sheets over it.
	import { untrack } from 'svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { HomeMonths } from '#lib/wealth/home.ts';
	import LoansSheet from '../isles/LoansSheet.svelte';
	import { ALL, HomeChoice } from '../month/choice.svelte.ts';
	import HomeHouse from './HomeHouse.svelte';
	import LargestSheet from './LargestSheet.svelte';
	import LoanSheet from './LoanSheet.svelte';
	import PayoutsSheet from './PayoutsSheet.svelte';

	let {
		page,
		month = 0,
		part = ALL,
		hidden = false,
		show = 'page'
	}: {
		page: HomeMonths;
		month?: number;
		part?: string;
		hidden?: boolean;
		/** The page, every loan, the largest, every payout, or one loan by its id. */
		show?: string;
	} = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (untrack(() => hidden) ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
	const choice = new HomeChoice(() => page);
	untrack(() => {
		choice.pick(month);
		if (part !== ALL) choice.choose(part);
	});
	const loan = $derived(page.loans.find((l) => l.id === show));
	const whole = $derived(page.picks[0]);
	const nothing = () => undefined;
</script>

{#if show === 'page'}
	<HomeHouse {choice} foot="Made-up figures." />
{:else if show === 'loans'}
	<LoansSheet {choice} />
{:else if show === 'largest' && choice.part && whole}
	<LargestSheet part={choice.part} {whole} />
{:else if show === 'payouts'}
	<PayoutsSheet {choice} close={nothing} />
{:else if loan}
	<LoanSheet
		{choice}
		{loan}
		stone={page.isles?.stones?.find((s) => s.id === loan.id)}
		onall={page.loans.length > 1 ? nothing : undefined}
	/>
{/if}
