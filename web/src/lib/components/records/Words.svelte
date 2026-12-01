<script lang="ts">
	// Words that may carry amounts (MA-217, MA-214): with amounts hidden each amount, and each figure that gives one
	// away (`secrets`, as units × NAV is the value), is a block at its own width; the rest of the sentence stays, and a
	// screen reader hears "hidden" in each amount's place.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { pieces, spoken } from './mask.ts';

	let { text, secrets = [] }: { text: string; secrets?: readonly string[] } = $props();
	const privacy = usePrivacy();
	const parts = $derived(pieces(text, privacy.on, secrets));
</script>

{#if privacy.on}<span class="sr-only">{spoken(text, true, secrets)}</span><span aria-hidden="true">
		{#each parts as p, i (i)}{#if p.hide}<span class="mp-mask mblk" style:width="{p.text.length * 0.6}em"
				></span>{:else}{p.text}{/if}{/each}
	</span>{:else}{text}{/if}
