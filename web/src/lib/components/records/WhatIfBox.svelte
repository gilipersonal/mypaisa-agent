<script lang="ts">
	// A what-if on an asset's sheet (MA-469, option 1c): a slider over the places the backend worked out, what comes of the
	// one it stands at, and the way back to the record. Nothing is saved, and it says so. With amounts hidden a screen
	// reader hears "amount hidden" for a place that is an amount.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { formatMoney } from '#lib/formatting/money.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { WhatIf } from '#lib/wealth/trail.ts';
	import Bits from './Bits.svelte';
	import Money from './Money.svelte';
	import '#lib/styles/trail.css';

	let { whatIf, place = $bindable() }: { whatIf: WhatIf; place?: number | undefined } = $props();
	const privacy = usePrivacy();

	const at = $derived(place ?? whatIf.at);
	const stop = $derived(whatIf.stops[at]);
	const said = $derived.by(() => {
		if (!stop) return '';
		if (!stop.say.fig) return stop.say.text ?? '';
		return privacy.on ? 'amount hidden' : formatMoney(stop.say.fig.amount, stop.say.fig.currency);
	});
</script>

{#if stop}
	<div class="trl-wi" class:moved={at !== whatIf.at} data-testid={TestIDs.trailWhatIf}>
		<div class="wi-h">
			<span class="wi-c">What if</span>
			<span class="mp-sub">{whatIf.label} <b><Bits bits={[stop.say]} /></b></span>
			{#if at !== whatIf.at}
				<button type="button" class="mp-btn mp-btn-plain wi-r min-h-11" onclick={() => (place = undefined)}>
					{whatIf.real ? 'Back to the record' : 'Start again'}
				</button>
			{/if}
		</div>
		<input
			type="range"
			min="0"
			max={whatIf.stops.length - 1}
			step="1"
			value={at}
			aria-label="What if: {whatIf.label.toLowerCase()}"
			aria-valuetext={said}
			oninput={(e) => (place = Number(e.currentTarget.value))}
		/>
		<div class="wi-o" aria-live="polite">
			{#each stop.outs as o (o.label)}
				<span>
					<small class="mp-foot mp-ink2">{o.label}</small>
					<b class:mp-up={o.up === true} class:mp-dq={o.up === false}>
						{o.up === undefined ? '' : o.up ? '▲ ' : '▼ '}{#if o.fig}<Money fig={o.fig} />{:else}{o.text ?? ''}{/if}
					</b>
				</span>
			{/each}
		</div>
		<p class="mp-foot mp-ink2 pp">Only to look at. It is not a forecast and nothing is saved.</p>
	</div>
{/if}
