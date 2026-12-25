<script lang="ts">
	// One day's calendar leaf (MA-481): its month, day and year on a pad, and under it, once the day has paid, a tick and
	// Paid. It takes the page to its month; a day past the line's last month is a leaf with nothing to press. While the
	// card arrives, the leaves from today on lie on the pad and flip past (LeavesShow).
	import Check from '@lucide/svelte/icons/check';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import type { LeavesShow } from './leaves-show.svelte.ts';
	import { leafSaid, type Leaf, type PayDay } from './leaves.ts';

	let {
		choice,
		day,
		show,
		paid,
		next
	}: { choice: HomeChoice; day: PayDay; show: LeavesShow; paid: boolean; next: boolean } = $props();
	const month = $derived(day.atMonth);
	const to = $derived(month === undefined ? undefined : choice.page.months[month]?.label);
	const said = $derived(leafSaid(day, { paid, next, by: choice.month.label, to }));
</script>

{#snippet words(leaf: Leaf)}<em>{leaf.month}</em><b>{leaf.day}</b><small>{leaf.year ?? ''}</small>{/snippet}

{#snippet pad()}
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
	</span>
{/snippet}

{#if month === undefined || to === undefined}
	<span class="hm-leaf" role="img" aria-label={said}>{@render pad()}</span>
{:else}
	<button
		type="button"
		class="hm-leaf"
		aria-label={said}
		aria-pressed={choice.kept && choice.picked === month}
		data-testid={TestIDs.homeDate}
		onclick={() => {
			choice.pick(month);
		}}
	>
		{@render pad()}
	</button>
{/if}
