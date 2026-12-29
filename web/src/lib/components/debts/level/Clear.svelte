<script module lang="ts">
	import type { Part } from '../loan/picture.ts';

	export const beside: readonly Part[] = ['stats', 'events'];
</script>

<script lang="ts">
	// A loan with nothing left on it (MA-496, option 1d): the ground is flat, the island is free, and what it was for is
	// yours. Where its past is on record the way down is still there behind the walker, to be walked back over.
	import { untrack } from 'svelte';
	import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
	import type { PictureProps } from '../loan/picture.ts';
	// the frame's own styles first, whichever file lands first
	import '#lib/styles/debts-loan.css';
	import '#lib/styles/debts-level.css';
	import Hill from './Hill.svelte';
	import Say from './Say.svelte';
	import Steps from './Steps.svelte';
	import Top from './Top.svelte';
	import { monthWords, walkOf } from './walk.ts';
	import { lineAt, lineSpoken } from './words.ts';

	let {
		sheet,
		drawn,
		look,
		reading,
		hidden,
		wide,
		width,
		height,
		side,
		foot,
		frame,
		onsheet,
		onstands
	}: PictureProps<LoanDraw> = $props();

	const walk = $derived(walkOf(drawn, hidden));
	const first = $derived(walk.t[0] ?? walk.now);
	/** The way down is known, so it can be walked. */
	const known = $derived(walk.v.some((y) => y > 0));
	const step = $derived(walk.months.length > 0 ? 'month' : 'year');
	let at = $state(untrack(() => Math.max(first, Math.min(walk.now, walk.now + reading.at))));
	$effect(() => {
		const to = known ? Math.max(first, Math.min(walk.now, walk.now + reading.at)) : walk.now;
		untrack(() => {
			if (Math.abs(at - to) >= 1) at = to;
		});
	});
	/** Where the walker is on the way there: everything that is read goes with them. */
	let here = $state(untrack(() => at));
	const month = $derived(here);
	const line = $derived(lineAt(drawn, walk, month));

	function settle(to: number) {
		at = to;
		reading.at = to - walk.now;
		frame.say(lineSpoken(lineAt(drawn, walk, to), hidden));
	}
	function go(to: number) {
		onsheet('low');
		settle(to);
	}
	$effect(() => {
		onstands([]);
	});
</script>

{#snippet head()}<Top {sheet} {frame} {wide} tight={width < 360} />{/snippet}
{#snippet acts()}
	<Steps {at} t={walk.t} {step} there="To {monthWords(walk.now)}" back="Back to {monthWords(first)}" {go} />
{/snippet}
{#snippet words()}<Say {line} {...known && { acts }} />{/snippet}

<Hill
	{drawn}
	{look}
	{walk}
	{hidden}
	{wide}
	{width}
	{height}
	{side}
	{foot}
	bind:at
	bind:here
	walker={known}
	label="Walk back over the loan, {step} by {step}"
	valuetext={(m: number) => lineSpoken(lineAt(drawn, walk, Math.round(m)), hidden)}
	onsettle={settle}
/>
{@render frame.stand({ label: sheet.title, head, body: words })}
