<script lang="ts">
	// One of a record's two tags (MA-491, 2a), a button that says what its word means.
	import { TAG_WORDS, type Tags } from '#lib/wealth/tags.ts';

	let { tags, which }: { tags: Tags; which: 'nature' | 'liquidity' } = $props();
	const word = $derived(TAG_WORDS[tags[which]].word);
</script>

<span class="mp-chip mp-neutral">{word}{which === 'liquidity' && tags.when ? ` ${tags.when}` : ''}</span>
