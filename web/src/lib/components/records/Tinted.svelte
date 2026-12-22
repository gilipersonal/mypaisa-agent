<script lang="ts">
	// A line of words whose percentages say which way they went (MA-468): "▲ 11.5%" green, "▼ 4.0%" red, and in a
	// measured return's own words ("XIRR −4.0%", with `rate`) a rate above nothing green and one below it red.
	import { tinted } from './tint.ts';

	let { text, rate = false }: { text: string; rate?: boolean } = $props();
</script>

{#each tinted(text, rate) as p, i (i)}{#if p.up === undefined}{p.text}{:else}<span
			class="nowrap"
			class:mp-up={p.up}
			class:mp-dq={!p.up}
		>
			{p.text}
		</span>{/if}{/each}
