<script lang="ts">
	// The days between now and the end, a leaf each, and the finger that runs along them (MA-489). Past eight a leaf says
	// its short year alone, and on a phone none does: the line under them names the last. A year's premiums have only it.
	import { bitsSaid } from '../curve.ts';
	import type { RecordSheet } from '#lib/wealth/records.ts';
	import type { PicState } from './pic.svelte.ts';
	import { sayOf } from './steps-common.ts';
	import StepsScrub from './steps-scrub.svelte';
	import type { TermLeaf } from './term-days.ts';

	let {
		leaves,
		lit,
		sheet,
		pic,
		hidden,
		top,
		reach,
		lift
	}: {
		leaves: readonly TermLeaf[];
		/** The leaf that is lit, -1 for none. */
		lit: number;
		sheet: RecordSheet;
		pic: PicState;
		hidden: boolean;
		/** Where they hang, and where the finger's place starts, px from the top. */
		top: number;
		reach: number;
		/** How far a lit leaf moves, px. */
		lift: number;
	} = $props();

	const many = $derived(leaves.length > 8);
	const said = (i: number) => {
		const leaf = leaves[i];
		const text = leaf && sayOf(sheet.picture, leaf.key);
		return text ? bitsSaid(text, hidden) : (leaf?.label ?? '');
	};
</script>

{#each leaves as leaf, i (leaf.key)}
	<div
		class={['term-lf', { end: leaf.what === 'end', on: i === lit, past: leaf.done || i < lit, many }]}
		aria-hidden="true"
		data-part={leaf.key}
		style:--i={i}
		style:--y="{i === lit ? lift : 0}px"
		style:top="{top}px"
	>
		{#if !many && leaf.days.length === 1}<span><span class="st-wide">{leaf.on.d}</span> {leaf.on.month}</span>{/if}
		<b class:crowd={leaves.length > 22}>
			{#if !many}<span class={{ cent: leaves.length > 5 }}>{String(leaf.on.y).slice(0, 2)}</span>{:else}’{/if}{String(
				leaf.on.y
			).slice(2)}
		</b>
	</div>
{/each}
{#if leaves.length > 0}
	<StepsScrub
		{pic}
		keys={leaves.map((l) => l.key)}
		label="The days to {leaves.at(-1)?.label ?? 'the end'}"
		rest="Today"
		{said}
		at={(across) => Math.min(leaves.length - 1, Math.floor(across * leaves.length))}
		style="inset:{reach}px 0 auto;height:{top - reach + 50}px"
	/>
{/if}
