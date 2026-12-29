<script lang="ts">
	// For the tests only (MA-497): Home's islands with a month and a part picked, and amounts hidden or not; or one of the
	// sheets over them, or the sun's way at a width.
	import { untrack } from 'svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { HomeMonths } from '#lib/wealth/home.ts';
	import type { Isles } from '#lib/wealth/isles.ts';
	import { ALL, HomeChoice } from '../month/choice.svelte.ts';
	import HomeIsles from './HomeIsles.svelte';
	import LoanSheet from './LoanSheet.svelte';
	import LoansSheet from './LoansSheet.svelte';
	import SunWay from './SunWay.svelte';

	let {
		page,
		isles,
		month = 0,
		part = ALL,
		hidden = false,
		show = 'page',
		width = 390
	}: {
		page: HomeMonths;
		isles: Isles;
		month?: number;
		part?: string;
		hidden?: boolean;
		/** The page, the sun's way alone, every loan, or one loan by its id. */
		show?: string;
		width?: number;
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
	const nothing = () => undefined;
</script>

{#if show === 'page'}
	<HomeIsles {choice} {isles} foot="Made-up figures." />
{:else if show === 'sun'}
	<SunWay {choice} at={choice.at} {width} wide={width >= 660} onhand={nothing} onjump={nothing} />
{:else if show === 'loans'}
	<LoansSheet {choice} />
{:else if loan}
	<LoanSheet
		{choice}
		{loan}
		stone={isles.stones?.find((s) => s.id === loan.id)}
		kinds={isles.kinds}
		onall={page.loans.length > 1 ? nothing : undefined}
	/>
{/if}
