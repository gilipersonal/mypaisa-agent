<script lang="ts">
	// For the tests only (MA-390): a headline figure counting up, under Hide amounts on or off, so a test can render it
	// and read what a member sees and what a screen reader hears.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import CountUp from './CountUp.svelte';

	let { on, fig, hold }: { on: boolean; fig: Fig; hold?: 'start' | 'end' } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

<CountUp {fig} {...hold ? { hold } : {}} />
