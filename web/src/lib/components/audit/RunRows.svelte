<script lang="ts">
	// Today's runs (MA-184, 1a; MA-196): as the day went, the jobs at $0.00 and each chat run with its model, tokens,
	// cost and tools. Another member's words never show, only the cost and the tools of their run. The same keys as
	// Audit's list.
	import type { RunItem, Words } from '#lib/api/audit.ts';
	import Fig from './Fig.svelte';
	import Outcome from './Outcome.svelte';
	import Said from './Said.svelte';
	import { nextIndex } from './view.ts';

	let {
		runs,
		head,
		title = 'Today’s runs',
		chosen,
		split,
		onChoose
	}: {
		runs: readonly RunItem[];
		head: Words;
		title?: string;
		chosen: string | null;
		split: boolean;
		onChoose: (id: string) => void;
	} = $props();

	let box: HTMLElement | undefined = $state();
	const order = $derived(runs.map((r) => r.id));
	const stop = $derived(split && chosen !== null && order.includes(chosen) ? chosen : order[0]);

	// The chosen row is brought into the list's view when the page opens on it, or a link chooses it.
	$effect(() => {
		if (chosen === null || !split) return;
		box?.querySelector<HTMLElement>(`[data-run="${chosen}"]`)?.scrollIntoView({ block: 'nearest' });
	});

	function onkeydown(event: KeyboardEvent) {
		const at = order.indexOf((document.activeElement as HTMLElement | null)?.dataset.run ?? '');
		if (event.key === 'Enter' && at >= 0) {
			const id = order[at];
			event.preventDefault();
			if (id !== undefined) onChoose(id);
			return;
		}
		const to = nextIndex(event.key, at < 0 ? 0 : at, order.length);
		if (to === null) return;
		event.preventDefault();
		const id = order[to];
		if (id === undefined) return;
		box?.querySelector<HTMLElement>(`[data-run="${id}"]`)?.focus();
		if (split) onChoose(id);
	}
</script>

<div class="mp-card au-lcard">
	<div class="au-lhead">
		<h2 class="mp-hl au-ttl">{title}</h2>
		<span class="mp-foot mp-ink2"><Said words={head} /></span>
	</div>
	<div bind:this={box} class="au-lbox" role="listbox" aria-label={title} tabindex="-1" {onkeydown}>
		{#each runs as r (r.id)}
			{@const on = split && r.id === chosen}
			<button
				type="button"
				class="au-rrun"
				class:on
				role="option"
				aria-selected={on}
				data-run={r.id}
				tabindex={r.id === stop ? 0 : -1}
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
	</div>
</div>
