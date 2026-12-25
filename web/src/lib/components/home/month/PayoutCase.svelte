<script lang="ts">
	// For the tests only (MA-483): what pays out alone, with a payout open, at a month, amounts hidden or not.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { HomeMonths, Payouts } from '#lib/wealth/home.ts';
	import { HomeChoice } from './choice.svelte.ts';
	import type { LeavesOpen } from './leaves-open.svelte.ts';
	import PayoutsCard from './PayoutsCard.svelte';

	let {
		page,
		payouts,
		opening,
		month = 0,
		hidden = false
	}: { page: HomeMonths; payouts: Payouts; opening: LeavesOpen; month?: number; hidden?: boolean } = $props();

	providePrivacy(
		new PrivacyMode({
			getItem: () => (hidden ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
	const choice = new HomeChoice(() => page);
	// svelte-ignore state_referenced_locally
	choice.pick(month);
</script>

<PayoutsCard {choice} {payouts} {opening} />
