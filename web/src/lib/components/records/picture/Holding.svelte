<script lang="ts">
	// Shares or units at a price (MA-489, 1a): a block a few shares wide and as tall as the price, so the area is what they
	// are worth; the price paid is a line across it. With amounts hidden it is the same twelve blocks at the same heights,
	// and says so.
	import type { HoldingDraw } from '#lib/wealth/picture.ts';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Hit from './Hit.svelte';
	import { arrive } from './holding-arrive.ts';
	import Block from './holding-block.svelte';
	import {
		blocksOf,
		countOf,
		eachText,
		gainOf,
		HIDDEN,
		hiddenHeights,
		priceSaid,
		putOf,
		rise,
		stackOf,
		worthOf
	} from './holding-block.ts';

	let { draw, sheet, pic, masked }: DrawProps<HoldingDraw> = $props();

	const whatIf = $derived(sheet.trail?.whatIf);
	/** One scale while the What if is open: the slider's, from its first stop on. */
	const tried = $derived(pic.trying ? (pic.stop ?? whatIf?.stops[whatIf.at]) : undefined);
	const veiled = $derived(masked || draw.priceY === undefined);
	const heights = $derived.by(() => {
		if (veiled) return hiddenHeights(draw.put !== undefined, draw.up);
		const [now, paid] = tried?.heights ?? [];
		if (now === undefined) return { now: draw.priceY ?? 0, paid: draw.putY };
		return { now, paid: draw.putY === undefined ? undefined : paid };
	});
	const at = $derived(stackOf(heights.now, heights.paid, 0.13));

	const count = $derived(veiled ? undefined : countOf(draw.held));
	const blocks = $derived(count === undefined ? HIDDEN : blocksOf(count));
	const each = $derived(eachText(blocks));
	const word = $derived(draw.noun === 'units' ? 'NAV' : 'Price');
	const said = $derived(`${draw.held} ${draw.noun}`);
	const paid = $derived(heights.paid === undefined ? undefined : draw.put);
	/** Half way between the two prices, down from the plot's top: over it a press is today's price. */
	const split = $derived(1 - (at.low + at.high) / 2);
</script>

<div class="hold-fit" data-draw={draw.kind}>
	<div class="hold" {@attach arrive}>
		<Block
			cols={blocks.cols}
			{at}
			{pic}
			{masked}
			worth={worthOf(sheet, pic.stop)}
			put={paid && (putOf(sheet) ?? paid)}
			gain={gainOf(sheet, pic.stop)}
		>
			<div
				class="hold-ride hold-ax now"
				class:under={at.fell}
				class:is-lit={pic.is('price') || pic.is('value')}
				style:transform={rise(at.now)}
				aria-hidden="true"
			>
				<div class="hold-at">
					{word}
					<b>
						{#if pic.stop}<Bits bits={[pic.stop.say]} />{:else}<Money fig={draw.price} exact />{/if}
					</b>
				</div>
			</div>
			{#if paid}
				<div
					class="hold-ride hold-ax was"
					class:over={at.fell}
					class:is-lit={pic.is('put')}
					style:transform={rise(at.paid)}
					aria-hidden="true"
				>
					<div class="hold-at">Paid <b><Money fig={paid} exact /></b></div>
				</div>
			{/if}
		</Block>
		{#if !veiled}<span class="hold-nil" aria-hidden="true">
				<Money fig={{ amount: '0', currency: draw.price.currency }} />
			</span>{/if}
		<div class="hold-dim" class:is-lit={pic.is('value') || pic.is('whose')} aria-hidden="true">
			{#if veiled}<span>Not to scale while hidden</span>{:else}<span>
					<b>{said}</b>{#if each}, {each}{/if}
				</span>{/if}
		</div>
		<Hit
			{pic}
			key="price"
			label="{word}: {priceSaid(draw.price, masked)}"
			style="left:0;width:var(--g);top:0;height:calc(var(--h) * {split.toFixed(3)} + var(--t))"
		/>
		{#if !veiled}<Hit {pic} key="value" label={said} style="left:var(--g);right:0;bottom:-8px;height:44px" />{/if}
	</div>
</div>
