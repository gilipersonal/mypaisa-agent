<script lang="ts">
	// One sheet of paper as its own small picture (MA-496, 1d), so that it moves without anything being drawn again. One that is
	// thick enough, and one lifted out as its own mountain, has a range of folded paper inside its edge and the evening lying on
	// it; a thinner one of a kind that is there already has a print.
	import type { Cut } from './cut.ts';
	import Folds from './Folds.svelte';
	import { printOf } from './paper.ts';

	interface Props {
		id: string;
		cut: Cut;
		nth: number;
		ground: number;
		/** The picture's shared prints and filters, by the start of their ids. */
		shared: string;
		/** It lies on another: it throws a shade on it. */
		on: boolean;
	}
	let { id, cut, nth, ground, shared, on }: Props = $props();

	const box = $derived(cut.box);
	const view = $derived(`${String(box.x)} ${String(box.y)} ${String(box.width)} ${String(box.height)}`);
	const print = $derived(printOf(nth));
</script>

<svg class="rz-l" width={box.width} height={box.height} viewBox={view} aria-hidden="true">
	{#if on}
		<!-- the shade lies only on what is under it, however thin the sheet is -->
		<clipPath id="{id}-under"><path d="{cut.low} V{ground} H{box.x} Z" /></clipPath>
		<g clip-path="url(#{id}-under)">
			<path d={cut.low} class="rz-cast" class:thin={!cut.thick} filter="url(#{shared}-cast)" />
		</g>
	{/if}
	<path d={cut.body} class="rz-paper" />
	{#if on && print && !cut.inside}<path d={cut.body} fill="url(#{shared}-print-{print})" />{/if}
	{#if cut.inside !== null || cut.thick}<clipPath id="{id}-in"><path d={cut.body} /></clipPath>{/if}
	{#if cut.inside}
		<linearGradient id="{id}-mist" gradientUnits="userSpaceOnUse" x1="0" y1={cut.inside.mist} x2="0" y2={cut.bottom}>
			<stop offset="0" class="rz-mist-0" />
			<stop offset="1" class="rz-mist-1" />
		</linearGradient>
		<g clip-path="url(#{id}-in)">
			<Folds
				folds={cut.inside.folds}
				blur={cut.inside.soft ? `url(#${shared}-fold)` : undefined}
				mist="url(#{id}-mist)"
			/>
			{#each cut.inside.leaves as leaf, i (i)}<path d={leaf} class="rz-leaf rz-leaf{i}" />{/each}
			{#if cut.inside.past}
				<rect x={box.x} y="0" width={cut.inside.past.x - box.x} height={ground} class="rz-past" />
				<path d="M{cut.inside.past.x} 0V{ground}" class="rz-past-edge" />
				{#if cut.inside.past.feet}<path d={cut.inside.past.feet} class="rz-feet" />{/if}
			{/if}
		</g>
	{:else if cut.thick}
		<path d={cut.up} class="rz-light" clip-path="url(#{id}-in)" />
	{/if}
	<path d={cut.up} class="rz-edge" />
</svg>
{#if cut.inside}
	<svg class="rz-l rz-warm" width={box.width} height={box.height} viewBox={view} aria-hidden="true">
		<linearGradient
			id="{id}-warm"
			gradientUnits="userSpaceOnUse"
			x1={cut.right * 0.1}
			y1={cut.inside.mist - (ground - cut.inside.mist) * 0.4}
			x2={cut.right}
			y2={ground}
		>
			<stop offset="0" class="rz-warm-0" />
			<stop offset="0.5" class="rz-warm-1" />
			<stop offset="1" class="rz-warm-2" />
		</linearGradient>
		<path d={cut.body} fill="url(#{id}-warm)" />
	</svg>
{/if}
