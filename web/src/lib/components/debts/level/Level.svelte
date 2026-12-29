<script module lang="ts">
	import type { Part } from '../loan/picture.ts';

	/** Its figures and what comes next stand in the card, under the picture's own words. */
	export const beside: readonly Part[] = ['stats', 'events'];
</script>

<script lang="ts">
	// A loan that is as high at its end as it is today (MA-496, option 1d): interest only, or with no payment on record. The
	// walk goes along its level top to the month it is cleared, all at once, and there its island is let go. It begins today;
	// where the payments made are on record it goes back over them too. What the wait costs is drawn inside the hill, on the
	// loan's own scale. Every figure is the api's, month by month.
	import { untrack } from 'svelte';
	import Layers from '@lucide/svelte/icons/layers';
	import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
	import type { PictureProps } from '../loan/picture.ts';
	// the frame's own styles first, whichever file lands first
	import '#lib/styles/debts-loan.css';
	import '#lib/styles/debts-level.css';
	import Far from './Far.svelte';
	import Hill from './Hill.svelte';
	import Say from './Say.svelte';
	import Steps from './Steps.svelte';
	import Top from './Top.svelte';
	import { statOf } from '../facts.ts';
	import { gatheredOf, monthWords, rowAt, walkOf } from './walk.ts';
	import { costOf, lineAt, lineSpoken } from './words.ts';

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
	const end = $derived(walk.end ?? walk.now);
	const ends = $derived(drawn.end.label ?? monthWords(end));

	const pays = $derived(statOf(sheet, 'payment')?.fig);
	const lineOf = (m: number) => lineAt(drawn, walk, m, pays);

	const monthOf = (from: number): number => Math.min(end, Math.max(walk.first, walk.now + from));
	let at = $state(untrack(() => monthOf(reading.at)));
	// another document: the walk is kept, as far as it still goes
	$effect(() => {
		const to = monthOf(reading.at);
		untrack(() => {
			if (Math.abs(at - to) >= 1) at = to;
		});
	});
	/** Where the walker is on the way there: everything that is read goes with them. */
	let here = $state(untrack(() => at));
	const month = $derived(Math.min(end, here));
	const line = $derived(lineOf(month));

	/* ---------- the interest, inside the hill ---------- */

	const total = $derived(walk.months.at(-1)?.interest);
	const costs = $derived(
		!hidden && total !== undefined && Number(total.amount) > 0 && gatheredOf(drawn.draw, walk) !== undefined
	);
	let open = $state(false);
	const opened = $derived(open && costs && month === walk.now);
	const cost = $derived(costOf(walk));
	function inside() {
		const to = !opened;
		if (to) {
			settle(walk.now, false);
			onsheet('low');
			frame.say(lineSpoken(cost, hidden));
		}
		open = to;
	}

	/* ---------- where the walker stands, everywhere at once ---------- */

	function settle(to: number, aloud = true) {
		at = to;
		reading.at = to - walk.now;
		if (to !== walk.now) open = false;
		if (aloud) frame.say(lineSpoken(lineOf(to), hidden));
	}
	function go(to: number) {
		open = false;
		onsheet('low');
		settle(to);
	}
	$effect(() => {
		const paying = walk.months.length > 0 && drawn.draw.toCome > 0;
		onstands(month >= end ? ['ends', 'payoff'] : month > walk.now && paying ? ['payment', 'interest'] : []);
	});

	const then = $derived.by(() => {
		if (month === walk.now) return undefined;
		const after = rowAt(walk, month);
		if (month < walk.now && !after && drawn.draw.topIs === 'borrowed') return { fig: drawn.draw.top, note: 'borrowed' };
		const fig = month >= end ? { amount: '0', currency: sheet.value.currency } : (after?.left ?? sheet.value);
		return { fig, note: `left in ${after?.label ?? monthWords(month)}` };
	});
</script>

{#snippet head()}<Top {sheet} {frame} {wide} tight={width < 360} {then} />{/snippet}

{#snippet acts()}
	<Steps
		{at}
		t={walk.t}
		home={walk.now}
		there="Walk to {ends}"
		back="Back to today"
		short={wide ? undefined : { there: `To ${ends}`, back: 'Today' }}
		{go}
		{...costs && { more }}
	/>
{/snippet}
{#snippet more()}
	<button type="button" class="dl-btn lvl-more" aria-expanded={opened} aria-label="See the interest" onclick={inside}>
		<Layers class="lc" aria-hidden="true" />Interest
	</button>
{/snippet}
{#snippet words()}<Say line={opened ? cost : line} {acts} />{/snippet}
{#snippet pill()}<Far {at} from={walk.now} to={end} there="Walk to {ends}" back="Back to today" {go} />{/snippet}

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
	interest={opened}
	label="Walk through the loan, month by month"
	valuetext={(m: number) => lineSpoken(lineOf(Math.round(m)), hidden)}
	onsettle={settle}
	onhold={(held: boolean) => {
		if (held) open = false;
	}}
	onpress={() => {
		go(month >= end ? walk.now : end);
	}}
	strip={words}
	{pill}
/>
{@render frame.stand({ label: sheet.title, head, ...(!wide && { body: words }) })}
