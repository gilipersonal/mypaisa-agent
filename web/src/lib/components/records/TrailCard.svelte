<script lang="ts">
	// How the investments and the deposits, or the one of them open in the list, got to what they are (MA-469, option 1c): the money trail, and under
	// it the records behind the step picked, the largest three and the rest over the page (MA-465).
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import type { ListRow } from '#lib/wealth/records.ts';
	import type { Trail, TrailStep } from '#lib/wealth/trail.ts';
	import Bits from './Bits.svelte';
	import RecordRow from './RecordRow.svelte';
	import TrailChart from './TrailChart.svelte';
	import { ranked, rowsBehind, rowsHead } from './trail.ts';

	let {
		trail,
		rows,
		onAll
	}: {
		trail: Trail;
		/** Every record the trail counts. */
		rows: readonly ListRow[];
		/** Goes back to every kind, while the card shows one. */
		onAll?: (() => void) | undefined;
	} = $props();

	const uid = $props.id();
</script>

{#snippet behind(step: TrailStep)}
	{@const all = rowsBehind(rows, step.way)}
	{@const kept = keptCount(all.length)}
	{#snippet list(some: readonly (typeof all)[number][])}
		{#each some as x (x.row.id)}
			<RecordRow row={x.row} base="/assets" part={{ way: step.way, fig: x.fig }} />
		{/each}
	{/snippet}
	{#if all.length > 0}
		<h3 class="trl-h">{rowsHead(step.name, kept, all.length, ranked(all))}</h3>
		<div class="trl-rows">{@render list(all.slice(0, kept))}</div>
		{#if all.length > kept}
			<ShowAll title={step.name} noun="records" groups={[{ id: 'all', rows: all }]} rows={list} />
		{/if}
	{/if}
{/snippet}

<section class="l5-card" aria-labelledby="{uid}-h">
	<div class="l5-ch">
		<h2 id="{uid}-h" class="mp-hl m-0"><Bits bits={trail.title} /></h2>
		{#if onAll}
			<button type="button" class="mp-btn mp-btn-plain trl-all min-h-11" onclick={onAll}>All kinds</button>
		{:else if trail.aside}
			<span class="mp-foot mp-ink2">{trail.aside}</span>
		{/if}
	</div>
	<div class="l5-pad">
		<TrailChart steps={trail.steps} label="How it got to what it is now" {behind} />
	</div>
</section>
