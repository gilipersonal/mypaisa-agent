<script module lang="ts">
	import type { CurveRange } from '#lib/wealth/curve.ts';

	const NONE: CurveRange = { id: 'all', label: '', from: '', to: '', low: 0, high: 1, xs: [], ys: [] };
</script>

<script lang="ts">
	// An account's balance against the money in (MA-459, the pick 1a), under How it grew on its own page (MA-501): the line
	// through the balances on record, the steps of what went in, the gap between them shaded, and a mark for each payment;
	// then, on the same scale, the columns that say what it came to. A What if moves the island, not this.
	import type { CurveRangeId, CurveSection } from '#lib/wealth/curve.ts';
	import type { GraphDraw, Picture } from '#lib/wealth/picture.ts';
	import type { InsidePart } from '#lib/wealth/records.ts';
	import { dateLabels, gutterOf, pointSaid, rangeOf, shapeOf, smallDots } from '../curve.ts';
	import Money from '../Money.svelte';
	import Columns from './graph-columns.svelte';
	import { arrive } from './graph-arrive.ts';
	import { keysOf, longFigs, readOf } from './graph-columns.ts';
	import { BOX, curveMove, gone, movedTo, pinned, veiled, type Move } from './graph-move.ts';
	import Plot from './graph-plot.svelte';
	import Ranges from './graph-ranges.svelte';
	import Said from './graph-said.svelte';
	import { PicState } from './pic.svelte.ts';

	let {
		draw,
		picture,
		section,
		inside,
		near,
		masked
	}: {
		draw: GraphDraw;
		/** With amounts hidden, its quiet one. */
		picture: Picture;
		section: CurveSection;
		/** What is inside it now, which its last column is split by. */
		inside: readonly InsidePart[];
		/** The part the page has gone near to. */
		near: string | null;
		/** Amounts are hidden: nothing drawn may give one away, by a length, a share or a height. */
		masked: boolean;
	} = $props();

	let chosen = $state<CurveRangeId | undefined>();
	let width = $state(300);
	let whole = $state(320);

	const home = $derived(
		section.ranges
			.filter((r) => r.off === undefined)
			.reduce<CurveRange | undefined>((a, b) => (a && a.from <= b.from ? a : b), undefined) ?? NONE
	);
	const range = $derived(rangeOf(section, chosen) ?? home);
	const pic = new PicState(
		() => picture,
		() => range.id,
		() => near
	);

	const shape = $derived(shapeOf(section, home));
	const newest = $derived(shape.points.at(-1));
	const move = $derived.by((): Move => {
		const m = curveMove(home, range);
		return masked ? veiled(m, [...shape.points, ...stood]) : m;
	});
	/** What was in at each balance: with amounts hidden, the scale keeps the steps in view too. */
	const stood = $derived(
		shape.points.flatMap((p) =>
			p.point.inY === undefined ? [] : [{ x: p.x, y: (p.point.inY - home.low) / (home.high - home.low || 1) }]
		)
	);

	const dots = $derived(shape.points.map((p) => ({ day: p.point.day, at: movedTo(move, p) })));
	const seen = $derived(dots.filter((d) => !gone(d.at)).map((d) => ({ day: d.day, ...d.at })));
	const small = $derived(smallDots(seen.length, width));

	const ys = $derived(masked ? [] : range.ys);
	const dates = $derived(
		dateLabels(range.xs, width).map(({ tick, anchor }) => ({ label: tick.label, x: tick.at * width, anchor }))
	);

	const cols = $derived(readOf(draw, range.id, pic.day));
	const cut = $derived(range.low > 0);
	const split = $derived(inside.every((r) => r.share !== undefined) ? inside : []);

	const ORDER = ['balance', 'in', 'gain', 'paid', 'taken', 'loss', 'fee'];
	const legend = $derived([...section.legend].sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key)));
	const said = (at: string) => {
		const p = section.points.find((q) => q.day === at);
		return p ? pointSaid(p, masked) : '';
	};
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (Escape puts the light out from wherever the focus is in it; every press is a button's own) -->
<div
	class="gk k-acc"
	class:wide={longFigs(cols, masked)}
	style:--gk-y="{gutterOf(section, masked)}px"
	bind:clientWidth={whole}
	{@attach arrive}
	onkeydown={(e) => {
		pic.key(e);
	}}
>
	<div class="gk-top">
		<div class="gk-lg">
			{#each legend as l (l.key)}
				<span>
					<i class="k-{l.key}" aria-hidden="true"></i>{#if l.key === 'in' && newest?.point.moneyIn}{section.putLabel}
						<Money fig={newest.point.moneyIn} />{:else}{l.text}{/if}
				</span>
			{/each}
		</div>
		<Ranges
			ranges={section.ranges}
			shown={range.id}
			{pic}
			onChoose={(id: CurveRangeId) => {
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
			newest={newest ? said(newest.point.day) : ''}
			label="Read a recorded balance"
			{said}
			{pic}
			bind:width
		>
			{#snippet art()}
				<g transform="scale({BOX / 100})">
					<path class="gain" class:is-lit={pic.is('gain')} d={shape.gain} />
					<path class="loss" class:is-lit={pic.is('gain')} d={shape.loss} />
					<path class="in" class:is-lit={pic.is('in')} d={shape.steps} />
					<path class="bal" d={shape.line} />
				</g>
			{/snippet}
			{#snippet over()}
				{#each dots as d, i (d.day)}
					<div class="gk-pin" class:gone={gone(d.at)} style:transform={pinned(d.at)}>
						<i
							class="gk-dot"
							class:now={i === dots.length - 1}
							class:is-small={small}
							class:is-lit={pic.is('balances') || pic.is('now')}
							style:--at={d.at.x}
						></i>
					</div>
				{/each}
			{/snippet}
			{#snippet strip()}
				<div class="gk-pays" aria-hidden="true">
					{#each shape.marks as m, i (i)}
						{@const at = movedTo(move, { x: m.x, y: 0 })}
						<div class="gk-pin" class:gone={gone(at)} style:transform="translateX({(at.x * 100).toFixed(3)}%)">
							<i
								class="way-{m.way}"
								class:is-lit={m.way === 'in' ? pic.is('payments') || pic.is('in') : m.way === 'out' && pic.is('out')}
							></i>
						</div>
					{/each}
				</div>
			{/snippet}
		</Plot>
		{#if !masked}
			<Columns
				{cols}
				{cut}
				{pic}
				{masked}
				keys={keysOf(draw, range.id)}
				width={whole}
				inside={pic.day ? [] : split}
				part="cols"
			/>
		{/if}
	</div>
	<Columns {cols} {cut} {pic} {masked} width={whole} part="sum" />
	<Said {pic} />
</div>
