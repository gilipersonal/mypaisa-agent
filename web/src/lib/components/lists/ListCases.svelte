<script lang="ts">
	// For the tests only (MA-465): a long list as it stands over the page, and the first rows with their button.
	import { untrack } from 'svelte';
	import type { DatedRow } from '#lib/wealth/records.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import DatedList from '#lib/components/records/DatedList.svelte';
	import DatedRows from '#lib/components/records/DatedRows.svelte';
	import { holdLists } from './in-sheet.ts';
	import LongList from './LongList.svelte';
	import { headed } from './paging.ts';
	import ShowAll from './ShowAll.svelte';

	let {
		rows: all,
		page = false,
		sheet = false,
		whole = false
	}: {
		rows: readonly DatedRow[];
		page?: boolean;
		/** Inside a sheet, and with its rest asked for. */
		sheet?: boolean;
		whole?: boolean;
	} = $props();
	untrack(() => {
		if (sheet) holdLists();
	});
	providePrivacy(new PrivacyMode({ getItem: () => null, setItem: () => undefined, removeItem: () => undefined }));
</script>

{#if sheet}
	<ShowAll title="Coming up" noun="payments" groups={headed(all, (r) => r.under)} open={whole}>
		{#snippet rows(some: readonly DatedRow[])}<DatedRows rows={some} />{/snippet}
	</ShowAll>
{:else if page}
	<DatedList rows={all} title="Coming up" noun="payments" />
{:else}
	<LongList title="Coming up" groups={headed(all, (r) => r.under)} onClose={() => undefined}>
		{#snippet sub()}{String(all.length)} payments{/snippet}
		{#snippet none()}Nothing is coming up{/snippet}
		{#snippet rows(some: readonly DatedRow[])}<DatedRows rows={some} />{/snippet}
	</LongList>
{/if}
