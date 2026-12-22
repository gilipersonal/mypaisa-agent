<script lang="ts">
	// What the money did (MA-459): ▲ in green or ▼ in red (MA-468), and its share of what went in.
	import type { GainFig } from '#lib/wealth/curve.ts';
	import Money from './Money.svelte';

	let { gain }: { gain: GainFig } = $props();
</script>

<span class="nowrap" class:mp-up={gain.up === true} class:mp-dq={gain.up === false}>
	<Money fig={gain.fig} />
</span>
{#if gain.pct}<span class="iv-pc" class:mp-up={gain.up === true} class:mp-dq={gain.up === false}>{gain.pct}</span>{/if}
