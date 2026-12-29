<script lang="ts">
	// What is said where the walker stands, and beside it what can be done there (MA-496).
	import type { Snippet } from 'svelte';
	import Bits from '#lib/components/records/Bits.svelte';
	import type { Line } from './words.ts';

	let { line, acts }: { line: Line; acts?: Snippet | undefined } = $props();
</script>

<div class="lvl-say">
	<p>
		<b><Bits bits={line.title} /></b>
		<span><Bits bits={line.say} /></span>
	</p>
	{#if acts}<div class="lvl-acts">{@render acts()}</div>{/if}
</div>
