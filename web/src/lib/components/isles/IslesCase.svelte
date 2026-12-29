<script lang="ts">
	// For the tests only (MA-497): the shared parts of the islands' pages, with amounts hidden or not.
	import { untrack, type ComponentProps } from 'svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Picker from './Picker.svelte';
	import Plates from './Plates.svelte';

	let {
		picker,
		plates,
		hidden = false
	}: { picker?: ComponentProps<typeof Picker>; plates?: ComponentProps<typeof Plates>; hidden?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (untrack(() => hidden) ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

{#if picker}<Picker {...picker} />{/if}
{#if plates}<Plates {...plates} />{/if}
