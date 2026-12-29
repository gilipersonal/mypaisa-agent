<script lang="ts">
	// The walk without a drag (MA-496): a step back, a step on, and all of the way at once. A step is a month, or a year of a
	// past that is on record a year at a time. At either end one is off but keeps the focus, so that the keyboard is never
	// left nowhere.
	import type { Snippet } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { MonthNo } from '../parts.ts';
	import Far from './Far.svelte';

	let {
		at,
		t,
		home,
		step = 'month',
		there,
		back,
		short,
		go,
		more
	}: {
		at: MonthNo;
		/** The months of the walk, from its first to its last. */
		t: readonly MonthNo[];
		/** Where the way back leads; its first month where none is given. */
		home?: MonthNo;
		step?: 'month' | 'year';
		/** "Walk to Jan 2030" and "Back to today"; `short` is what stands where there is little room. */
		there: string;
		back: string;
		short?: { there: string; back: string } | undefined;
		go: (month: MonthNo) => void;
		more?: Snippet | undefined;
	} = $props();

	const month = $derived(Math.round(at));
	const from = $derived(home ?? t[0] ?? month);
	const to = $derived(t.at(-1) ?? month);
	const before = $derived(t.findLast((m) => m < month));
	const after = $derived(t.find((m) => m > month));
</script>

<button
	type="button"
	class="lvl-ic"
	aria-label="A {step} back"
	aria-disabled={before === undefined}
	onclick={() => {
		if (before !== undefined) go(before);
	}}
>
	<ChevronLeft class="lc" aria-hidden="true" />
</button>
<button
	type="button"
	class="lvl-ic"
	aria-label="A {step} on"
	aria-disabled={after === undefined}
	onclick={() => {
		if (after !== undefined) go(after);
	}}
>
	<ChevronRight class="lc" aria-hidden="true" />
</button>
<Far {at} {from} {to} {there} {back} {short} {go} />
{@render more?.()}
