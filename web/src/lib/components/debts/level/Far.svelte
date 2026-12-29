<script lang="ts">
	// All of the way at once, and back (MA-496).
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

	const done = $derived(at >= to);
	const words = $derived(done ? back : there);
	const said = $derived(short ? (done ? short.back : short.there) : words);
</script>

<button
	type="button"
	class="dl-btn field lvl-far"
	aria-label={said === words ? undefined : words}
	onclick={() => {
		go(done ? from : to);
	}}
>
	{#if done}<ChevronLeft class="lc" aria-hidden="true" />{/if}{said}{#if !done}<ChevronRight
			class="lc"
			aria-hidden="true"
		/>{/if}
</button>
