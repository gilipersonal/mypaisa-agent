<script lang="ts">
	// The range in small and still, for a card or a row (MA-496, 1d), to a given scale, so that several can be compared: `most`
	// is the length that would fill its height. It stands on whatever it is laid on: no sky and no ground of its own.
	import '#lib/styles/debts-ridge.css';
	import type { SmallRidgeProps } from '../parts.ts';
	import Folds from './Folds.svelte';
	import { dye, printOf } from './paper.ts';
	import Prints from './Prints.svelte';
	import { smallOf } from './small.ts';

	let { t, sheets, width, height, most, hidden, sun = true }: SmallRidgeProps = $props();

	const uid = $props.id();
	const s = $derived(smallOf({ t, sheets, width, height, most, hidden, sun }));
	const prints = $derived(s.sheets.some((q, j) => j > 0 && !q.folds && printOf(q.nth) > 0));
</script>

<span class="rz-top">
	<span class="rz-eve t-dark">
		<span class="rz-day t-light">
			<svg class="rz-small" {width} {height} viewBox="0 0 {width} {height}" aria-hidden="true">
				{#if prints}<Prints id="{uid}-print" />{/if}
				{#if s.sun}
					<circle cx={s.sun.x} cy={height} r={s.sun.r * 1.45} class="rz-sun-rim" />
					<circle cx={s.sun.x} cy={height} r={s.sun.r} class="rz-sun" />
				{/if}
				<path d={s.shore} class="rz-shore" />
				{#each s.sheets as q, j (q.id)}
					<g class={q.folds ? 'land' : undefined} style={dye(q.tone, q.nth)}>
						<path d={q.edge.body} class="rz-paper" />
						{#if j && !q.folds && printOf(q.nth)}<path d={q.edge.body} fill="url(#{uid}-print-{printOf(q.nth)})" />{/if}
						{#if q.folds}
							<clipPath id="{uid}-in{j}"><path d={q.edge.body} /></clipPath>
							<g clip-path="url(#{uid}-in{j})"><Folds folds={q.folds} /></g>
						{/if}
						<path d={q.edge.up} class="rz-edge" />
					</g>
				{/each}
			</svg>
		</span>
	</span>
</span>
