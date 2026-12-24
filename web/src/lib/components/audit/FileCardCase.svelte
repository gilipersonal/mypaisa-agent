<script lang="ts">
	// For the tests only (MA-37): the chosen file, with privacy mode given, and Read it into a card when the page has it.
	import type { FileDetail } from '#lib/api/audit.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import FileCard from './FileCard.svelte';

	let {
		file,
		read = true,
		hidden = false,
		wide = false,
		back
	}: {
		file: FileDetail;
		read?: boolean;
		hidden?: boolean;
		wide?: boolean;
		back?: { href: string; label: string };
	} = $props();
	const privacy = new PrivacyMode(undefined);
	// svelte-ignore state_referenced_locally
	privacy.set(hidden);
	providePrivacy(privacy);
</script>

{#if read}
	<FileCard {file} {wide} {back} onOpen={() => undefined} onRead={() => undefined} />
{:else}
	<FileCard {file} {wide} {back} onOpen={() => undefined} />
{/if}
