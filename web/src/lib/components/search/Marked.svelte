<script lang="ts">
	// A record's words with the letters that answer heavier and underlined, so that the mark does not rest on colour
	// (MA-502). While amounts are hidden a text with a figure in it is drawn as the lists draw it, and is not marked.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Words from '../records/Words.svelte';
	import { pieces, type Query } from './letters.ts';

	let { text, words }: { text: string; words: readonly Query[] } = $props();
	const privacy = usePrivacy();
</script>

{#if privacy.on && /\d/.test(text)}<Words {text} />{:else}{#each pieces(text, words) as p, i (i)}{#if p.hit}<mark>
				{p.text}
			</mark>{:else}{p.text}{/if}{/each}{/if}
