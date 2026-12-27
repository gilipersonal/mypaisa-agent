<script lang="ts">
	// For the tests only: a wealth card's parts, with amounts hidden or not, so a test can read what a member sees.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Part } from '#lib/wealth/overview.ts';
	import CardParts from './CardParts.svelte';

	let { parts, on = false }: { parts: Part[]; on?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

<CardParts {parts} />
