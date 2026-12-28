<script lang="ts">
	// One of a record's two tags, in the head of its page (MA-491, 2a): its drawing, its word and what the record adds to
	// it ("until 57"), in the room of a chip with 44 px to press, which says what the word means.
	import { TAG_WORDS, type Tags } from '#lib/wealth/tags.ts';
	import { isLiquid } from './keep.ts';
	import { ofRecord } from './meaning.ts';
	import { settles } from './move.ts';
	import TagArt from './TagArt.svelte';
	import TagPop from './TagPop.svelte';

	let { tags, which }: { tags: Tags; which: 'nature' | 'liquidity' } = $props();

	const id = $derived(tags[which]);
</script>

<TagPop meanings={[ofRecord(tags, which)]} cls="tg-chip{isLiquid(id) ? ' is-liquid' : ''}">
	{#snippet face()}
		<span class="tg-pill" {@attach settles(which === 'nature' ? 260 : 380)}>
			<TagArt {id} />
			<span class="tg-w">{TAG_WORDS[id].word}</span>
			{#if which === 'liquidity' && tags.when}
				<span class="tg-d">{tags.when}</span>
			{/if}
		</span><span class="sr-only">. What it means</span>
	{/snippet}
</TagPop>
