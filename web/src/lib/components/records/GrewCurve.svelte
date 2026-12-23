<script lang="ts">
	// How a pension grew (MA-471, option 1a; board Web v5 · A pension 1a): the line is what it was worth; under it, what
	// was there at the start in grey, what was paid in since in blue, and what investing added in green or lost in red
	// stripes. A pointer, a finger or the arrow keys read any value on record: its day over the graph, and its three
	// parts under it. Where what was paid in is known only as a total the line stands alone and the parts stay the
	// newest value's. A finger's reading stays when it lifts, until the page is tapped elsewhere; Esc goes back to the
	// range. A range with no values to draw is struck and says why when it is pressed, hovered or read. With amounts
	// hidden every amount is a mask, in what is drawn and what is spoken; the shape and the days stay. The line draws in
	// once and moves from range to range; under Reduce Motion it stands at once.
	import { onDestroy } from 'svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { hideAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { GrewRange, GrewRangeId, GrewSection } from '#lib/wealth/pension.ts';
	import Bits from './Bits.svelte';
	import { scaleText } from './chart.ts';
	import { nearestPoint } from './curve.ts';
	import GrewPartMark from './GrewPartMark.svelte';
	import {
		between,
		datesOf,
		downTo,
		FOOT,
		gutterOf,
		keyPoint,
		layersOf,
		MOVE_MS,
		namesOf,
		NARROW,
		offText,
		partsAt,
		pointSaid,
		rangeOf,
		readsTall,
		shapesOf,
		TOP,
		type Layers
	} from './grew.ts';
	import Money from './Money.svelte';

	let {
		section,
		id,
		width = 320,
		range = $bindable(),
		reading = $bindable(),
		asked = $bindable()
	}: {
		section: GrewSection;
		/** The title's id. */
		id: string;
		/** The width to lay it out at until the browser measures the box: a phone's, the narrowest. */
		width?: number;
		/** The range shown; the api's `start` until one is pressed. */
		range?: GrewRangeId | undefined;
		/** The value held by a finger or the keys, by its index in the range. */
		reading?: number | undefined;
		/** The struck range last pressed, which says why under the switch. */
		asked?: GrewRangeId | undefined;
	} = $props();

	const uid = $props.id();
	const privacy = usePrivacy();
	let rootW = $state(0);
	let hover = $state<number | undefined>();
	/** While it moves from one range to the next: the shape it left, and how far along it is. */
	let move = $state.raw<{ from: Layers; k: number } | undefined>();
	let frame = 0;

	const wide = $derived(rootW || width);
	const height = $derived(wide < NARROW ? 252 : 316);
	const plot = $derived({ width: Math.max(0, wide - gutterOf(section, privacy.on)), height });
	const shown = $derived(rangeOf(section, range));
	const target = $derived(shown && layersOf(shown));
	const drawn = $derived(target && move ? between(move.from, target, move.k) : target);
	const shapes = $derived(drawn && shapesOf(drawn, plot));
	const names = $derived(target ? namesOf(target, plot) : []);
	const points = $derived(shown?.points ?? []);
	const last = $derived(points.length - 1);
	const held = $derived(hover ?? reading);
	const index = $derived(Math.min(held ?? last, last));
	const at = $derived(points[index]);
	const read = $derived(held === undefined ? undefined : at);
	const parts = $derived(shown ? partsAt(shown, read) : []);
	const tall = $derived(shown !== undefined && readsTall(shown, wide, privacy.on));
	const why = $derived(section.ranges.find((r) => r.id === asked && r.off !== undefined));

	onDestroy(() => {
		if (frame) cancelAnimationFrame(frame);
	});

	/** Moves from the shape on the screen to the range just chosen. */
	function glide(from: Layers) {
		cancelAnimationFrame(frame);
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		move = { from, k: 0 };
		let start: number | undefined;
		const step = (t: number) => {
			start ??= t;
			const part = Math.min(1, (t - start) / MOVE_MS);
			move = part < 1 ? { from, k: 1 - (1 - part) ** 3 } : undefined;
			frame = part < 1 ? requestAnimationFrame(step) : 0;
		};
		frame = requestAnimationFrame(step);
	}

	function rest() {
		reading = undefined;
		hover = undefined;
	}

	function choose(r: GrewRange) {
		if (r.off !== undefined) {
			asked = r.id;
			return;
		}
		asked = undefined;
		rest();
		if (r.id === shown?.id) return;
		const from = drawn;
		range = r.id;
		if (from) glide(from);
	}

	function under(event: PointerEvent): number {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		return nearestPoint(points, plot.width === 0 ? 1 : (event.clientX - box.left) / plot.width);
	}

	function onpointermove(event: PointerEvent) {
		if (event.pointerType === 'mouse') hover = under(event);
		else if (event.buttons > 0) reading = under(event);
	}

	// A finger reads: a sideways drag begun on the graph (an up or down drag still scrolls the page: touch-action pan-y).
	function onpointerdown(event: PointerEvent) {
		if (event.pointerType === 'mouse') return;
		reading = under(event);
		const box = event.currentTarget as HTMLElement;
		// A drag alone does not focus it; focused, a tap elsewhere takes the reading back to the range.
		box.focus({ preventScroll: true });
		if (box.hasPointerCapture(event.pointerId)) return;
		try {
			box.setPointerCapture(event.pointerId);
		} catch {
			// a pointer that has already gone: the reading stays where it was put
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && held !== undefined) {
			event.stopPropagation();
			rest();
			return;
		}
		const next = keyPoint(index, event.key, points.length);
		if (next === undefined) return;
		event.preventDefault();
		hover = undefined;
		reading = next;
	}
