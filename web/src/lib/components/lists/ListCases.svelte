<script lang="ts">
	// For the tests only (MA-465): a long list as it stands over the page, and the first rows with their button.
	import type { DatedRow } from '#lib/wealth/records.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import DatedList from '#lib/components/records/DatedList.svelte';
	import DatedRows from '#lib/components/records/DatedRows.svelte';
	import LongList from './LongList.svelte';
	import { headed } from './paging.ts';

	let { rows: all, page = false }: { rows: readonly DatedRow[]; page?: boolean } = $props();
	providePrivacy(new PrivacyMode({ getItem: () => null, setItem: () => undefined, removeItem: () => undefined }));
</script>

{#if page}
	<DatedList rows={all} title="Coming up" noun="payments" />
{:else}
	<LongList title="Coming up" groups={headed(all, (r) => r.under)} onClose={() => undefined}>
		{#snippet sub()}{String(all.length)} payments{/snippet}
		{#snippet none()}Nothing is coming up{/snippet}
		{#snippet rows(some: readonly DatedRow[])}<DatedRows rows={some} />{/snippet}
	</LongList>
{/if}
