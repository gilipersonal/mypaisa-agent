<script lang="ts">
	// Words with figures of money in them: each figure is masked under Hide amounts, the words never are.
	import type { Value, Words } from '#lib/api/audit.ts';
	import Fig from './Fig.svelte';

	let { words }: { words: Words | readonly Value[] } = $props();
</script>

{#each words as w, i (i)}{#if typeof w === 'string'}{w}{:else}<Fig m={w} />{/if}{/each}
