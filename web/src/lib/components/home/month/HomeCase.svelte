<script lang="ts">
	// For the tests only (MA-477): Home's own pieces as the page stacks them, with a month and a part already picked, a
	// piece sent out (MA-484), and amounts hidden or not.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { HomeMonths } from '#lib/wealth/home.ts';
	import Cards from './Cards.svelte';
	import { outOf, type Source } from './cards-out.svelte.ts';
	import { ALL, HomeChoice } from './choice.svelte.ts';
	import MonthDock from './MonthDock.svelte';
	import Panel from './Panel.svelte';

	let {
		page,
		month = 0,
		part = ALL,
		sent,
		hidden = false
	}: { page: HomeMonths; month?: number; part?: string; sent?: Source | 'ours'; hidden?: boolean } = $props();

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
	if (part !== ALL) outOf(choice).choose(part);
	// svelte-ignore state_referenced_locally
	if (sent) outOf(choice).press(sent);
</script>

<Panel {choice} />
<MonthDock {choice} />
<Cards {choice} />
