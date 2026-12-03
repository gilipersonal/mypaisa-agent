<script lang="ts">
	// Audit's list (MA-184, 1a; MA-381, option a): every row, newest first, in days. Today is open and every day before
	// it is one line saying how many rows and by whom; the rows one statement wrote fold as one run. A file opened is a
	// row too, in lighter type, so the changes lead. Beside its detail the chosen row is filled; as the page, a click or
	// Return pushes the row as its own page. Return on the chosen row whose change has a file opens it.
	import Trash from '@lucide/svelte/icons/trash';
	import type { DayGroup, RowItem } from '#lib/api/audit.ts';
	import BeforeAfter from './BeforeAfter.svelte';
	import DayList from './DayList.svelte';
	import HowChip from './HowChip.svelte';
	import { capitalised, changesLine, tally, whoOf } from './fold.ts';
	import { HOW } from './view.ts';

	let {
		days,
		chosen,
		split,
		cap,
		onChoose,
		onEnter
	}: {
		days: readonly DayGroup<RowItem>[];
		/** The row beside the list, when the page is wide enough for both. */
		chosen: number | null;
		split: boolean;
		/** How many lines an opened day shows before "Show all". */
		cap: number;
		/** Beside the detail: choose the row. As the page: push the row as its own page. */
		onChoose: (id: number) => void;
		/** Return on a chosen row: open its file, when it has one. */
		onEnter: (id: number) => void;
	} = $props();

	/** A folded run's second line: "Akash 2 · from a file · one run". */
	function runLine(items: readonly RowItem[]): string {
		const first = items[0];
		return capitalised(`${tally(items.map(whoOf))} · ${first ? HOW[first.how].words : ''} · one run`);
	}
</script>

{#snippet row(r: RowItem)}
	<span class="au-tm">{r.time}</span>
	<span class="au-mn">
		<span class="mp-sub au-nm" class:mp-w6={!r.opening}>{r.title}</span>
		<span class="mp-foot">
			{#if r.change}{#if r.change.label}<span class="mp-ink2 au-lab">{r.change.label}</span>{/if}<BeforeAfter
					before={r.change.before}
					after={r.change.after}
				/>{:else if r.line}<span class="mp-ink2">{r.line}</span>{/if}<span class="mp-ink2 au-sp">
				· {r.who}
			</span><span class="mp-ink2 au-sp au-how-w">· {HOW[r.how].words}</span>{#if r.deleted}<span
					class="mp-ink2 au-sp au-how-w"
				>
					· deleted record
				</span>{/if}
		</span>
	</span>
	<span class="au-rt">
		<HowChip how={r.how} />
		{#if r.deleted}
			<span class="mp-chip chip-s mp-neutral au-how">
				<Trash class="lc" aria-hidden="true" />Deleted record
			</span>
		{/if}
	</span>
{/snippet}

<DayList
	{days}
	label="Changes"
	unit="row"
	idOf={(r: RowItem) => r.id}
	runOf={(r: RowItem) => r.run}
	{chosen}
	{split}
	{cap}
	line={changesLine}
	{runLine}
	{row}
	{onChoose}
	{onEnter}
/>
