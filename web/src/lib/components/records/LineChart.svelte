<script lang="ts">
	// A value or a balance over time in the house style (MA-217, MA-214; boards One asset, A deposit, A loan, Debts): the
	// line and its area, a dashed line beside it, the scale's gridlines with their labels, the axis's dates and the dots
	// that name a moment. With amounts hidden the scale and the labels are masks, their currency then the dots (MA-95). A
	// screen reader hears the chart's summary; the figures it shows are in the sheet in words. Which labels print is
	// worked out at the box's measured size, so no date, value or gridline label prints over another (MA-445).
	// MA-446 (option A): a run-off that carries its months reads any month under a finger, the pointer or ← → (Shift or
	// Page Up and Down a year, Home and End its ends): what is left, by kind of loan, in rupees at today's rate and the
	// month's note. The reading floats beside the cursor, or is the chart's headline above it when the chart is narrow.
	// It is spoken as it moves, never with an amount while amounts are hidden; under Reduce Motion the cursor lands at once.
	import type { LineChart, RunoffChart } from '#lib/wealth/records.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { stepIndex } from '#lib/components/home/charts/line.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Money from './Money.svelte';
	import Words from './Words.svelte';
	import {
		areaPath,
		chartLabels,
		labelSide,
		lineY,
		linePath,
		monthAt,
		monthUnder,
		readingSide,
		scaleText
	} from './chart.ts';
	import { monthsOf, runoffSaid } from './parts.ts';

	let {
		chart,
		onHero = false,
		large = false,
		width = 320,
		reading = $bindable()
	}: {
		chart: LineChart | RunoffChart;
		onHero?: boolean;
		large?: boolean;
		/** The width to lay the labels out at until the browser measures the box: a phone's, the narrowest. */
		width?: number;
		/** The run-off's month held by a finger or the keys, by its index. */
		reading?: number | undefined;
	} = $props();
	const privacy = usePrivacy();
	const steps = $derived(chart.kind === 'line' && chart.steps === true);
	let boxW = $state(0);
	let boxH = $state(0);
	const shown = $derived(chartLabels(chart, boxW || width, boxH || (large ? 220 : 160), privacy.on));
	const dotLabels = $derived(new Set(shown.dots));

	const months = $derived(monthsOf(chart));
	const scrub = $derived(months.length > 1);
	let hover = $state<number | undefined>();
	const index = $derived(scrub ? (hover ?? reading) : undefined);
	const month = $derived(index === undefined ? undefined : months[index]);
	const across = $derived(index === undefined ? 0 : monthAt(index, months.length));
	const up = $derived(lineY(chart.value, across));
	const said = $derived(month ? runoffSaid(month, privacy.on) : '');
	/** What the slider says: the month read, or today's until one is. */
	const valueText = $derived.by(() => {
		const m = month ?? months[0];
		return m ? runoffSaid(m, privacy.on) : undefined;
	});

	function fraction(event: PointerEvent): number {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		return box.width === 0 ? 0 : (event.clientX - box.left) / box.width;
	}

	function onpointermove(event: PointerEvent) {
		if (event.pointerType === 'mouse') hover = monthUnder(fraction(event), months.length);
		else if (reading !== undefined) reading = monthUnder(fraction(event), months.length);
	}

	// A finger reads: a sideways drag begun on the line (an up or down drag still scrolls the page: touch-action pan-y).
	function onpointerdown(event: PointerEvent) {
		if (event.pointerType === 'mouse') return;
		reading = monthUnder(fraction(event), months.length);
		const box = event.currentTarget as HTMLElement;
		if (box.hasPointerCapture(event.pointerId)) return;
		try {
			box.setPointerCapture(event.pointerId);
		} catch {
			// a pointer that has already gone: the reading stays where it was put
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			reading = undefined;
			return;
		}
		const next = stepIndex(reading ?? hover ?? 0, event.key, event.shiftKey, months.length);
		if (next === undefined) return;
		event.preventDefault();
		reading = next;
	}
</script>

