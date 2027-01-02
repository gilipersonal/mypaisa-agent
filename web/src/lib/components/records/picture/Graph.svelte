<script lang="ts">
	// The graph of a pension (MA-471, 1a) or an investment account (MA-459, 1a), which the owner picked for those two: it
	// stands under How it grew on their own pages (MA-501), below the island. No other record has one.
	import type { GraphDraw, Picture } from '#lib/wealth/picture.ts';
	import type { RecordSheet } from '#lib/wealth/records.ts';
	import Account from './graph-account.svelte';
	import Pension from './graph-pension.svelte';

	let {
		draw,
		picture,
		sections,
		near,
		masked
	}: {
		draw: GraphDraw;
		picture: Picture;
		sections: RecordSheet['sections'];
		/** The part the page has gone near to, which lights here too. */
		near: string | null;
		masked: boolean;
	} = $props();

	/** What the page's labels call the parts that the columns here have another name for. */
	const NAMES: Partial<Record<string, string>> = { put: 'in', paid: 'in', base: 'then' };
	const part = $derived(near === null ? null : (NAMES[near] ?? near));
	const curve = $derived(sections.find((s) => s.kind === 'curve'));
	const grew = $derived(sections.find((s) => s.kind === 'grew'));
	const inside = $derived(sections.find((s) => s.kind === 'inside')?.rows ?? []);
</script>

<div class="gk-fit" data-draw={draw.kind}>
	{#if draw.of === 'account' && curve}
		<Account {draw} {picture} section={curve} {inside} near={part} {masked} />
	{:else if draw.of === 'pension' && grew}
		<Pension {draw} {picture} section={grew} near={part} {masked} />
	{/if}
</div>
