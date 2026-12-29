<script lang="ts">
	// The first line of a level, open or cleared loan's sheet (MA-496): the record's own figure, or what is left at the
	// month that is read.
	import Money from '#lib/components/records/Money.svelte';
	import RecChip from '#lib/components/records/RecChip.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import Head from '../bits/Head.svelte';
	import { noteOf } from '../loan/page.ts';
	import type { DrawnSheet, Frame } from '../loan/picture.ts';

	let {
		sheet,
		frame,
		wide,
		tight = false,
		then
	}: {
		sheet: DrawnSheet;
		frame: Frame;
		wide: boolean;
		/** A phone so narrow that the name and the figure hardly stand beside each other. */
		tight?: boolean;
		/** What is left at a month that is not today, and "left in Feb 2029"; undefined today. */
		then?: { fig: Fig; note: string } | undefined;
	} = $props();

	const privacy = usePrivacy();
	const over = $derived(sheet.drawn.draw.kind === 'loan' && sheet.drawn.draw.way === 'clear');
	const parts = $derived(sheet.over.split(' · '));
	/** What it is and whose; where there is little room, whose. */
	const whose = $derived(
		parts.length < 2 ? sheet.over : tight ? (parts.at(-1) ?? '') : `${parts[0] ?? ''} · ${parts.at(-1) ?? ''}`
	);
	/** At the foot of a phone the kind stands under the name, so the name is the lender's alone. */
	const short = $derived(sheet.title.split(' · ').slice(1).join(' · ') || sheet.title);
	const same = $derived(!then || then.fig.amount === sheet.value.amount);
	const alt = $derived.by(() => {
		if (!sheet.alt || same) return sheet.alt;
		// nothing is nothing in any currency; another amount has no second form here
		return Number(then?.fig.amount) === 0 ? { amount: '0', currency: sheet.alt.currency } : undefined;
	});
</script>

{#snippet figure()}{#if then}<Money fig={then.fig} />{:else}{@render frame.value()}{/if}{/snippet}

<!-- when it ends is among the figures, and in what is said of a loan with no end; one that is paid off is on no plan -->
{#snippet chips()}
	{#each sheet.chips as chip (chip.text)}
		{#if chip.tone !== 'neutral' && !(over && chip.text.endsWith(' plan'))}<RecChip {chip} />{/if}
	{/each}
{/snippet}

<div class="lvl-top">
	<Head
		over={sheet.over}
		name={wide ? sheet.title : short}
		{figure}
		{alt}
		note={then?.note ?? noteOf(sheet, privacy.on)}
		sub={[{ text: whose }]}
		{wide}
		{chips}
		act={frame.update}
	/>
</div>
