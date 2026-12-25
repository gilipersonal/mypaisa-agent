<script lang="ts">
	// For the tests only (MA-481): one amount in flight, hidden or not.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import FlyingCoin from './FlyingCoin.svelte';
	import type { Coin } from './leaves-show.svelte.ts';

	let { coin, hidden }: { coin: Coin; hidden: boolean } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (hidden ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

<FlyingCoin {coin} px={20} show={{ fly: () => undefined }} />
