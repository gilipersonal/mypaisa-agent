<script lang="ts">
	// Audit's list (MA-184, 1a): every row, newest first, in days. A file opened is a row too, in lighter type, so the
	// changes lead. The list is one stop in the Tab order: inside it the up and down arrows move the choice and the
	// detail follows, Home and End go to the first and last row, and Return on a row whose change has a file opens it.
	// Beside its detail the chosen row is filled; as the page, a click or Return pushes the row as its own page.
	import Trash from '@lucide/svelte/icons/trash';
	import type { DayGroup, RowItem } from '#lib/api/audit.ts';
	import BeforeAfter from './BeforeAfter.svelte';
	import HowChip from './HowChip.svelte';
	import { HOW, nextIndex } from './view.ts';

	let {
		days,
		chosen,
		split,
		onChoose,
		onEnter
	}: {
		days: readonly DayGroup<RowItem>[];
		/** The row beside the list, when the page is wide enough for both. */
		chosen: number | null;
		split: boolean;
		/** Beside the detail: choose the row. As the page: push the row as its own page. */
		onChoose: (id: number) => void;
		/** Return on a chosen row: open its file, when it has one. */
		onEnter: (id: number) => void;
	} = $props();

	let box: HTMLElement | undefined = $state();
	const order = $derived(days.flatMap((d) => d.items.map((r) => r.id)));
	const stop = $derived(split && chosen !== null && order.includes(chosen) ? chosen : order[0]);

	// The chosen row is brought into the list's view when the page opens on it, or a link chooses it.
	$effect(() => {
		if (chosen === null || !split) return;
		box?.querySelector<HTMLElement>(`[data-row="${String(chosen)}"]`)?.scrollIntoView({ block: 'nearest' });
	});

	function onkeydown(event: KeyboardEvent) {
		const at = order.indexOf(Number((document.activeElement as HTMLElement | null)?.dataset.row));
		if (event.key === 'Enter' && at >= 0) {
			const id = order[at];
			if (id === undefined) return;
			event.preventDefault();
			if (split && id === chosen) onEnter(id);
			else onChoose(id);
			return;
		}
		const to = nextIndex(event.key, at < 0 ? 0 : at, order.length);
		if (to === null) return;
		event.preventDefault();
		const id = order[to];
		if (id === undefined) return;
		box?.querySelector<HTMLElement>(`[data-row="${String(id)}"]`)?.focus();
		if (split) onChoose(id);
	}
</script>

<div class="mp-card au-lcard">
	<div bind:this={box} class="au-lbox" role="listbox" aria-label="Changes" tabindex="-1" {onkeydown}>
		{#each days as day (day.label)}
			<div role="group" aria-label={`${day.label}, ${day.count}`}>
				<div class="au-aday" aria-hidden="true"><span>{day.label}</span><span>{day.count}</span></div>
				{#each day.items as r (r.id)}
					{@const on = split && r.id === chosen}
					<button
						type="button"
						class="au-arow"
						class:on
						role="option"
						aria-selected={on}
						data-row={r.id}
						tabindex={r.id === stop ? 0 : -1}
						onclick={() => {
							onChoose(r.id);
						}}
					>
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
					</button>
				{/each}
			</div>
		{/each}
	</div>
</div>