</script>

<div class="grw" role="group" aria-labelledby={id} bind:clientWidth={rootW}>
	<div class="grw-hd">
		<h3 {id} class="mp-hl m-0">{section.title}</h3>
		<div class="mp-seg grw-seg" style:--grw-n={section.ranges.length} role="group" aria-label="How far back">
			{#each section.ranges as r (r.id)}
				<button
					type="button"
					class="mp-seg-i"
					class:on={r.id === shown?.id}
					class:grw-off={r.off !== undefined}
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
	<div class="grw-why" aria-live="polite">
		{#if why}<p class="mp-foot mp-ink2 m-0">{offText(why)}.</p>{/if}
	</div>

	{#if shown && shapes && at}
		<div class="grw-rd" class:tall data-testid={TestIDs.curveReading}>
			<span class="grw-day">{read ? read.label : shown.over}</span>
			<span class="grw-v">
				{#if read}
					<b><Money fig={read.fig} /></b>
					<small>{read.note}</small>
				{:else}
					{#if shown.change}<b><Money fig={shown.change} />{shown.word ? ` ${shown.word}` : ''}</b>{/if}
					<small><Bits bits={shown.said} /></small>
				{/if}
			</span>
		</div>

		<div
			class="grw-box"
			class:rest={read === undefined}
			class:move={move !== undefined}
			style:height="{height}px"
			role="slider"
			tabindex="0"
			aria-label="Read a value. {hideAmounts(section.aria, privacy.on)}"
			aria-valuemin={1}
			aria-valuemax={points.length}
			aria-valuenow={index + 1}
			aria-valuetext={pointSaid(at, privacy.on)}
			data-testid={TestIDs.curveScrub}
			{onpointermove}
			{onpointerdown}
			onpointercancel={() => (reading = undefined)}
			onpointerleave={() => (hover = undefined)}
			{onkeydown}
			onblur={() => (reading = undefined)}
		>
			<svg {height} width={wide} aria-hidden="true">
				<defs>
					<pattern id="{uid}-loss" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
						<rect class="loss-wash" width="7" height="7" />
						<rect class="loss-line" width="3" height="7" />
					</pattern>
				</defs>
				{#each shown.ys as y, i (i)}
					<line
						class={i === 0 ? 'ground' : 'grid'}
						x1="0"
						x2={plot.width}
						y1={downTo(y.at, height)}
						y2={downTo(y.at, height)}
					/>
				{/each}
			</svg>
			<svg class="grw-art" {height} width={wide} aria-hidden="true">
				{#if shapes.base}
					<path class="a-base" d={shapes.base} />
					<path class="a-paid" d={shapes.paid} />
					<path class="a-up" d={shapes.up} />
					<path class="a-down" d={shapes.down} fill="url(#{uid}-loss)" />
					<path class="l-base" d={shapes.baseLine} />
					<path class="l-paid" d={shapes.paidLine} />
				{/if}
				<path class="l-value" d={shapes.value} />
			</svg>
			{#each shown.ys as y, i (i)}
				<span
					class="grw-t grw-y"
					style:top="{downTo(y.at, height)}px"
					style:left="{plot.width + 16}px"
					aria-hidden="true"
				>
					{scaleText(y, privacy.on)}
				</span>
			{/each}
			{#each datesOf(shown.xs, plot.width) as d (d.x)}
				<span class="grw-t grw-x at-{d.anchor}" style:left="{d.x}px" aria-hidden="true">{d.label}</span>
			{/each}
			{#each names as n, i (i)}
				<span class="grw-n" style:top="{n.top}px" style:right="{wide - plot.width + 14}px" aria-hidden="true">
					{n.text}
				</span>
			{/each}
			<i
				class="grw-cur"
				style:left="{at.x * plot.width}px"
				style:top="{TOP}px"
				style:height="{height - TOP - FOOT}px"
				aria-hidden="true"
			></i>
			{#if at.paidY !== undefined}
				<i
					class="grw-at paid"
					style:left="{at.x * plot.width}px"
					style:top="{downTo(at.paidY, height)}px"
					aria-hidden="true"
				></i>
			{/if}
			<i class="grw-at" style:left="{at.x * plot.width}px" style:top="{downTo(at.y, height)}px" aria-hidden="true"></i>
		</div>
		<p class="sr-only" aria-live="polite">{read ? pointSaid(read, privacy.on) : ''}</p>

		{#if parts.length > 0}
			<div class="grw-made">
				<div class="grw-bar" aria-hidden="true">
					{#each parts as p (p.kind)}
						{#if p.share > 0}
							<i
								class={p.kind}
								class:up={p.up === true}
								class:down={p.up === false}
								style:width="{(p.share * 100).toFixed(2)}%"
							></i>
						{/if}
					{/each}
				</div>
				<div class="grw-parts">
					{#each parts as p (p.kind)}
						<div>
							<GrewPartMark part={p} />
							<span>
								<small>{p.label}</small>
								<b class:mp-up={p.up === true} class:mp-dq={p.up === false}><Money fig={p.fig} /></b>
							</span>
						</div>
					{/each}
				</div>
			</div>
		{/if}
		{#if shown.foot.length > 0}<p class="mp-foot mp-ink2 pp"><Bits bits={shown.foot} /></p>{/if}
	{/if}
</div>

<style>
	/* the board's sizes (Web v5 · A pension 1a); every colour a token or a mix of two, so both themes follow */
	.grw {
		--grw-base: color-mix(in srgb, var(--mp-ink-3) 82%, var(--mp-surface));
		--grw-ground: color-mix(in srgb, var(--mp-ink-3) 25%, var(--mp-surface));
		container: grew / inline-size;
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
		font-variant-numeric: tabular-nums;
	}
	.grw-hd {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 16px;
		min-height: 44px;
	}
	.grw-seg {
		width: calc(58px * var(--grw-n));
	}
	.grw-seg .mp-seg-i {
		padding: 0 4px;
		white-space: nowrap;
	}
	/* the tokens fade an aria-disabled control and take the pointer off it; this one still says why */
	.grw-seg .grw-off {
		opacity: 1;
		pointer-events: auto;
		text-decoration: line-through;
		cursor: not-allowed;
	}
	/* always there, so what lands in it is announced; empty, it takes no room */
	.grw-why:empty {
		margin-top: -12px;
	}

	/* the reading */
	.grw-rd {
		display: flex;
		flex-direction: column;
		min-height: 52px;
	}
	.grw-rd.tall {
		min-height: 72px;
	}
	.grw-day {
		font: 600 13px/18px var(--mp-font);
		color: var(--mp-ink-2);
	}
	.grw-v {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 10px;
	}
	.grw-v b {
		font: 800 26px/32px var(--mp-font-round);
		letter-spacing: -0.015em;
		font-variant-numeric: tabular-nums;
	}
	.grw-v small {
		font: 400 14px/20px var(--mp-font);
		color: var(--mp-ink-2);
	}

	/* the graph */
	.grw-box {
		position: relative;
		border-radius: 8px;
		cursor: crosshair;
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
	}
	.grw-box:focus-visible {
		outline: 3px solid var(--mp-focus);
		outline-offset: 3px;
	}
	.grw-box > svg {
		position: absolute;
		inset: 0;
		display: block;
		max-width: none;
		overflow: visible;
	}
	.grid {
		stroke: var(--mp-line);
	}
	.ground {
		stroke: var(--mp-ink-3);
	}
	.a-base {
		fill: var(--grw-ground);
	}
	.a-paid {
		fill: color-mix(in srgb, var(--mp-chart-2) 30%, transparent);
	}
	.a-up {
		fill: color-mix(in srgb, var(--mp-up) 34%, transparent);
	}
	.loss-wash {
		fill: color-mix(in srgb, var(--mp-down) 18%, transparent);
	}
	.loss-line {
		fill: color-mix(in srgb, var(--mp-down) 75%, transparent);
	}
	.l-base,
	.l-paid,
	.l-value {
		fill: none;
		stroke-linejoin: round;
	}
	.l-base {
		stroke: var(--grw-base);
		stroke-width: 1.75;
	}
	.l-paid {
		stroke: var(--mp-chart-2);
		stroke-width: 2;
	}
	.l-value {
		stroke: var(--mp-ink);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.grw-t {
		position: absolute;
		font: 400 12px/16px var(--mp-font);
		font-variant-numeric: tabular-nums;
		color: var(--mp-ink-2);
		white-space: nowrap;
	}
	.grw-y {
		transform: translateY(-50%);
	}
	.grw-x {
		bottom: 0;
	}
	.grw-x.at-mid {
		transform: translateX(-50%);
	}
	.grw-x.at-end {
		transform: translateX(-100%);
	}
	.grw-n {
		position: absolute;
		transform: translateY(-50%);
		font: 600 12px/16px var(--mp-font);
		color: var(--mp-ink);
		white-space: nowrap;
	}
	.grw-cur,
	.grw-at {
		position: absolute;
		pointer-events: none;
	}
	.grw-cur {
		width: 2px;
		margin-left: -1px;
		background: var(--mp-ink);
	}
	.grw-at {
		width: 16px;
		height: 16px;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: var(--mp-ink);
		box-shadow: 0 0 0 3px var(--mp-surface);
	}
	.grw-at.paid {
		width: 10px;
		height: 10px;
		background: var(--mp-chart-2);
		box-shadow: 0 0 0 2px var(--mp-surface);
	}
	.rest .grw-cur,
	.rest .grw-at.paid,
	.move .grw-cur,
	.move .grw-at {
		opacity: 0;
	}

	/* what it is made of */
	.grw-made {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin-top: 4px;
	}
	.grw-bar {
		display: flex;
		gap: 2px;
		height: 14px;
		border-radius: 7px;
		overflow: hidden;
		background: var(--mp-surface-2);
	}
	.grw-bar i {
		display: block;
		min-width: 0;
		background: var(--grw-base);
	}
	.grw-bar .paid {
		background: var(--mp-chart-2);
	}
	.grw-bar .up {
		background: var(--mp-up);
	}
	.grw-bar .down {
		background: repeating-linear-gradient(
			135deg,
			var(--mp-down) 0 3px,
			color-mix(in srgb, var(--mp-down) 22%, transparent) 3px 7px
		);
		box-shadow: inset 0 0 0 1.5px var(--mp-down);
		border-radius: 0 7px 7px 0;
	}
	.grw-parts {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px 16px;
	}
	.grw-parts > div {
		display: flex;
		gap: 8px;
		min-width: 0;
	}
	.grw-parts > div > span {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.grw-parts small {
		font: 400 13px/18px var(--mp-font);
		color: var(--mp-ink-2);
	}
	.grw-parts b {
		font: 700 17px/22px var(--mp-font);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	/* a phone's width: the switch across, each part a row */
	@container grew (max-width: 459px) {
		.grw-seg {
			width: 100%;
		}
		.grw-parts {
			grid-template-columns: minmax(0, 1fr);
			gap: 0;
		}
		.grw-parts > div {
			align-items: center;
			min-height: 40px;
		}
		.grw-parts > div + div {
			border-top: 1px solid var(--mp-line);
		}
		.grw-parts > div > span {
			flex: 1;
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 8px;
		}
		.grw-parts small {
			font-size: 15px;
			line-height: 20px;
			color: var(--mp-ink);
		}
	}

	/* the shared motion: the line and what is under it wipe in, then the newest value's dot lands */
	@media (prefers-reduced-motion: no-preference) {
		.grw-art {
			animation: mo-wipe var(--mo-draw) var(--mo-smooth) backwards;
		}
		.grw-at:not(.paid) {
			animation: mo-dotpop var(--mo-base) var(--mo-bouncy) calc(var(--mo-draw) - 150ms) backwards;
		}
		.grw-cur {
			transition: opacity 120ms linear;
		}
		.grw-bar i {
			transition: width var(--mo-fast) linear;
		}
	}
</style>
