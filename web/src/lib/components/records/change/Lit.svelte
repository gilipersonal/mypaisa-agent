<script lang="ts">
	// A figure that rose or fell, lit (MA-492, 3a): the arrow is which way it went, the colour what that means for the
	// household, and the words say it.
	import type { Change } from '#lib/wealth/change.ts';
	import Money from '../Money.svelte';

	let { change, lead = 'fig' }: { change: Change; lead?: 'fig' | 'pct' } = $props();
</script>

<span class={change.good ? 'mp-up' : 'mp-dq'}>
	{change.way === 'up' ? '▲' : '▼'}
	{#if lead === 'pct' && change.pct}{change.pct}{:else}<Money fig={change.fig} />{/if}
	{change.words ?? ''}
</span>
