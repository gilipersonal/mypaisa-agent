<script lang="ts">
	// Today's runs (MA-184, 1a; MA-196; MA-381, option a): as the day went, the jobs at $0.00 and each chat run with its
	// model, tokens, cost and tools. Another member's words never show, only the cost and the tools of their run. Today
	// is the one day Activity holds, and it is open: eight runs (five on a phone), then the rest as one line and "Show
	// all", added in the page's own flow. Every run is a button in the Tab order; the arrows move between them, and
	// a run opens as a page of its own (MA-473).
	import type { RunItem, Words } from '#lib/api/audit.ts';
	import Fig from './Fig.svelte';
	import MoreLine from './MoreLine.svelte';
	import Outcome from './Outcome.svelte';
	import Said from './Said.svelte';
	import { capped, moreWords } from './fold.ts';
	import { nextIndex } from './view.ts';
	import { counted } from '#lib/stub/audit.ts';

	let {
		runs,
		head,
		title = 'Today’s runs',
		cap,
		onChoose
	}: {
		runs: readonly RunItem[];
		head: Words;
		title?: string;
		/** How many runs show before "Show all". */
		cap: number;
		onChoose: (id: string) => void;
	} = $props();

	let box: HTMLElement | undefined = $state();
	let all = $state(false);
	const part = $derived(capped(runs, cap, all));
	const total = $derived(counted(runs.length, 'run'));

	function onkeydown(event: KeyboardEvent) {
		const lines = [...(box?.querySelectorAll<HTMLElement>('[data-run]') ?? [])];
		const at = lines.indexOf(document.activeElement as HTMLElement);
		const to = nextIndex(event.key, at < 0 ? 0 : at, lines.length);
		if (to === null) return;
		event.preventDefault();
		lines[to]?.focus();
	}
</script>

<section class="mp-card au-lcard au-day open">
	<div class="au-lhead">
		<h2 class="mp-hl au-ttl">{title}</h2>
		<span class="mp-foot mp-ink2"><Said words={head} /></span>
	</div>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the arrows move between its buttons) -->
	<div bind:this={box} class="au-dbody mp-reveal" role="group" aria-label={title} {onkeydown}>
		{#each part.shown as r (r.id)}
			<button
				type="button"
				class="au-rrun"
				data-run={r.id}
				onclick={() => {
					onChoose(r.id);
				}}
			>
				<span class="au-tm">{r.time}</span>
				<span class="au-mn">
					<span class="mp-sub mp-w6">{r.name}</span>
					<span class="mp-foot mp-ink2"><Said words={r.sub} /></span>
					{#if r.meta}<span class="mp-foot mp-ink2 au-mlp">{r.meta}</span>{/if}
					{#if r.tools}<span class="au-tl au-tl-i">{r.tools}</span>{/if}
				</span>
				<span class="au-r-rt">
					{#if r.cost}<span class="mp-sub mp-w6 au-cost"><Fig m={r.cost} /></span>{/if}
					{#if r.meta}<span class="mp-foot mp-ink2 au-ml">{r.meta}</span>{/if}
					<Outcome out={r.out} />
				</span>
			</button>
		{/each}
		{#if runs.length > cap}
			<MoreLine
				cls="au-moreline"
				words={moreWords(part.rest, total)}
				all={`Show all ${total}`}
				expanded={all}
				of={title}
				onToggle={() => {
					all = !all;
				}}
			/>
		{/if}
	</div>
</section>
