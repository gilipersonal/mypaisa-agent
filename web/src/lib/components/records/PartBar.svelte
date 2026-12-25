<script lang="ts">
	// The one bar of What it is made of (MA-446; MA-484, the pick 2a "Follow the money"): the chosen part stands clear of
	// the bar with its outline left where it stood, and its name, figure and share under it, centred on it and never past
	// the bar's ends. While the switch regroups the bar, its pieces travel behind the parts, which then close over them.
	// The rows under it say everything this shows, so all of it is hidden from a screen reader. `PartLift` moves it.
	import { TestIDs } from '#lib/test-ids.ts';
	import { barBoxes, barLabels } from './chart.ts';
	import Money from './Money.svelte';
	import type { DrawnPiece } from './part-lift.svelte.ts';
	import { sayAt, type ChartPart } from './parts.ts';

	let {
		parts,
		active,
		pieces,
		onpress
	}: {
		parts: ChartPart[];
		active: ChartPart | undefined;
		pieces: readonly DrawnPiece[];
		/** A press on the bar, at this place across the window. */
		onpress: (x: number) => void;
	} = $props();

	let barW = $state(0);
	let sayW = $state(0);
	const room = $derived(barW || 320);
	const labels = $derived(new Set(barLabels(parts, room)));
	const box = $derived(
		barBoxes(
			parts.map((p) => p.share),
			room
		)[parts.findIndex((p) => p.id === active?.id)]
	);
</script>

<div class="pc-barw" aria-hidden="true">
	{#if active}
		<div class="pc-slots">
			{#each parts as p (p.id)}
				<span class:pc-slot={p.id === active.id} style:flex-grow={p.share}></span>
			{/each}
		</div>
	{/if}
	{#each pieces as p (p.id)}
		<i class="pc-piece tone-{p.tone}" data-piece={p.id} style:left="{p.left}px" style:width="{p.width}px"></i>
	{/each}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div
		class="pc-bar"
		bind:clientWidth={barW}
		data-testid={TestIDs.partsBar}
		onclick={(event) => {
			onpress(event.clientX);
		}}
	>
		{#each parts as p (p.id)}
			<span class="pc-seg tone-{p.tone}" class:on={active?.id === p.id} style:flex-grow={p.share} data-part={p.id}
			></span>
		{/each}
	</div>
</div>
<div class="pc-lab" aria-hidden="true">
	<div class="pc-barl mp-foot mp-ink2" class:pc-gone={active !== undefined || pieces.length > 0}>
		{#each parts as p, i (p.id)}
			<span style:flex-grow={p.share}>{labels.has(i) ? p.shareText : ''}</span>
		{/each}
	</div>
	{#if active}
		{#key active.id}
			<div
				class="pc-say mp-sub mp-w6"
				bind:clientWidth={sayW}
				style:left="{box ? sayAt(box, Math.min(sayW, room), room) : 0}px"
			>
				<span class="pc-sayn">{active.label}</span>
				<span class="nowrap"><Money fig={active.fig} /></span>
				<span class="nowrap">{active.shareText}</span>
			</div>
		{/key}
	{/if}
</div>

<style>
	/* the bar: a 2 px gap of the surface between parts; the chosen part lifts, the rest step back */
	.pc-barw,
	.pc-lab {
		position: relative;
	}
	.pc-bar,
	.pc-slots {
		display: flex;
		gap: 2px;
		height: 36px;
	}
	.pc-bar {
		position: relative;
		cursor: pointer;
	}
	.pc-slots {
		position: absolute;
		inset: 0;
	}
	.pc-seg,
	.pc-slots > span {
		display: block;
		flex: 0 1 0;
		min-width: 4px;
		height: 100%;
	}
	.pc-seg:first-child {
		border-radius: 10px 4px 4px 10px;
	}
	.pc-seg:last-child {
		border-radius: 4px 10px 10px 4px;
	}
	.pc-seg:only-child {
		border-radius: 10px;
	}
	.pc-seg.on {
		position: relative;
		z-index: 2;
		transform: translateY(-9px);
		border-radius: 6px;
		box-shadow:
			0 0 0 2px var(--mp-surface),
			0 0 0 4px var(--mp-ink);
	}
	/* its outline, where it stood */
	.pc-slots > .pc-slot {
		position: relative;
	}
	.pc-slot::after {
		content: '';
		position: absolute;
		inset: 0;
		border: 1.5px dashed var(--mp-ink-2);
		border-radius: 6px;
	}
	.pc-piece {
		position: absolute;
		top: 0;
		height: 36px;
		border-radius: 4px;
		transform-origin: 0 0;
		pointer-events: none;
	}

	.pc-lab {
		margin-top: -6px;
	}
	.pc-barl {
		display: flex;
		gap: 2px;
		font-variant-numeric: tabular-nums;
	}
	.pc-barl.pc-gone {
		visibility: hidden;
	}
	.pc-barl > span {
		flex: 0 1 0;
		min-width: 4px;
		overflow: hidden;
		white-space: nowrap;
	}
	/* the chosen part's name, figure and share: a long name is cut before it leaves the card */
	.pc-say {
		position: absolute;
		top: 0;
		display: flex;
		gap: 8px;
		max-width: 100%;
		color: var(--mp-ink);
		font-variant-numeric: tabular-nums;
	}
	.pc-sayn {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
