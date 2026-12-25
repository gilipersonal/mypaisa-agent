<script lang="ts">
	// For the tests only (MA-477): the five cards alone, with a month read or kept, a part picked, amounts hidden or not.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { HomeMonths } from '#lib/wealth/home.ts';
	import Cards from './Cards.svelte';
	import { ALL, HomeChoice } from './choice.svelte.ts';

	let {
		page,
		month = 0,
		reading,
		part = ALL,
		hidden = false
	}: { page: HomeMonths; month?: number; reading?: number; part?: string; hidden?: boolean } = $props();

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
	// svelte-ignore state_referenced_locally
	choice.read(reading);
	// svelte-ignore state_referenced_locally
	if (part !== ALL) choice.choose(part);
</script>

<Cards {choice} />
