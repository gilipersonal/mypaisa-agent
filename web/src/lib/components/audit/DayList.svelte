<script lang="ts" generics="T, K extends string | number">
	// A list in time as days (MA-381, option a; Web v5 · Lists 1a board 6), for Audit's changes and Files. A day is a
	// card. Today is open; each day before it is one line saying how many entries and by whom, and opens in the page on
	// request. A statement's rows are one run, opened on request. An opened day shows eight lines (five on a phone), then
	// the rest as one line and "Show all". Nothing scrolls inside a box of its own: the page scrolls.
	// A row opens as a page of its own (MA-473), and the days stay as they were opened for the way back. Every line is a
	// button in the Tab order; the up and down arrows move between them, Home and End go to the first and last.
	import type { Snippet } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import Layers from '@lucide/svelte/icons/layers';
	import type { DayGroup } from '#lib/api/audit.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import MoreLine from './MoreLine.svelte';
	import { capped, isOpen, moreWords, piecesOf } from './fold.ts';
	import { nextIndex } from './view.ts';

	let {
		days,
		label,
		unit,
		idOf,
		runOf = () => undefined,
		cap,
		line,
		runLine,
		rowClass = '',
		row,
		onChoose
	}: {
		days: readonly DayGroup<T>[];
		/** "Changes", "Files". */
		label: string;
		/** "row", "file": what the more line counts. */
		unit: string;
		idOf: (item: T) => K;
		runOf?: (item: T) => { id: string; title: string } | undefined;
		/** How many lines an opened day shows before "Show all". */
		cap: number;
		/** A day's one line: who wrote it and what it holds. */
		line: (day: DayGroup<T>) => string;
		/** A folded run's second line: "Akash · from a file · one run". */
		runLine?: (items: readonly T[]) => string;
		rowClass?: string;
		row: Snippet<[T]>;
		onChoose: (id: K) => void;
	} = $props();

	/** The member's own choices: a day opened or folded, a day shown whole, a run opened or folded. */
	const opened = new SvelteMap<string, boolean>();
	const whole = new SvelteMap<string, boolean>();
	const runs = new SvelteMap<string, boolean>();

	let box: HTMLElement | undefined = $state();
	const uid = $props.id();

	function onkeydown(event: KeyboardEvent) {
		const lines = [...(box?.querySelectorAll<HTMLElement>('[data-nav]') ?? [])];
		const at = lines.indexOf(document.activeElement as HTMLElement);
		const to = nextIndex(event.key, at < 0 ? 0 : at, lines.length);
		if (to === null) return;
		event.preventDefault();
		lines[to]?.focus();
	}
</script>

{#snippet rowButton(item: T, inRun: boolean)}
	{@const id = idOf(item)}
	<button
		type="button"
		class="au-arow {rowClass}"
		class:au-inrun={inRun}
		data-nav
		data-id={String(id)}
		onclick={() => {
			onChoose(id);
		}}
	>
		{@render row(item)}
	</button>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the arrows move between its buttons) -->
<div bind:this={box} class="au-days mp-reveal" role="group" aria-label={label} {onkeydown}>
	{#each days as day, d (day.label)}
		{@const open = isOpen(opened.get(day.label), day.today === true, false)}
		{@const pieces = piecesOf(day.items, runOf)}
		{@const all = whole.get(day.label) ?? false}
		{@const part = capped(pieces, cap, all)}
		<section class="mp-card au-lcard au-day" class:open>
			<h2 class="au-dhw">
				<button
					type="button"
					class="au-dh"
					aria-expanded={open}
					aria-controls="{uid}-d{d}"
					data-nav
					data-testid={TestIDs.foldDay}
					onclick={() => {
						opened.set(day.label, !open);
					}}
				>
					<span class="au-mn">
						<span class="mp-sub mp-w6">{day.label} · {day.count}</span>
						<span class="mp-foot mp-ink2">{line(day)}</span>
					</span>
					{#if open}<ChevronUp class="lc chv" aria-hidden="true" />{:else}<ChevronDown
							class="lc chv"
							aria-hidden="true"
						/>{/if}
				</button>
			</h2>
			{#if open}
				<div class="au-dbody" id="{uid}-d{d}">
					{#each part.shown as p (p.kind === 'row' ? `r${String(idOf(p.item))}` : `u${p.id}`)}
						{#if p.kind === 'row'}
							{@render rowButton(p.item, false)}
						{:else}
							{@const runOpen = runs.get(p.id) ?? false}
							<button
								type="button"
								class="au-arow au-run"
								class:open={runOpen}
								aria-expanded={runOpen}
								data-nav
								data-testid={TestIDs.foldRun}
								onclick={() => {
									runs.set(p.id, !runOpen);
								}}
							>
								<span class="mp-row-lead mp-neutral au-runic" aria-hidden="true"><Layers class="lc lc-s" /></span>
								<span class="au-mn">
									<span class="mp-sub mp-w6 au-nm">From {p.title}</span>
									{#if runLine}<span class="mp-foot mp-ink2">{runLine(p.items)}</span>{/if}
								</span>
								<span class="au-rt">
									<span class="mp-chip chip-s mp-neutral au-how">{p.items.length} {unit}s</span>
									{#if runOpen}<ChevronUp class="lc chv" aria-hidden="true" />{:else}<ChevronDown
											class="lc chv"
											aria-hidden="true"
										/>{/if}
								</span>
							</button>
							{#if runOpen}
								<div class="au-runrows">
									{#each p.items as item (idOf(item))}{@render rowButton(item, true)}{/each}
								</div>
							{/if}
						{/if}
					{/each}
					{#if pieces.length > cap}
						<MoreLine
							cls="au-moreline"
							words={moreWords(part.rest, day.count)}
							all={`Show all ${day.count}`}
							expanded={all}
							of={day.label}
							onToggle={() => {
								whole.set(day.label, !all);
							}}
						/>
					{/if}
				</div>
			{/if}
		</section>
	{/each}
</div>
