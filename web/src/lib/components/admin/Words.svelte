<script lang="ts">
	// Words with amounts in them: each amount masked by Hide amounts, the words kept.
	import Money from './Money.svelte';
	import { isAmt, type Rich } from './rich.ts';

	let { words }: { words: Rich } = $props();
</script>

{#each words as p, i (i)}{#if typeof p === 'string'}{p}{:else if isAmt(p)}<Money amt={p} />{:else if 'b' in p}<b>
			{p.b}
		</b>{:else}<span class="ad-mono">{p.mono}</span>{/if}{/each}
