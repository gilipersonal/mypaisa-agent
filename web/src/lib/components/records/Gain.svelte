<script lang="ts">
	// What the money did (MA-459): ▲ in the gain colour or ▼ in the quiet one, and its share of what went in. A loss is
	// never red, which is kept for alerts.
	import type { GainFig } from '#lib/wealth/curve.ts';
	import Money from './Money.svelte';

	let { gain }: { gain: GainFig } = $props();
</script>

<span class="nowrap" class:mp-up={gain.up === true} class:mp-dq={gain.up === false}>
	<Money fig={gain.fig} />
</span>
{#if gain.pct}<span class="iv-pc">{gain.pct}</span>{/if}
