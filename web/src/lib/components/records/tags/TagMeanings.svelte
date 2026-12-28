<script lang="ts">
	// The inside of a tag's pop-up (MA-491, 2a): for each word its drawing, the word, whose it is, what it means, the
	// record's own sentence, and on Assets a button that keeps the page to it.
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { TestIDs } from '#lib/test-ids.ts';
	import { TAG_WORDS } from '#lib/wealth/tags.ts';
	import { isLiquid } from './keep.ts';
	import type { Meaning } from './meaning.ts';
	import TagArt from './TagArt.svelte';

	let {
		meanings,
		close,
		go,
		...rest
	}: HTMLAttributes<HTMLDivElement> & {
		meanings: readonly Meaning[];
		close?: Snippet;
		/** A button pressed: the pop-up shuts, then does it. */
		go: (act: () => void) => void;
	} = $props();
</script>

<div {...rest} class="tg-parts">
	{#each meanings as m, i (m.id)}
		<section class="tg-part" class:is-liquid={isLiquid(m.id)} data-testid={TestIDs.tagMeaning}>
			<div class="tg-top">
				<TagArt id={m.id} large />
				<div class="tg-ph">
					<h3 class="mp-hl">{TAG_WORDS[m.id].word}</h3>
					{#if m.name}<span class="mp-foot mp-ink2">{m.name}</span>{/if}
				</div>
				{#if i === 0}{@render close?.()}{/if}
			</div>
			<p class="mp-sub">{TAG_WORDS[m.id].means}</p>
			{#if m.says}<p class="mp-sub mp-w6">{m.says}</p>{/if}
			{#if m.foot}<p class="mp-foot mp-ink2">{m.foot}</p>{/if}
			{#if m.act}
				{@const act = m.act}
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small min-h-11"
					onclick={() => {
						go(act.go);
					}}
				>
					{act.label}
				</button>
			{/if}
		</section>
	{/each}
</div>
