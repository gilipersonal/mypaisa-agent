<script lang="ts">
	// Dated rows that can grow (MA-465, the pick 1a): five or fewer whole; past five the first three and "Show all", which
	// opens them over the page under their month or their year.
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed, keptCount } from '#lib/components/lists/paging.ts';
	import type { DatedRow } from '#lib/wealth/records.ts';
	import DatedRows from './DatedRows.svelte';

	let {
		rows,
		title,
		noun
	}: {
		rows: readonly DatedRow[];
		/** The list's name over the page. */
		title: string;
		/** What many of them are called: "payments". */
		noun: string;
	} = $props();
	const kept = $derived(keptCount(rows.length));
</script>

{#snippet dated(some: readonly DatedRow[])}<DatedRows rows={some} />{/snippet}

{@render dated(rows.slice(0, kept))}
{#if rows.length > kept}<ShowAll {title} {noun} groups={headed(rows, (r) => r.under)} rows={dated} />{/if}
