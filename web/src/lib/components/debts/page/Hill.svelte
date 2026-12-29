<script lang="ts">
	// One debt's own small range, before all that is owed and on one scale with it (MA-496, 1d), so that a card says how much
	// of the whole it is with no figure read. Drawn over the page's whole walk, from the same paper as the picture: the range
	// behind is all the loans in the card's own colour, and the lit one before it is this loan's.
	import type { MonthNo, RidgeSheet } from '../parts.ts';
	import Small from '../ridge/Small.svelte';
	import { heightsOf } from './months.ts';

	let {
		t,
		sheets,
		all,
		width,
		height,
		hidden
	}: {
		t: readonly MonthNo[];
		sheets: readonly RidgeSheet[];
		/** Every loan's paper; none to stand alone, on a scale of its own. */
		all?: readonly RidgeSheet[] | undefined;
		width: number;
		height: number;
		hidden: boolean;
	} = $props();

	/** Hidden, every sheet that comes here is as thick as the next, and only its end is told: a card's own is drawn half as
	 * high as the rest together, the same on each, since its part of a stack would only count them. */
	const HALF = 2;
	const top = (some: readonly RidgeSheet[]) => Math.max(...heightsOf(some, t), 0) || 1;
	const most = $derived(top(all ?? sheets));
	const own = $derived(hidden ? top(sheets) * (all ? HALF : 1) : most);
</script>

<span class="dr-hill" style:height="{height}px" aria-hidden="true">
	{#if width > 0}
		{#if all}<span class="dr-all"><Small {t} sheets={all} {width} {height} {most} {hidden} sun={false} /></span>{/if}
		<Small {t} {sheets} {width} {height} most={own} {hidden} sun={false} />
	{/if}
</span>
