<script lang="ts">
	// Words that may carry amounts (MA-217, MA-214): with amounts hidden each amount is its currency then the dots, one
	// length whatever the figure (MA-95), and each figure that gives one away (`secrets`, as units × NAV is the value)
	// is the dots alone; the rest of the sentence stays, and a screen reader hears "hidden" in each amount's place.
	import { maskWritten } from '#lib/privacy/mask.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { pieces, spoken } from './mask.ts';
	import Tinted from './Tinted.svelte';

	let { text, secrets = [] }: { text: string; secrets?: readonly string[] } = $props();
	const privacy = usePrivacy();
	const parts = $derived(pieces(text, privacy.on, secrets));
</script>

{#if privacy.on}<span class="sr-only">{spoken(text, true, secrets)}</span><span aria-hidden="true">
		{#each parts as p, i (i)}{#if p.hide}{maskWritten(p.text)}{:else}<Tinted text={p.text} />{/if}{/each}
	</span>{:else}<Tinted {text} />{/if}
