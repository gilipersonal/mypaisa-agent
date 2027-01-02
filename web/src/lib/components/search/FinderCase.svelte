<script lang="ts">
	// For the tests (MA-502): the search itself on one page after another, with the question its page keeps.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Search from './Finder.svelte';
	import type { Finder } from './finder.svelte.ts';
	import type { FindSource } from './types.ts';

	let { finder, source, phone }: { finder: Finder; source: FindSource; phone: boolean } = $props();
	providePrivacy(new PrivacyMode(undefined));
	const nothing = () => undefined;
</script>

<Search {finder} {source} {phone} onrecord={nothing} ontype={nothing} />
