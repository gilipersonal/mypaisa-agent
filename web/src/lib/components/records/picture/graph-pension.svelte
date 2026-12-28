<script lang="ts">
	// How a pension grew (MA-471, the pick 1a), as its page's picture (MA-489): the line through every value on record, with
	// what was there, what was paid in and what it grew by under it where that is known; then, on the same scale, the
	// columns that say what it came to. A What if goes on from today to ten years on.
	import type { GrewRangeId, GrewSection } from '#lib/wealth/pension.ts';
	import type { GraphDraw } from '#lib/wealth/picture.ts';
	import { datesOf, FOOT, gutterOf, layersOf, pointSaid, rangeOf, shapesOf, TOP } from '../grew.ts';
	import { linePath } from '../chart.ts';
	import type { DrawProps } from './draw.ts';
	import Columns from './graph-columns.svelte';
	import { keysOf, longFigs, readOf, type Col } from './graph-columns.ts';
	import {
		aheadOf,
		backOf,
		BOX,
		gone,
		grewMove,
		matrixOf,
		movedTo,
		pinned,
		STILL,
		todayAt,
		upBy,
		veiled,
		type Move,
		type Place
	} from './graph-move.ts';
	import Plot from './graph-plot.svelte';
	import Ranges from './graph-ranges.svelte';
	import { linesOn, monthOnly, onTheYear, widestOf } from './graph-rows.ts';
	import { arrive } from './holding-arrive.ts';

	let { draw, section, sheet, pic, masked }: DrawProps<GraphDraw> & { section: GrewSection } = $props();

	let chosen = $state<GrewRangeId | undefined>();
	let width = $state(300);
	let whole = $state(320);

	const home = $derived(widestOf(section));
	const points = $derived(home?.points ?? []);
	const newest = $derived(points.at(-1));
	const whatIf = $derived(sheet.trail?.whatIf);
	/** What it might be: a yearly rate is nobody's figure, so it shows from the first while the What if is open. */
	const tried = $derived.by(() => {
		if (!pic.trying || masked || !whatIf) return undefined;
		const stop = pic.stop ?? (whatIf.real ? undefined : whatIf.stops[whatIf.at]);
		const [now, later, times] = stop?.heights ?? [];
		if (!stop || now === undefined || later === undefined || times === undefined) return undefined;
		return { stop, now, later, times };
	});
	const range = $derived(tried ? home : (rangeOf(section, chosen) ?? home));

	const moveTo = (to: GrewSection['ranges'][number]): Move => (to === home ? STILL : grewMove(points, to.points));
	const move = $derived.by((): Move => {
		if (!range) return STILL;
		if (tried) {
			// a range that starts over nothing stands higher on a scale that starts at nothing
			return { sx: todayAt(points), dx: 0, sy: tried.times, dy: tried.now - (newest?.y ?? 0) * tried.times };
		}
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

	const places = $derived(points.map((p) => ({ day: p.day, at: movedTo(move, p), year: onTheYear(p, newest) })));
	const seen = $derived(places.filter((d) => !gone(d.at)).map((d) => ({ day: d.day, ...d.at })));
	const end = $derived(newest ? movedTo(move, newest) : undefined);
	/** From today to ten years on, on the plot's own places. */
	const ahead = $derived(tried && end ? aheadOf(end, tried.later) : []);
	const xy = (all: readonly Place[]) => all.map((p) => [p.x, p.y] as const);

	const ys = $derived.by(() => {
		if (masked || !range) return [];
		if (!tried) return range.ys;
		return linesOn(range.ys, upBy(move));
	});
	const dates = $derived.by(() => {
		if (!range) return [];
		if (!tried) return datesOf(range.xs, width);
		return datesOf(
			[
				{ label: monthOnly(points[0]?.label ?? ''), at: 0 },
				{ label: 'Now', at: end?.x ?? 0 },
				{ label: tried.stop.outs[0]?.label ?? '', at: 1 }
			],
			width
		);
	});

	/** The scale starts over nothing: its lowest line is all that says so. */
	const cut = $derived(!tried && /[1-9]/.test(range?.ys[0]?.label ?? ''));

	const day = $derived(pic.lit?.startsWith('at:') ? pic.lit.slice(3) : undefined);
	const cols = $derived.by((): readonly Col[] => {
		if (!range) return [];
		if (!tried) return readOf(draw, range.id, day);
		const { stop, now, later } = tried;
		const [then, growth] = stop.outs;
		const out: Col[] = [{ key: 'then', label: 'Now', fig: sheet.value, low: 0, high: now, lights: 'now', tone: 'now' }];
		if (growth?.fig)
			out.push({
				key: 'gain',
				label: 'Growth',
				fig: { ...growth.fig, pre: '▲ ' },
				good: true,
				low: now,
				high: later,
				sup: true
			});
		if (then?.fig)
			out.push({ key: 'now', label: then.label, fig: then.fig, low: 0, high: later, sup: true, lights: 'later' });
		return out;
	});
	const said = (at: string) => {
		const p = range?.points.find((q) => q.day === at) ?? points.find((q) => q.day === at);
		return p ? pointSaid(p, masked) : '';
	};
</script>

{#if range && newest}
	<div
		class="gk k-pen"
		class:wide={longFigs(cols, masked, 72)}
		style:--gk-y="{gutterOf(section, masked) - 10}px"
		bind:clientWidth={whole}
		{@attach arrive}
	>
		<div class="gk-top">
			<p class="gk-lg gk-of">What it was worth, {points.length} values on record</p>
			<Ranges
				ranges={section.ranges}
				shown={range.id}
				start={rangeOf(section, undefined)?.id ?? range.id}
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
						<g class="told" class:is={t.id === range.id && !tried} transform={t.back}>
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
					{#if tried && end}
						<svg class="gk-ahead" viewBox="0 0 100 100" preserveAspectRatio="none">
							<path class="gain" d="{linePath([...xy(ahead), [1, end.y]])} Z" />
							<path class="ahead" d={linePath(xy(ahead))} />
						</svg>
						<div class="gk-pin" style:transform={pinned({ x: 1, y: tried.later })}>
							<i class="gk-dot now ink sup"></i>
						</div>
					{/if}
					{#each places as d (d.day)}
						<div class="gk-pin" class:gone={gone(d.at)} style:transform={pinned(d.at)}>
							<i
								class="gk-dot tiny"
								class:year={d.year && pic.is('years')}
								class:is-lit={pic.is('values') || (d.year && pic.is('years'))}
							></i>
						</div>
					{/each}
					{#if end}<div class="gk-pin" style:transform={pinned(end)}><i class="gk-dot now ink"></i></div>{/if}
				{/snippet}
			</Plot>
			{#if !masked}
				<Columns
					{cols}
					{cut}
					{pic}
					{masked}
					keys={tried ? undefined : keysOf(draw, range.id)}
					width={whole}
					part="cols"
				/>
			{/if}
		</div>
		<Columns {cols} {cut} {pic} {masked} width={whole} part="sum" />
	</div>
{/if}