{#snippet plot()}
	<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
		{#each chart.ys as y, i (i)}
			<line class="gl" x1="0" x2="100" y1={(1 - y.at) * 100} y2={(1 - y.at) * 100} />
		{/each}
		<path class="carea" d={areaPath(chart.value, steps)} />
		{#if chart.dashed}<path class="cdash" d={linePath(chart.dashed)} />{/if}
		<path class="cline" d={linePath(chart.value, steps)} />
	</svg>
	{#each shown.ys as i (i)}
		{@const y = chart.ys[i]}
		{#if y}
			<span class="gy4" class:gr={chart.scaleRight} style:top="{(1 - y.at) * 100}%" aria-hidden="true">
				{scaleText(y, privacy.on)}
			</span>
		{/if}
	{/each}
	{#each chart.dots as d, i (i)}
		<span class="cd4" style:left="{d.x * 100}%" style:top="{(1 - d.y) * 100}%" aria-hidden="true"></span>
		{#if d.amount && dotLabels.has(i) && month === undefined}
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
	{#if month}
		<span class="rc-cur" style:left="{across * 100}%" aria-hidden="true"></span>
		<span class="rc-dot" style:left="{across * 100}%" style:top="{(1 - up) * 100}%" aria-hidden="true"></span>
		<div
			class="rc-rdo rc-{readingSide(across)}"
			style:left="{across * 100}%"
			aria-hidden="true"
			data-testid={TestIDs.runoffReading}
		>
			<span class="mp-foot rc-rk">{month.label}</span>
			<span class="mp-hl nowrap"><Money fig={month.left} /></span>
			{#if month.kinds.length > 0}
				<span class="mp-foot rc-rk">
					{#each month.kinds as k, n (n)}{n > 0 ? ' · ' : ''}<Words text={k.label} />{k.fig || k.text
							? ' '
							: ''}{#if k.fig}<Money fig={k.fig} />{:else if k.text}<Words text={k.text} />{/if}{/each}
				</span>
			{/if}
			{#if month.alt}<span class="mp-foot rc-rk"><Money fig={month.alt} /></span>{/if}
			{#if month.note}<span class="mp-foot rc-rk"><Words text={month.note} /></span>{/if}
		</div>
	{/if}
{/snippet}

<figure class="chart4 m-0" class:onhero={onHero} class:ch-l={large} class:rc={scrub} aria-label={chart.aria}>
	{#if scrub}
		<div
			class="mp-chartbox rc-box"
			role="slider"
			tabindex="0"
			aria-label="Read a month"
			aria-valuemin={0}
			aria-valuemax={months.length - 1}
			aria-valuenow={index ?? 0}
			aria-valuetext={valueText}
			data-testid={TestIDs.runoffScrub}
			bind:clientWidth={boxW}
			bind:clientHeight={boxH}
			{onpointermove}
			{onpointerdown}
			onpointerup={() => (reading = undefined)}
			onpointercancel={() => (reading = undefined)}
			onpointerleave={() => (hover = undefined)}
			{onkeydown}
			onblur={() => (reading = undefined)}
		>
			{@render plot()}
		</div>
		<p class="sr-only" aria-live="polite">{said}</p>
	{:else}
		<div class="mp-chartbox" bind:clientWidth={boxW} bind:clientHeight={boxH}>{@render plot()}</div>
	{/if}
	<div class="mp-chartaxis" aria-hidden="true">
		{#each shown.xs as a (a.i)}
			{@const x = chart.xs[a.i]}
			{#if x}
				<span class:ax-start={a.anchor === 'start'} class:ax-end={a.anchor === 'end'} style:left="{x.at * 100}%">
					{x.label}
				</span>
			{/if}
		{/each}
	</div>
	<figcaption class="lgd4">
		{#each chart.legend as l (l.text)}
			<span class="lgk"><i class="k-{l.key}" aria-hidden="true"></i><Words text={l.text} /></span>
		{/each}
	</figcaption>
</figure>

<style>
	/* MA-446: the run-off's reading (board Web v4 · Assets and debts charts, A, the line read); every colour a token. */
	.rc {
		container: runoff / inline-size;
	}
	.rc-box {
		touch-action: pan-y;
		cursor: crosshair;
		outline-offset: 4px;
	}
	.rc-cur {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0;
		border-left: 2px solid var(--mp-ink);
		pointer-events: none;
	}
	.onhero .rc-cur {
		border-color: var(--mp-hero-ink);
	}
	.rc-dot {
		position: absolute;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: var(--mp-surface);
		box-shadow: 0 0 0 2.5px var(--mp-chart-line);
		pointer-events: none;
	}
	.onhero .rc-dot {
		background: var(--mp-hero);
		box-shadow: 0 0 0 2.5px var(--mp-hero-ink);
	}
	.rc-rdo {
		position: absolute;
		top: 4px;
		z-index: 3;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 8px 12px;
		border-radius: 12px;
		background: var(--mp-surface);
		color: var(--mp-ink);
		box-shadow:
			0 0 0 1px var(--mp-line),
			0 10px 28px color-mix(in srgb, var(--mp-ink) 18%, transparent);
		box-sizing: border-box;
		width: max-content;
		max-width: min(260px, calc(45cqw - 16px));
		pointer-events: none;
		overflow-wrap: anywhere;
	}
	.onhero .rc-rdo {
		background: var(--mp-hero-2);
		color: var(--mp-hero-ink);
		box-shadow: 0 8px 24px color-mix(in srgb, var(--mp-hero) 60%, transparent);
	}
	.rc-r {
		transform: translateX(12px);
	}
	.rc-l {
		transform: translateX(calc(-100% - 12px));
	}
	.rc-rk {
		color: var(--mp-ink-2);
	}
	.onhero .rc-rk {
		color: var(--mp-hero-ink-2);
	}
	/* narrow: the reading is the chart's headline, above the box; the cursor stays on the line */
	@container runoff (max-width: 439px) {
		.rc-box {
			margin-top: 102px;
		}
		.rc-rdo {
			left: 0 !important;
			right: 0;
			top: -102px;
			min-height: 92px;
			padding: 6px 10px;
			width: auto;
			max-width: none;
			transform: none;
			box-shadow: none;
		}
		.onhero .rc-rdo {
			box-shadow: none;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.rc-cur,
		.rc-rdo,
		.rc-dot {
			transition:
				left 90ms linear,
				top 90ms linear;
		}
	}
</style>
