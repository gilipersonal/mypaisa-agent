<script lang="ts">
	// The plot of an account's or a pension's graph (MA-489): its scale, its dates and the drawing, moved as one. A mouse
	// over it, a finger along it or the arrow keys read a value on record, never a place between two.
	import type { Snippet } from 'svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ChartTick } from '#lib/wealth/records.ts';
	import type { Anchor } from '../chart.ts';
	import { nearestPoint } from '../curve.ts';
	import { keyPoint } from '../grew.ts';
	import { BOX, matrixOf, pinned, type Move, type Place } from './graph-move.ts';
	import type { PicState } from './pic.svelte.ts';

	let {
		move,
		ys,
		dates,
		points,
		newest,
		label,
		said,
		pic,
		ink = false,
		width = $bindable(),
		art,
		over,
		strip
	}: {
		move: Move;
		ys: readonly ChartTick[];
		dates: readonly { label: string; x: number; anchor: Anchor }[];
		/** The values in view, each where it stands on the plot. */
		points: readonly (Place & { day: string })[];
		/** What the slider says while nothing is read. */
		newest: string;
		label: string;
		said: (day: string) => string;
		pic: PicState;
		/** The line is the page's ink, a pension's; an account's has a colour of its own. */
		ink?: boolean;
		width: number;
		/** The paths, on the widest range's own places. */
		art: Snippet;
		/** What is pinned over them. */
		over: Snippet;
		/** Under the plot, over the dates. */
		strip?: Snippet;
	} = $props();

	const at = $derived(points.findIndex((p) => pic.is(`at:${p.day}`)));
	const read = $derived(points[at]);
	const last = $derived(Math.max(0, points.length - 1));

	function go(i: number) {
		const p = points[i];
		if (p) pic.scrub(`at:${p.day}`);
	}
	let held = false;
	const under = (e: PointerEvent & { currentTarget: HTMLElement }) => {
		const box = e.currentTarget.getBoundingClientRect();
		return nearestPoint(points, (e.clientX - box.left) / box.width);
	};
	function down(e: PointerEvent & { currentTarget: HTMLElement }) {
		held = true;
		const i = under(e);
		// a tap on the value being read puts it back
		if (e.pointerType !== 'mouse' && i === at) pic.clear();
		else go(i);
	}
	function leave(e: PointerEvent) {
		held = false;
		if (e.pointerType === 'mouse' && at >= 0) pic.clear();
	}
	function key(e: KeyboardEvent) {
		const to = keyPoint(at < 0 ? last : at, e.key, points.length);
		if (to === undefined) return;
		e.preventDefault();
		go(to);
	}
</script>

<div class="gk-g">
	<div class="gk-y" aria-hidden="true">
		{#each ys as y (y.label)}<span style:top="{(1 - y.at) * 100}%">{y.label}</span>{/each}
	</div>
	<div
		class="gk-box"
		role="slider"
		tabindex="0"
		aria-label={label}
		aria-valuemin={1}
		aria-valuemax={points.length}
		aria-valuenow={(at < 0 ? last : at) + 1}
		aria-valuetext={read ? said(read.day) : newest}
		data-scrub
		data-testid={TestIDs.curveScrub}
		bind:clientWidth={width}
		onpointerdown={down}
		onpointermove={(e) => {
			if (held || e.pointerType === 'mouse') go(under(e));
		}}
		onpointerup={() => (held = false)}
		onpointercancel={() => (held = false)}
		onpointerleave={leave}
		onkeydown={key}
	>
		{#each ys as y (y.label)}<i class="gk-gl" class:zero={y.at === 0} style:top="{(1 - y.at) * 100}%"></i>{/each}
		<div class="gk-art" aria-hidden="true">
			<svg viewBox="0 0 {BOX} {BOX}" preserveAspectRatio="none">
				<g class="gk-move" style:transform={matrixOf(move)}>{@render art()}</g>
			</svg>
		</div>
		<div class="gk-over" aria-hidden="true">
			{@render over()}
			{#if read}
				<div class="gk-pin now" style:transform={pinned(read)}>
					<i class="gk-cur"></i><i class="gk-at" class:ink></i>
				</div>
			{/if}
		</div>
	</div>
	{@render strip?.()}
	<div class="gk-x" aria-hidden="true">
		{#each dates as d (d.label + d.anchor)}<span data-anchor={d.anchor} style:left="{d.x}px">{d.label}</span>{/each}
	</div>
</div>
