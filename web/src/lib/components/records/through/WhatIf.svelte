<script lang="ts">
	// The What if on an asset's page (MA-501, 1b): a slider over the places the backend worked out. The island itself moves
	// to the figure tried, and the words beside it say it; nothing is saved, which it says.
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import { formatMoney } from '#lib/formatting/money.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Bit } from '#lib/wealth/curve.ts';
	import type { WhatIf } from '#lib/wealth/trail.ts';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';

	let {
		whatIf,
		tried,
		onTry
	}: {
		whatIf: WhatIf;
		/** The place tried; none is the record's own. */
		tried: number | undefined;
		onTry: (place: number | undefined) => void;
	} = $props();

	const at = $derived(tried ?? whatIf.at);
	const stop = $derived(whatIf.stops[at]);
	const last = $derived(whatIf.stops.length - 1);
	let range: HTMLInputElement | undefined = $state();

	const read = (b: Bit) => (b.fig ? formatMoney(b.fig.amount, b.fig.currency) : (b.text ?? ''));
	/** What a screen reader hears at a place: what it says, and what comes of it. */
	const heard = $derived(stop ? [read(stop.say), ...stop.outs.map((o) => `${o.label} ${read(o)}`)].join(', ') : '');
</script>

{#if stop}
	<section class="ap-sec ap-try" aria-label="What if" data-testid={TestIDs.pictureTry}>
		<p class="ap-try-h">
			<span>{whatIf.label} <b><Bits bits={[stop.say]} /></b></span>
			{#if tried !== undefined}
				<button
					type="button"
					class="ap-small"
					aria-label={whatIf.real ? 'Back to the record' : 'Start again'}
					onclick={() => {
						onTry(undefined);
						range?.focus({ preventScroll: true });
					}}
				>
					<Undo2 class="lc" aria-hidden="true" />Reset
				</button>
			{/if}
		</p>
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
				onTry(place === whatIf.at ? undefined : place);
			}}
		/>
		<div class="ap-outs">
			{#each stop.outs as o (o.label)}
				<span>
					<span>{o.label}</span>
					<b class:mp-up={o.up === true} class:mp-dq={o.up === false}>
						{o.up === undefined ? '' : o.up ? '▲ ' : '▼ '}{#if o.fig}<Money fig={o.fig} />{:else}{o.text ?? ''}{/if}
					</b>
				</span>
			{/each}
		</div>
		<p class="ap-note">Only to look at. It is not a forecast, and nothing is saved.</p>
	</section>
{/if}
