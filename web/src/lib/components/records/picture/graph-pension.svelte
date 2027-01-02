<script lang="ts">
	// How a pension grew (MA-471, the pick 1a), under that name on its own page (MA-501): the line through every value on
	// record, with what was there, what was paid in and what it grew by under it where that is known; then, on the same
	// scale, the columns that say what it came to. A What if moves the island, not this.
	import type { GrewRangeId, GrewSection } from '#lib/wealth/pension.ts';
	import type { GraphDraw, Picture } from '#lib/wealth/picture.ts';
	import { datesOf, FOOT, gutterOf, layersOf, pointSaid, rangeOf, shapesOf, TOP } from '../grew.ts';
	import Columns from './graph-columns.svelte';
	import { arrive } from './graph-arrive.ts';
	import { keysOf, longFigs, readOf } from './graph-columns.ts';
	import { backOf, BOX, gone, grewMove, matrixOf, movedTo, pinned, STILL, veiled, type Move } from './graph-move.ts';
	import Plot from './graph-plot.svelte';
	import Ranges from './graph-ranges.svelte';
	import { widestOf } from './graph-rows.ts';
	import Said from './graph-said.svelte';
	import { PicState } from './pic.svelte.ts';

	let {
		draw,
		picture,
		section,
		near,
		masked
	}: {
		draw: GraphDraw;
		/** With amounts hidden, its quiet one. */
		picture: Picture;
		section: GrewSection;
		/** The part the page has gone near to. */
		near: string | null;
		/** Amounts are hidden: nothing drawn may give one away, by a length, a share or a height. */
		masked: boolean;
	} = $props();

	let chosen = $state<GrewRangeId | undefined>();
	let width = $state(300);
	let whole = $state(320);

	const home = $derived(widestOf(section));
	const points = $derived(home?.points ?? []);
	const newest = $derived(points.at(-1));
	const range = $derived(rangeOf(section, chosen) ?? home);
	const pic = new PicState(
		() => picture,
		() => range?.id ?? '',
		() => near
	);

	const moveTo = (to: GrewSection['ranges'][number]): Move => (to === home ? STILL : grewMove(points, to.points));
	const move = $derived.by((): Move => {
		if (!range) return STILL;
		const m = moveTo(range);
		return masked ? veiled(m, points) : m;
	});

	/* `shapesOf` draws in px down a box with room over and under the plot: here the plot is the whole box */
	const box = { width: BOX, height: BOX + TOP + FOOT };
	const value = $derived(home ? shapesOf({ value: layersOf(home).value, told: [] }, box).value : '');
	const told = $derived(
		masked
			? []
			: section.ranges.flatMap((r) => {
					if (r.off !== undefined || r.points.length === 0) return [];
					const layers = layersOf(r);
					return layers.told.length > 0
						? [{ id: r.id, shapes: shapesOf(layers, box), back: matrixOf(backOf(moveTo(r))) }]
						: [];
				})
	);

	const places = $derived(points.map((p) => ({ day: p.day, at: movedTo(move, p) })));
	const seen = $derived(places.filter((d) => !gone(d.at)).map((d) => ({ day: d.day, ...d.at })));
	const end = $derived(newest ? movedTo(move, newest) : undefined);

	const ys = $derived(masked ? [] : (range?.ys ?? []));
	const dates = $derived(range ? datesOf(range.xs, width) : []);

	/** The scale starts over nothing: its lowest line is all that says so. */
	const cut = $derived(/[1-9]/.test(range?.ys[0]?.label ?? ''));

	const cols = $derived(range ? readOf(draw, range.id, pic.day) : []);
	const said = (at: string) => {
		const p = range?.points.find((q) => q.day === at) ?? points.find((q) => q.day === at);
		return p ? pointSaid(p, masked) : '';
	};
</script>

{#if range && newest}
	<!-- svelte-ignore a11y_no_static_element_interactions (Escape puts the light out from wherever the focus is in it; every press is a button's own) -->
	<div
		class="gk k-pen"
		class:wide={longFigs(cols, masked, 72)}
		style:--gk-y="{gutterOf(section, masked) - 10}px"
		bind:clientWidth={whole}
		{@attach arrive}
		onkeydown={(e) => {
			pic.key(e);
		}}
	>
		<div class="gk-top">
			<p class="gk-lg gk-of">What it was worth, {points.length} values on record</p>
			<Ranges
				ranges={section.ranges}
				shown={range.id}
				{pic}
				onChoose={(id: GrewRangeId) => {
					chosen = id;
				}}
			/>
		</div>
		<div class="gk-main">
			<Plot
				{move}
				{ys}
				{dates}
				points={seen}
				newest={said(newest.day)}
				label="Read a value"
				{said}
				{pic}
				ink
				bind:width
			>
				{#snippet art()}
					{#each told as t (t.id)}
						<g class="told" class:is={t.id === range.id} transform={t.back}>
							<g transform="translate(0 {-TOP})">
								<path class="base" d={t.shapes.base} />
								<path class="paid" d={t.shapes.paid} />
								<path class="gain" class:is-lit={pic.is('gain') || pic.is('growth')} d={t.shapes.up} />
								<path class="loss" class:is-lit={pic.is('gain') || pic.is('growth')} d={t.shapes.down} />
								<path class="l-base" d={t.shapes.baseLine} />
								<path class="l-paid" d={t.shapes.paidLine} />
							</g>
						</g>
					{/each}
					<path class="val" transform="translate(0 {-TOP})" d={value} />
				{/snippet}
				{#snippet over()}
					{#each places as d (d.day)}
						<div class="gk-pin" class:gone={gone(d.at)} style:transform={pinned(d.at)}>
							<i class="gk-dot tiny" class:is-lit={pic.is('values')}></i>
						</div>
					{/each}
					{#if end}<div class="gk-pin" style:transform={pinned(end)}><i class="gk-dot now ink"></i></div>{/if}
				{/snippet}
			</Plot>
			{#if !masked}
				<Columns {cols} {cut} {pic} {masked} keys={keysOf(draw, range.id)} width={whole} part="cols" />
			{/if}
		</div>
		<Columns {cols} {cut} {pic} {masked} width={whole} part="sum" />
		<Said {pic} />
	</div>
{/if}
