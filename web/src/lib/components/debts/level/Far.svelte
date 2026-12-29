<script lang="ts">
	// All of the way at once, and back to where it began: today, or the first month of a loan that is cleared (MA-496). Today
	// may stand in the middle of the way, so before it the way back goes on.
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { MonthNo } from '../parts.ts';

	let {
		at,
		from,
		to,
		there,
		back,
		short,
		go
	}: {
		at: MonthNo;
		from: MonthNo;
		to: MonthNo;
		there: string;
		back: string;
		short?: { there: string; back: string } | undefined;
		go: (month: MonthNo) => void;
	} = $props();

	const ahead = $derived(at < from);
	const home = $derived(ahead || at >= to);
	const words = $derived(home ? back : there);
	const said = $derived(short ? (home ? short.back : short.there) : words);
</script>

<button
	type="button"
	class="dl-btn field lvl-far"
	aria-label={said === words ? undefined : words}
	onclick={() => {
		go(home ? from : to);
	}}
>
	{#if home && !ahead}<ChevronLeft class="lc" aria-hidden="true" />{/if}{said}{#if !home || ahead}<ChevronRight
			class="lc"
			aria-hidden="true"
		/>{/if}
</button>
