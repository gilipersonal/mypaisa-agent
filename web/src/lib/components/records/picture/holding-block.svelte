<script lang="ts">
	// The block of a holding (MA-489, 1a): what went in up to the line that was paid, in blue; the gain over it in green, or
	// a loss under it in red stripes; and what it is worth at its top. A fund's months end in one too. Every height comes to
	// it as a part of the plot; a What if moves them, and nothing here is laid out again.
	import type { Snippet } from 'svelte';
	import type { Fig } from '#lib/wealth/overview.ts';
	import Money from '../Money.svelte';
	import { figSaid } from '../parts.ts';
	import Hit from './Hit.svelte';
	import { cut, rise, type Gained, type Stack } from './holding-block.ts';
	import type { PicState } from './pic.svelte.ts';

	let {
		cols,
		at,
		pic,
		masked,
		worth,
		put,
		gain,
		stacked = false,
		children
	}: {
		/** Each block's width against a whole one. */
		cols: readonly number[];
		at: Stack;
		pic: PicState;
		masked: boolean;
		worth: Fig;
		/** What went in; none on record, and the block is one colour with no line. */
		put?: Fig | undefined;
		gain?: Gained | undefined;
		/** "went in" stands under its figure, where the block is narrow. */
		stacked?: boolean;
		/** What else rides the plot: a price's place up the side. */
		children?: Snippet;
	} = $props();

	const over = $derived(pic.is('put') || pic.is('gain') ? -8 : 0);
	const all = $derived(pic.is('value') || pic.is('price') || pic.is('whose') ? -4 : 0);
</script>

{#snippet band(cls: string, from: number, to: number)}
	<div class="hold-band {cls}" style:clip-path={cut(from, to)}>
		{#each cols as wide, i (i)}<i style:flex-grow={wide} style:--i={Math.min(i, 24)}></i>{/each}
	</div>
{/snippet}

{#snippet ring(on: boolean, from: number, to: number)}
	<i class="hold-ring" class:on style:bottom="{from * 100}%" style:height="{(to - from) * 100}%"></i>
{/snippet}

<div class="hold-plot" class:is-tight={at.tight} class:is-fell={at.fell}>
	<div class="hold-lay" style:--y="{all}px" aria-hidden="true">
		{@render band('put', 0, at.low)}
		{@render ring(pic.is('put'), 0, at.low)}
		{#if put}
			<div class="hold-ride mid" style:transform={rise(at.low / 2)}>
				<div class="hold-at">
					<span class="hold-tag" class:stacked><b><Money fig={put} /></b> went in</span>
				</div>
			</div>
		{/if}
	</div>
	<div class="hold-lay" style:--y="{over || all}px" aria-hidden="true">
		{@render band('won', at.paid, at.high)}
		{@render band('lost', at.low, at.paid)}
		{@render ring(pic.is('gain'), at.low, at.high)}
		{#if put && gain}
			<div
				class="hold-ride hold-won"
				class:mid={!at.tight}
				style:transform={rise(at.tight ? at.high : (at.paid + at.now) / 2)}
			>
				<div class="hold-at">
					<span class="hold-tag hold-move" class:down={!gain.up}>
						<Money fig={gain.fig} />{#if !stacked}{gain.up ? ' gain' : ' loss'}{/if}
					</span>
				</div>
			</div>
		{/if}
		<div class="hold-ride hold-worth" style:transform={rise(at.high)}>
			<div class="hold-at"><b><Money fig={worth} /></b></div>
		</div>
	</div>
	{#if put}
		<div class="hold-ride hold-paid" style:transform={rise(at.paid)} aria-hidden="true">
			<div class="hold-at"></div>
		</div>
	{/if}
	{@render children?.()}
	<div class="hold-lay" style:--y="{all}px" aria-hidden="true">{@render ring(all !== 0, 0, at.now)}</div>
	{#if put}
		<Hit
			{pic}
			key="put"
			label="What went in: {figSaid(put, masked)}"
			style="left:0;width:100%;bottom:0;height:{at.low * 100}%"
		/>
		{#if gain}
			<Hit
				{pic}
				key="gain"
				label="The {gain.up ? 'gain' : 'loss'}: {figSaid(gain.fig, masked)}"
				style="left:0;width:100%;bottom:{at.low * 100}%;height:max(44px,{(at.high - at.low) * 100}%)"
			/>
		{/if}
	{:else}
		<Hit
			{pic}
			key="value"
			label="Worth {figSaid(worth, masked)}"
			style="left:0;width:100%;bottom:0;height:{at.now * 100}%"
		/>
	{/if}
</div>
