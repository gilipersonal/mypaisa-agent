<script lang="ts">
	// A value or a balance over time in the house style (MA-217, MA-214; boards One asset, A deposit, A loan, Debts): the
	// line and its area, a dashed line beside it, the scale's gridlines with their labels, the axis's dates and the dots
	// that name a moment. With amounts hidden the scale and the labels are masks, their currency then the dots (MA-95). A
	// screen reader hears the chart's summary; the figures it shows are in the sheet in words.
	import type { LineChart, RunoffChart } from '#lib/wealth/records.ts';
	import { maskWritten } from '#lib/privacy/mask.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Money from './Money.svelte';
	import Words from './Words.svelte';
	import { areaPath, labelSide, linePath } from './chart.ts';

	let {
		chart,
		onHero = false,
		large = false
	}: { chart: LineChart | RunoffChart; onHero?: boolean; large?: boolean } = $props();
	const privacy = usePrivacy();
	const steps = $derived(chart.kind === 'line' && chart.steps === true);
</script>

<figure class="chart4 m-0" class:onhero={onHero} class:ch-l={large} aria-label={chart.aria}>
	<div class="mp-chartbox">
		<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
			{#each chart.ys as y (y.label)}
				<line class="gl" x1="0" x2="100" y1={(1 - y.at) * 100} y2={(1 - y.at) * 100} />
			{/each}
			<path class="carea" d={areaPath(chart.value, steps)} />
			{#if chart.dashed}<path class="cdash" d={linePath(chart.dashed)} />{/if}
			<path class="cline" d={linePath(chart.value, steps)} />
		</svg>
		{#each chart.ys as y (y.label)}
			<span class="gy4" class:gr={chart.scaleRight} style:top="{(1 - y.at) * 100}%" aria-hidden="true">
				{privacy.on && y.amount ? maskWritten(y.label) : y.label}
			</span>
		{/each}
		{#each chart.dots as d, i (i)}
			<span class="cd4" style:left="{d.x * 100}%" style:top="{(1 - d.y) * 100}%" aria-hidden="true"></span>
			{#if d.amount}
				<span
					class="cl4 {labelSide(d.x)}"
					class:lo={d.below}
					style:left="{d.x * 100}%"
					style:top="{(1 - d.y) * 100}%"
					aria-hidden="true"
				>
					{d.pre ?? ''}<Money fig={d.amount} />
				</span>
			{/if}
		{/each}
	</div>
	<div class="mp-chartaxis" aria-hidden="true">
		{#each chart.xs as x, i (i)}
			<span class:ax-start={i === 0} class:ax-end={i === chart.xs.length - 1 && i > 0} style:left="{x.at * 100}%">
				{x.label}
			</span>
		{/each}
	</div>
	<figcaption class="lgd4">
		{#each chart.legend as l (l.text)}
			<span class="lgk"><i class="k-{l.key}" aria-hidden="true"></i><Words text={l.text} /></span>
		{/each}
	</figcaption>
</figure>
