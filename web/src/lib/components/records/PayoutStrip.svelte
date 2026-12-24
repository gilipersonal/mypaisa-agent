<script lang="ts">
	// An MIS's payouts as a strip (MA-450; board Web v4 · An MIS deposit): one step a payout, the paid ones in the chart's
	// line colour and those to come on the track, the years under them, and a Paid / To come key. The counts are words
	// above it, so colour is never the only signal; a screen reader hears `aria` for the strip. No amount is drawn here.
	import type { StripYear } from '#lib/wealth/records.ts';

	let { steps, done, years, aria }: { steps: number; done: number; years: readonly StripYear[]; aria: string } =
		$props();

	const cells = $derived(Array.from({ length: steps }, (_, k) => k < done));
	/** Each year's first column on the strip's grid, from the spans before it. */
	const starts = $derived(years.map((_, k) => 1 + years.slice(0, k).reduce((n, y) => n + y.span, 0)));
	/** The last year when its few steps leave no room after its tick: its label stands before the tick, or it would run
	 * over the line between a page's two sides (MA-473). */
	const tight = $derived((years.at(-1)?.span ?? steps) * 10 < steps ? years.length - 1 : -1);
</script>

<div class="mi-strip" role="img" aria-label={aria} style:--mi-n={steps}>
	{#each cells as paid, k (k)}<i class:p={paid}></i>{/each}
</div>
<div class="mi-yrs" aria-hidden="true" style:--mi-n={steps}>
	{#each years as y, k (y.label)}
		<span class:end={k === tight} style:grid-column="{starts[k]} / span {y.span}">{y.label}</span>
	{/each}
</div>
<div class="lgd4 mp-ink2">
	<span class="lgk"><span class="mi-k p"></span>Paid</span>
	<span class="lgk"><span class="mi-k"></span>To come</span>
</div>
