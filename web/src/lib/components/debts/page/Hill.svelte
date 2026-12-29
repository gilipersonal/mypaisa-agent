<script lang="ts">
	// One debt's own small range, before all that is owed and on one scale with it (MA-496, 1d), so that a card says how much
	// of the whole it is with no figure read. Drawn over the page's whole walk; the pale shape behind it is all the loans.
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

	const whole = $derived(all && !hidden ? heightsOf(all, t) : undefined);
	const most = $derived(hidden ? 1 : Math.max(...(whole ?? heightsOf(sheets, t)), 0) || 1);
	const shape = $derived.by(() => {
		if (!whole || whole.length < 2) return undefined;
		const x = (i: number) => ((i / (whole.length - 1)) * width).toFixed(1);
		const y = (v: number) => (height - (v / most) * (height - 4)).toFixed(1);
		return `M0 ${String(height)}${whole.map((v, i) => `L${x(i)} ${y(v)}`).join('')}L${String(width)} ${String(height)}Z`;
	});
</script>

<span class="dr-hill" style:height="{height}px" aria-hidden="true">
	{#if shape}<svg {width} {height} viewBox="0 0 {width} {height}"><path class="dr-all" d={shape} /></svg>{/if}
	{#if width > 0}<Small {t} {sheets} {width} {height} {most} {hidden} sun={false} />{/if}
</span>
