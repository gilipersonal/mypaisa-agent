<script lang="ts">
	// One day's calendar leaf (MA-481): its month, day and year on a pad, and under it, once the day has paid, a tick and
	// Paid. Pressed, it opens what pays out on it (MA-483), and turns over to the days left. While the card arrives, the
	// leaves from today on lie on the pad and flip past (LeavesShow).
	import Check from '@lucide/svelte/icons/check';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { LeavesShow } from './leaves-show.svelte.ts';
	import { backOf } from './leaves-story.ts';
	import { leafSaid, type Leaf, type PayDay } from './leaves.ts';

	let {
		day,
		show,
		paid,
		next,
		by,
		open,
		turned,
		story,
		onpress
	}: {
		day: PayDay;
		show: LeavesShow;
		paid: boolean;
		next: boolean;
		/** The month shown, in words. */
		by: string;
		/** Whether what it opens is open, and the id of that. */
		open: boolean;
		story: string;
		/** Its other side is up, or on its way back. */
		turned: boolean;
		onpress: (leaf: HTMLElement) => void;
	} = $props();
	const said = $derived(leafSaid(day, { paid, next, by }));
	const back = $derived(backOf(day));
</script>

{#snippet words(leaf: Leaf)}<em>{leaf.month}</em><b>{leaf.day}</b><small>{leaf.year ?? ''}</small>{/snippet}

<button
	type="button"
	class="hm-leaf"
	aria-label={said}
	aria-expanded={open}
	aria-controls={open ? story : undefined}
	data-testid={TestIDs.homeDate}
	onclick={(e) => {
		onpress(e.currentTarget);
	}}
>
	<span class="hm-pad" aria-hidden="true">
		<span class="hm-sheet hm-done">
			<em>{day.leaf.day} {day.leaf.month}</em><Check class="lc" /><small>Paid</small>
		</span>
		{#each show.past[day.on] ?? [] as past, i (i)}
			<span
				class="hm-sheet"
				{@attach (node: HTMLElement) => {
					show.flap(node, past);
				}}
			>
				{@render words(past.leaf)}<i class="hm-shade"></i>
			</span>
		{/each}
		<span class="hm-sheet hm-face">{@render words(day.leaf)}<i class="hm-shade"></i></span>
		{#if turned}
			<span class="hm-sheet hm-other" class:hm-long={back.big.length > 3}>
				<em>{back.top}</em><b>{back.big}</b><small>{back.small}</small>
			</span>
		{/if}
	</span>
</button>
