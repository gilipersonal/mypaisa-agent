<script lang="ts">
	// An investment account's balance against the money put in (MA-459, the pick 1a; board Web v4 · Investment account), or
	// every account's together. The line joins recorded balances only, a dot at each; the money in steps at each dated
	// payment; the gap between is the gain or the loss; the payments are marked on the time axis, one taken out hollow.
	// The range switch slices it: a range with one balance is struck, and says why when it is pressed, hovered or read.
	// The reading above the plot is the newest balance until a pointer, a finger or the arrow keys pick another, and it
	// lands only on recorded balances (Home and End the ends, Esc back to the newest). A finger's reading stays when it
	// lifts, until the page is tapped elsewhere. With amounts hidden every amount is a mask, on the scale, in the reading
	// and in what is spoken; percentages, days and the shape stay. Under Reduce Motion the cursor lands at once.
	import type { CurveRange, CurveRangeId, CurveSection } from '#lib/wealth/curve.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { hideAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { scaleText } from './chart.ts';
	import {
		bitsSaid,
		dateLabels,
		dayText,
		gutterOf,
		nearestPoint,
		offText,
		pointSaid,
		rangeOf,
		readsAcross,
		shapeOf,
		smallDots,
		stepPoint
	} from './curve.ts';
	import Money from './Money.svelte';
	import Words from './Words.svelte';

	let {
		section,
		level = 3,
		width = 320,
		range = $bindable(),
		reading = $bindable(),
		asked = $bindable()
	}: {
		section: CurveSection;
		/** The title's heading level: 3 on a record's sheet, 2 straight under a page's title. */
		level?: 2 | 3;
		/** The width to lay the labels out at until the browser measures the box: a phone's, the narrowest. */
		width?: number;
		/** The range shown, by its id; the api's `start` until one is pressed. */
		range?: CurveRangeId | undefined;
		/** The balance held by a finger or the keys, by its index in the range. */
		reading?: number | undefined;
		/** The struck range last pressed, which says why under the switch. */
		asked?: CurveRangeId | undefined;
	} = $props();

	const privacy = usePrivacy();
	let rootW = $state(0);
	let hover = $state<number | undefined>();

	const wide = $derived(rootW || width);
	const gutter = $derived(gutterOf(section, privacy.on));
	const plotW = $derived(Math.max(0, wide - gutter));
	const shown = $derived(rangeOf(section, range));
	const shape = $derived(shown && shapeOf(section, shown));
	const points = $derived(shape?.points ?? []);
	const dates = $derived(shown ? dateLabels(shown.xs, plotW) : []);
	const stacked = $derived(!readsAcross(section, wide, privacy.on));
	const index = $derived(Math.min(hover ?? reading ?? points.length - 1, points.length - 1));
	const at = $derived(points[index]);
	const held = $derived(hover !== undefined || reading !== undefined);
	const why = $derived(section.ranges.find((r) => r.id === asked && r.off !== undefined));
	const pc = (n: number) => `${(n * 100).toFixed(2)}%`;

	function choose(r: CurveRange) {
		if (r.off !== undefined) {
			asked = r.id;
			return;
		}
		asked = undefined;
		range = r.id;
		reading = undefined;
		hover = undefined;
	}

	function under(event: PointerEvent): number {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		return nearestPoint(points, box.width === 0 ? 1 : (event.clientX - box.left) / box.width);
	}

	function onpointermove(event: PointerEvent) {
		if (event.pointerType === 'mouse') hover = under(event);
		else if (event.buttons > 0) reading = under(event);
	}

	// A finger reads: a sideways drag begun on the plot (an up or down drag still scrolls the page: touch-action pan-y).
	function onpointerdown(event: PointerEvent) {
		if (event.pointerType === 'mouse') return;
		reading = under(event);
		const box = event.currentTarget as HTMLElement;
		// A drag alone does not focus it; focused, a tap elsewhere takes the reading back to the newest.
		box.focus({ preventScroll: true });
		if (box.hasPointerCapture(event.pointerId)) return;
		try {
			box.setPointerCapture(event.pointerId);
		} catch {
			// a pointer that has already gone: the reading stays where it was put
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && held) {
			event.stopPropagation();
			reading = undefined;
			hover = undefined;
			return;
		}
		const next = stepPoint(index, event.key, points.length);
		if (next === undefined) return;
		event.preventDefault();
		hover = undefined;
		reading = next;
	}
