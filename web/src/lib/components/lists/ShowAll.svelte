<script lang="ts" generics="T">
	// "Show all 14 files" under a list's first rows (MA-465, the pick 1a): it opens the whole list over the page. A link
	// followed from the list closes it. Inside a sheet the rest come in under the first ones, in that sheet (MA-497).
	import { tick, type Snippet } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { TestIDs } from '#lib/test-ids.ts';
	import { inSheet } from './in-sheet.ts';
	import LongList from './LongList.svelte';
	import { after, keptCount, type LongGroup } from './paging.ts';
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

	const count = $derived(groups.reduce((sum, g) => sum + g.rows.length, 0));
	const n = $derived(String(count));
	const words = $derived(label ?? `Show all ${n} ${noun}`);

	const here = inSheet();
	let rest: HTMLElement | undefined = $state();
	/** The button gives way to the rows, and the keyboard's place goes on to them. */
	async function more() {
		open = true;
		await tick();
		rest?.focus({ preventScroll: true });
	}
</script>

{#if here && open}
	<div class="ll-rest" role="group" aria-label="The rest of {title}" tabindex="-1" bind:this={rest}>
		{#each after(groups, keptCount(count)) as g (g.id)}{@render rows(g.rows)}{/each}
	</div>
{:else if here}
	<button type="button" class="ll-all" data-testid={testid} onclick={() => void more()}>
		{words}<ChevronDown class="lc" aria-hidden="true" />
	</button>
{:else}
	<Popup label={words} {title} {testid} bind:open>
		{#snippet children(shut)}
			<LongList {title} {groups} {rows} {said} onClose={shut} onFollow={() => (open = false)}>
				{#snippet sub()}{n}
					{noun}{#if total}&nbsp;· {@render total()}{/if}{/snippet}
			</LongList>
		{/snippet}
	</Popup>
{/if}
