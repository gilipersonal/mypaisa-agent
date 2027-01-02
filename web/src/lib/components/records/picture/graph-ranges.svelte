<script lang="ts" generics="Id extends string">
	// How far back a graph looks (MA-489): the ranges it already had, each struck where it cannot be drawn, which says why
	// when it is pressed. A pension's say what each came to. Choosing one is told in the line under the graph.
	import type { Fig } from '#lib/wealth/overview.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Money from '../Money.svelte';
	import type { PicState } from './pic.svelte.ts';

	interface Range {
		id: Id;
		label: string;
		off?: string;
		change?: Fig;
		word?: 'more' | 'less';
	}
	let {
		ranges,
		shown,
		pic,
		onChoose
	}: {
		ranges: readonly Range[];
		/** The one drawn. */
		shown: Id;
		pic: PicState;
		onChoose: (id: Id) => void;
	} = $props();

	let asked = $state.raw<Range | undefined>();
	const two = $derived(ranges.some((r) => r.change));

	function press(r: Range) {
		asked = r.off === undefined ? undefined : r;
		if (r.off !== undefined) return;
		onChoose(r.id);
		pic.clear();
	}
</script>

<div class="gk-pick" style:--n={ranges.length}>
	<div class="mp-seg gk-seg" class:two role="group" aria-label="How far back">
		{#each ranges as r (r.id)}
			<button
				type="button"
				class="mp-seg-i"
				class:on={shown === r.id}
				class:off={r.off !== undefined}
				aria-pressed={shown === r.id}
				aria-disabled={r.off === undefined ? undefined : true}
				aria-label={r.off === undefined ? undefined : `${r.label}: ${r.off}`}
				data-testid={TestIDs.curveRange}
				data-range={r.id}
				onclick={() => {
					press(r);
				}}
			>
				<span>{r.label}</span>
				{#if r.change}<b><Money fig={{ ...r.change, pre: r.word === 'less' ? '−' : '+' }} /></b>{/if}
			</button>
		{/each}
	</div>
	<p class="gk-why" role="status">
		{#if asked}{asked.label}: {asked.off}.{/if}
	</p>
</div>