</script>

<figure
	class="bc"
	aria-label={hideAmounts(section.aria, privacy.on)}
	style:--bc-gutter="{gutter}px"
	bind:clientWidth={rootW}
>
	<div class="bc-hd">
		<svelte:element this={level === 2 ? 'h2' : 'h3'} class="mp-hl m-0">{section.title}</svelte:element>
		<div class="mp-seg bc-seg" role="group" aria-label="How far back">
			{#each section.ranges as r (r.id)}
				<button
					type="button"
					class="mp-seg-i"
					class:on={r.id === shown?.id}
					class:bc-off={r.off !== undefined}
					aria-pressed={r.id === shown?.id}
					aria-disabled={r.off === undefined ? undefined : 'true'}
					aria-label={r.off === undefined ? undefined : offText(r)}
					title={r.off}
					data-testid={TestIDs.curveRange}
					data-range={r.id}
					onclick={() => {
						choose(r);
					}}
				>
					{r.label}
				</button>
			{/each}
		</div>
	</div>
	<div class="bc-why" aria-live="polite">
		{#if why}<p class="mp-foot mp-ink2 m-0">{offText(why)}.</p>{/if}
	</div>

	{#if shown && shape && at}
		{@const p = at.point}
		<div class="bc-rdo" class:bc-stack={stacked} data-testid={TestIDs.curveReading}>
			<span class="mp-foot mp-ink2 bc-day">{dayText(p, shown)}</span>
			<span class="bc-rc">
				<span class="mp-foot mp-ink2"><i class="bc-k k-balance" aria-hidden="true"></i>Balance</span>
				<b><Money fig={p.balance} /></b>
			</span>
			{#if p.moneyIn}
				<span class="bc-rc">
					<span class="mp-foot mp-ink2"><i class="bc-k k-in" aria-hidden="true"></i>{section.putLabel}</span>
					<b><Money fig={p.moneyIn} /></b>
				</span>
			{/if}
			{#if p.gain}
				<span class="bc-rc">
					<span class="mp-foot mp-ink2">{p.gain.word}</span>
					<b>
						<span class:mp-up={p.gain.up === true} class:mp-dq={p.gain.up === false}><Money fig={p.gain.fig} /></span>
						{#if p.gain.pct}<span class="bc-pct" class:mp-up={p.gain.up === true} class:mp-dq={p.gain.up === false}>
								{p.gain.pct}
							</span>{/if}
					</b>
				</span>
			{/if}
		</div>

		<div class="bc-plot">
			<div
				class="mp-chartbox bc-box"
				role="slider"
				tabindex="0"
				aria-label="Read a recorded balance"
				aria-valuemin={1}
				aria-valuemax={points.length}
				aria-valuenow={index + 1}
				aria-valuetext={pointSaid(p, privacy.on)}
				data-testid={TestIDs.curveScrub}
				{onpointermove}
				{onpointerdown}
				onpointercancel={() => (reading = undefined)}
				onpointerleave={() => (hover = undefined)}
				{onkeydown}
				onblur={() => (reading = undefined)}
			>
				<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
					{#each shown.ys as y, i (i)}
						<line class="bc-gl" x1="0" x2="100" y1={(1 - y.at) * 100} y2={(1 - y.at) * 100} />
					{/each}
					<path class="bc-gain" d={shape.gain} />
					<path class="bc-loss" d={shape.loss} />
					<path class="bc-in" d={shape.steps} />
					<path class="bc-line" d={shape.line} />
				</svg>
				{#each shown.ys as y, i (i)}
					<span class="bc-gy" style:top={pc(1 - y.at)} aria-hidden="true">{scaleText(y, privacy.on)}</span>
				{/each}
				{#each points as d (d.point.day)}
					<i
						class="bc-dot"
						class:bc-small={smallDots(points.length, plotW)}
						style:left={pc(d.x)}
						style:top={pc(1 - d.y)}
						aria-hidden="true"
					></i>
				{/each}
				<i class="bc-cur" style:left={pc(at.x)} aria-hidden="true"></i>
				<i class="bc-at" style:left={pc(at.x)} style:top={pc(1 - at.y)} aria-hidden="true"></i>
			</div>
			{#if section.marks.length > 0}
				<div class="bc-pays" aria-hidden="true">
					{#each shape.marks as m, i (i)}<i class="way-{m.way}" style:left={pc(m.x)}></i>{/each}
				</div>
			{/if}
			<div class="mp-chartaxis bc-ax" aria-hidden="true">
				{#each dates as d (d.tick.label)}
					<span class:ax-start={d.anchor === 'start'} class:ax-end={d.anchor === 'end'} style:left={pc(d.tick.at)}>
						{d.tick.label}
					</span>
				{/each}
			</div>
		</div>
		<p class="sr-only" aria-live="polite">{held ? pointSaid(p, privacy.on) : ''}</p>

		{#if shown.said}
			<p class="mp-sub bc-sum m-0">
				<span class="sr-only">{bitsSaid(shown.said, privacy.on)}</span>
				<span aria-hidden="true">
					{#each shown.said as b, i (i)}{#if b.fig?.pre}<b
								class:mp-up={b.fig.pre.startsWith('▲')}
								class:mp-dq={b.fig.pre.startsWith('▼')}
							>
								<Money fig={b.fig} />
							</b>{:else if b.fig}<span class="bc-nw"><Money fig={b.fig} /></span>{:else}{b.text ?? ''}{/if}{/each}
				</span>
			</p>
		{/if}
	{/if}

	<div class="bc-lgd">
		{#each section.legend as l (l.key)}
			<span><i class="bc-k k-{l.key}" aria-hidden="true"></i>{l.text}</span>
		{/each}
	</div>
	<figcaption class="mp-foot mp-ink2 bc-foot"><Words text={section.foot} /></figcaption>
</figure>

<style>
	/* the board's iv-* rules (Web v4 · Investment account, 1a); every colour a token, so both themes follow */
	.bc {
		container: curve / inline-size;
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
		margin: 0;
		font-variant-numeric: tabular-nums;
	}
	.bc-hd {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px 16px;
		flex-wrap: wrap;
	}
	.bc-seg {
		flex: 0 1 400px;
		min-width: 0;
	}
	.bc-seg .mp-seg-i {
		padding: 0 4px;
		white-space: nowrap;
	}
	/* the tokens fade an aria-disabled control and take the pointer off it; this one still says why */
	.bc-seg .bc-off {
		opacity: 1;
		pointer-events: auto;
		text-decoration: line-through;
		cursor: not-allowed;
	}
	/* always there, so what lands in it is announced; empty, it takes no room */
	.bc-why:empty {
		margin-top: -12px;
	}

	/* the reading */
	.bc-rdo {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		align-items: start;
		gap: 2px 16px;
		padding: 10px 14px 12px;
		border-radius: 14px;
		background: var(--mp-surface-2);
	}
	.bc-day {
		grid-column: 1 / -1;
		font-weight: 600;
	}
	.bc-rc {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}
	.bc-rc > * {
		white-space: nowrap;
	}
	.bc-rc b {
		font: 700 17px/22px var(--mp-font);
	}
	.bc-pct {
		font-weight: 600;
		font-size: 0.86em;
	}
	.bc-pct:not(:global(.mp-up, .mp-dq)) {
		color: var(--mp-ink);
	}

	/* the plot: the scale in its gutter, the box, the payments, the dates */
	.bc-plot {
		padding-left: var(--bc-gutter);
		min-width: 0;
	}
	.bc-box {
		height: 260px;
		border-radius: 4px;
		cursor: crosshair;
		touch-action: pan-y;
		outline-offset: 4px;
	}
	.bc-box:focus-visible {
		outline: 3px solid var(--mp-focus);
	}
	.bc-box > svg {
		height: 100%;
		clip-path: inset(-3px);
	}
	.bc-gl {
		stroke: var(--mp-chart-grid);
		stroke-width: 1;
	}
	.bc-line,
	.bc-in {
		fill: none;
		stroke: var(--mp-chart-line);
		stroke-width: 2.5;
		stroke-linejoin: round;
	}
	.bc-in {
		stroke: var(--mp-chart-2);
		stroke-width: 2;
		stroke-linejoin: miter;
	}
	.bc-gain {
		fill: color-mix(in srgb, var(--mp-up) 20%, transparent);
	}
	.bc-loss {
		fill: color-mix(in srgb, var(--mp-down) 26%, transparent);
	}
	.bc-gy {
		position: absolute;
		left: calc(-1 * var(--bc-gutter));
		width: calc(var(--bc-gutter) - 6px);
		text-align: right;
		transform: translateY(-50%);
		font: 500 12px/14px var(--mp-font);
		color: var(--mp-ink-2);
		white-space: nowrap;
	}
	.bc-dot,
	.bc-cur,
	.bc-at {
		position: absolute;
		pointer-events: none;
	}
	.bc-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: var(--mp-surface);
		box-shadow: 0 0 0 2px var(--mp-chart-line);
	}
	.bc-dot.bc-small {
		width: 4px;
		height: 4px;
		background: var(--mp-chart-line);
		box-shadow: 0 0 0 1px var(--mp-surface);
	}
	.bc-cur {
		top: 0;
		bottom: 0;
		width: 1.5px;
		margin-left: -0.75px;
		background: var(--mp-ink-2);
	}
	.bc-at {
		width: 13px;
		height: 13px;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: var(--mp-chart-line);
		box-shadow: 0 0 0 2.5px var(--mp-surface);
	}
	.bc-pays {
		position: relative;
		height: 14px;
		margin-top: 6px;
	}
	.bc-pays::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 1px;
		background: var(--mp-line);
	}
	.bc-pays > i {
		position: absolute;
		top: 50%;
		width: 5px;
		height: 5px;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: var(--way);
	}
	/* a withdrawal is a ring and a fee a diamond, so each reads without its colour */
	.bc-pays > .way-out {
		z-index: 1;
		width: 11px;
		height: 11px;
		background: var(--mp-surface);
		box-shadow: inset 0 0 0 2.5px var(--way);
	}
	.bc-pays > .way-fee {
		z-index: 1;
		width: 7px;
		height: 7px;
		border-radius: 1px;
		transform: translate(-50%, -50%) rotate(45deg);
	}
	.bc-ax {
		margin-top: 4px;
		color: var(--mp-ink-2);
	}
	.bc-ax > .ax-start {
		transform: none;
	}
	.bc-ax > .ax-end {
		transform: translateX(-100%);
	}
	.bc-sum,
	.bc-foot {
		max-width: 60em;
	}
	.bc-sum b {
		font-weight: 600;
	}
	.bc-sum b,
	.bc-nw {
		white-space: nowrap;
	}

	/* the legend, its swatches shared with the reading */
	.bc-lgd {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		font: 13px/18px var(--mp-font);
		color: var(--mp-ink-2);
	}
	.bc-lgd > span {
		white-space: nowrap;
	}
	.bc-k {
		display: inline-block;
		width: 14px;
		height: 3px;
		border-radius: 2px;
		margin-right: 6px;
		vertical-align: 3px;
	}
	.k-balance {
		background: var(--mp-chart-line);
	}
	.k-in {
		background: var(--mp-chart-2);
	}
	.k-gain,
	.k-loss {
		width: 11px;
		height: 11px;
		border-radius: 3px;
		vertical-align: -1px;
		background: color-mix(in srgb, var(--mp-up) 32%, var(--mp-surface));
	}
	.k-loss {
		background: color-mix(in srgb, var(--mp-down) 40%, var(--mp-surface));
	}
	.k-paid,
	.k-taken {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		vertical-align: 0;
		background: var(--mp-chart-2);
	}
	.k-taken {
		background: var(--mp-surface);
		box-shadow: inset 0 0 0 2px var(--mp-chart-4);
	}
	.k-fee {
		width: 7px;
		height: 7px;
		border-radius: 1px;
		vertical-align: 0;
		transform: rotate(45deg);
		background: var(--mp-chart-5);
	}

	/* a phone's width: the switch across, a shorter plot, the figures by their own widths */
	@container curve (max-width: 559px) {
		.bc-seg {
			flex: 1 1 100%;
		}
		.bc-box {
			height: 220px;
		}
		.bc-rdo {
			grid-template-columns: repeat(3, auto);
			justify-content: space-between;
			gap: 2px 10px;
			padding: 10px 12px;
		}
		.bc-rc b {
			font-size: 15px;
			line-height: 20px;
		}
		.bc-rc .bc-k {
			width: 10px;
			margin-right: 4px;
		}
		.bc-rdo.bc-stack {
			grid-template-columns: minmax(0, 1fr);
		}
		.bc-stack > .bc-rc {
			flex-direction: row;
			align-items: baseline;
			justify-content: space-between;
			gap: 10px;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.bc-cur,
		.bc-at {
			transition:
				left 90ms linear,
				top 90ms linear;
		}
	}
</style>
