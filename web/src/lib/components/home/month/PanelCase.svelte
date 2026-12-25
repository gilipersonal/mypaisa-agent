<script lang="ts">
	// For the tests only (MA-477): the navy panel and the small bar that follows it, with a month read or kept, and amounts
	// hidden or not.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { HomeMonths } from '#lib/wealth/home.ts';
	import { HomeChoice } from './choice.svelte.ts';
	import MonthDock from './MonthDock.svelte';
	import Panel from './Panel.svelte';

	let {
		page,
		month = 0,
		reading,
		hidden = false
	}: { page: HomeMonths; month?: number; reading?: number; hidden?: boolean } = $props();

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
</script>

<Panel {choice} />
<MonthDock {choice} />
