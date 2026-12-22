<script lang="ts" generics="T">
	// "Show all 14 files" under a list's first rows (MA-465, the pick 1a): it opens the whole list over the page. A link
	// followed from the list closes it.
	import type { Snippet } from 'svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import LongList from './LongList.svelte';
	import type { LongGroup } from './paging.ts';
	import Popup from './Popup.svelte';

	let {
		title,
		noun,
		label,
		total,
		groups,
		rows,
		said,
		testid = TestIDs.longListOpen,
		open = $bindable(false)
	}: {
		title: string;
		/** What many of them are called: "files". */
		noun: string;
		/** The button's words, when they are not "Show all 14 files". */
		label?: string | undefined;
		/** What they hold together, beside how many. */
		total?: Snippet | undefined;
		groups: readonly LongGroup<T>[];
		rows: Snippet<[readonly T[]]>;
		said?: Snippet<[LongGroup<T>]> | undefined;
		testid?: string;
		open?: boolean;
	} = $props();

	const n = $derived(String(groups.reduce((sum, g) => sum + g.rows.length, 0)));
</script>

<Popup label={label ?? `Show all ${n} ${noun}`} {title} {testid} bind:open>
	{#snippet children(shut)}
		<LongList {title} {groups} {rows} {said} onClose={shut} onFollow={() => (open = false)}>
			{#snippet sub()}{n}
				{noun}{#if total}&nbsp;· {@render total()}{/if}{/snippet}
		</LongList>
	{/snippet}
</Popup>
