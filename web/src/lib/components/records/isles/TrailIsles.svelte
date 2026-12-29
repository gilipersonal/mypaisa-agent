<script lang="ts">
	// How it got here, beside the islands (MA-469 in MA-497's 3a): the money trail of every investment and deposit, or of
	// one kind of them, with the switch between. A step pressed lights the records behind it on the islands and keeps the
	// card to them; they are listed here too, each with its part of the step, the largest first.
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { KindId, ListGroup } from '#lib/wealth/records.ts';
	import type { TrailStep, TrailWay } from '#lib/wealth/trail.ts';
	import { kindName } from '../kinds.ts';
	import RecordRow from '../RecordRow.svelte';
	import { rowsBehind, rowsHead, ranked } from '../trail.ts';
	import TrailChart from '../TrailChart.svelte';
	import type { IslesPage } from './front.svelte.ts';

	let {
		page,
		of = $bindable(),
		onstep
	}: {
		page: IslesPage;
		/** The kind it is the trail of; every one when left out. */
		of?: KindId | undefined;
		/** A step was pressed: which, or none when it leads to no record. */
		onstep?: ((step: { way: TrailWay; of: KindId | undefined } | undefined) => void) | undefined;
	} = $props();

	const kinds = $derived(page.groups.filter((g): g is ListGroup & { id: KindId } => g.trail !== undefined));
	const group = $derived(kinds.find((g) => g.id === of));
	const trail = $derived(group?.trail ?? page.trail ?? kinds[0]?.trail);
	const rows = $derived((group ? [group] : page.groups).flatMap((g) => g.rows));

	let chosen = $state<number | undefined>();
	function choose(at: number | undefined) {
		if (at === chosen) return;
		chosen = at;
		const way = at === undefined ? undefined : trail?.steps[at]?.way;
		onstep?.(way && rowsBehind(rows, way).length > 0 ? { way, of: group?.id } : undefined);
	}
	function turn(to: KindId | undefined) {
		of = to;
		chosen = undefined;
		onstep?.(undefined);
	}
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

{#if trail}
	{#if kinds.length > 1}
		<div class="asl-seg" role="group" aria-label="Which of them">
			<button
				type="button"
				aria-pressed={group === undefined}
				data-testid={TestIDs.isleTrailOf}
				onclick={() => {
					turn(undefined);
				}}
			>
				All of it
			</button>
			{#each kinds as k (k.id)}
				<button
					type="button"
					aria-pressed={group === k}
					data-testid={TestIDs.isleTrailOf}
					onclick={() => {
						turn(k.id);
					}}
				>
					{kindName(k)}
				</button>
			{/each}
		</div>
	{/if}
	{#key group?.id}
		<TrailChart steps={trail.steps} label="How it got to what it is now" bind:chosen={() => chosen, choose} {behind} />
	{/key}
{/if}
