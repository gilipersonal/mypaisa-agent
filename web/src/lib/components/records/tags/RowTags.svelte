<script lang="ts">
	// A record's two tags on its row (MA-491, 2a): how near it is to cash first, then whether it can be moved, one press
	// for both. The word nearly every record shares, Movable, is quiet.
	import type { ListRow } from '#lib/wealth/records.ts';
	import { TAG_WORDS, type Tags } from '#lib/wealth/tags.ts';
	import { isLiquid } from './keep.ts';
	import { ofRow } from './meaning.ts';
	import { inTurn, settles } from './move.ts';
	import TagArt from './TagArt.svelte';
	import TagPop from './TagPop.svelte';
	import { tagsIfAny } from './view.svelte.ts';

	let { row, tags }: { row: ListRow; tags: Tags } = $props();

	const view = tagsIfAny();
</script>

<TagPop meanings={ofRow(row, tags, view)} cls="lt-tag{isLiquid(tags.liquidity) ? ' is-liquid' : ''}">
	{#snippet face()}
		<span class="lt-w lt-liq" {@attach settles(inTurn)}>
			<TagArt id={tags.liquidity} />
			<span class="lt-word">{TAG_WORDS[tags.liquidity].word}</span>
			{#if tags.when}
				<span class="lt-d">{tags.when}</span>
			{/if}
		</span><span class="sr-only">, </span><span class="lt-w lt-{tags.nature}" {@attach settles(inTurn)}>
			<TagArt id={tags.nature} />
			<span class="lt-word">{TAG_WORDS[tags.nature].word}</span>
		</span><span class="sr-only">, {row.name}. What it means</span>
	{/snippet}
</TagPop>
