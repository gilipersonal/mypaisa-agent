<script lang="ts">
	// The What if on an asset's page (MA-489, 1a): a slider over the places the backend worked out. The picture itself moves
	// to the figure tried, the line over it says what is tried, and nothing is saved, which it says.
	import { formatMoney } from '#lib/formatting/money.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Bit } from '#lib/wealth/curve.ts';
	import type { WhatIf } from '#lib/wealth/trail.ts';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';
	import type { PicState } from './pic.svelte.ts';

	let { whatIf, pic, id }: { whatIf: WhatIf; pic: PicState; id: string } = $props();

	const at = $derived(pic.stop ? whatIf.stops.indexOf(pic.stop) : whatIf.at);
	const stop = $derived(whatIf.stops[at]);
	const last = $derived(whatIf.stops.length - 1);
	let range: HTMLInputElement | undefined = $state();

	const read = (b: Bit) => (b.fig ? formatMoney(b.fig.amount, b.fig.currency) : (b.text ?? ''));
	/** What a screen reader hears at a place: what it says, and what comes of it. */
	const heard = $derived(stop ? [read(stop.say), ...stop.outs.map((o) => `${o.label} ${read(o)}`)].join(', ') : '');

	$effect(() => {
		// the record was read again and this place is no longer one of its own
		if (at < 0) pic.stop = undefined;
	});
</script>

{#if stop}
	<div {id} class="pg-try" role="group" aria-label="What if">
		<div class="pg-try-h">
			<span>{whatIf.label} <b><Bits bits={[stop.say]} /></b></span>
			{#if at !== whatIf.at}
				<button
					type="button"
					class="pg-act"
					aria-label={whatIf.real ? 'Back to the record' : 'Start again'}
					onclick={() => {
						pic.stop = undefined;
						range?.focus({ preventScroll: true });
					}}
				>
					Reset
				</button>
			{/if}
		</div>
		<input
			bind:this={range}
			type="range"
			min="0"
			max={last}
			step="1"
			value={at}
			style="--at:{String(last > 0 ? (100 * at) / last : 0)}%"
			aria-label="What if: {whatIf.label.toLowerCase()}"
			aria-valuetext={heard}
			data-testid={TestIDs.pictureTryRange}
			oninput={(e) => {
				const place = Number(e.currentTarget.value);
				pic.stop = place === whatIf.at ? undefined : whatIf.stops[place];
			}}
		/>
		<div class="pg-outs">
			{#each stop.outs as o (o.label)}
				<span>
					<span class="mp-foot mp-ink2">{o.label}</span>
					<b class:mp-up={o.up === true} class:mp-dq={o.up === false}>
						{o.up === undefined ? '' : o.up ? '▲ ' : '▼ '}{#if o.fig}<Money fig={o.fig} />{:else}{o.text ?? ''}{/if}
					</b>
				</span>
			{/each}
		</div>
		<p class="mp-foot mp-ink2">Only to look at. Not a forecast, and nothing is saved.</p>
	</div>
{/if}
