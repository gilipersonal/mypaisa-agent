<script lang="ts">
	// How soon what we own can be reached (MA-497, 3a): the page's three parts of the total, on the sky under it. A press
	// keeps the islands and the list to the records behind one (MA-491); the same press lets it go. A part with no record
	// behind it that carries a tag is said, and is not pressed.
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Stat } from '#lib/wealth/records.ts';
	import Money from '../Money.svelte';
	import { recordsText, totalOf, wordsOf } from '../tags/keep.ts';
	import TagArt from '../tags/TagArt.svelte';
	import type { TagView } from '../tags/view.svelte.ts';
	import { tooLong } from './find.ts';

	let {
		parts,
		tags,
		most = 10
	}: {
		parts: readonly Stat[];
		tags: TagView;
		/** The characters an amount has room for. */
		most?: number;
	} = $props();
	const short = $derived(
		tooLong(
			parts.map((p) => p.fig),
			most
		)
	);
</script>

<div class="asl-reach" role="group" aria-label="How soon it can be reached">
	{#each parts as p (p.id)}
		{@const word = totalOf(p)}
		{@const n = word ? tags.count(word) : 0}
		{@const drawing = word && wordsOf(word)[0]}
		{#snippet face()}
			<span class="asl-r-n">
				{#if drawing}<TagArt id={drawing} />{/if}{p.label}
			</span>
			<b>
				{#if p.fig}<Money fig={p.fig} {short} />{:else}{p.text}{/if}
			</b>
		{/snippet}
		{#if word && n > 0}
			<button
				type="button"
				class="asl-r"
				aria-pressed={tags.chosen === word}
				title={p.note}
				data-testid={TestIDs.tagFilter}
				onclick={() => {
					tags.pick(word, 'card');
				}}
			>
				{@render face()}<span class="sr-only">, {p.note}, {recordsText(n)}. Show only these</span>
			</button>
		{:else}
			<div class="asl-r" title={p.note}>{@render face()}</div>
		{/if}
	{/each}
</div>
