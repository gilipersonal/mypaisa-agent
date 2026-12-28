<script module lang="ts">
	import type { CurveRange } from '#lib/wealth/curve.ts';

	const NONE: CurveRange = { id: 'all', label: '', from: '', to: '', low: 0, high: 1, xs: [], ys: [] };
</script>

<script lang="ts">
	// An account's balance against the money in (MA-459, the pick 1a), as its page's picture (MA-489): the line through the
	// balances on record, the steps of what went in, the gap between them shaded, and a mark for each payment; then, on the
	// same scale, the columns that say what it came to.
	import type { CurveRangeId, CurveSection } from '#lib/wealth/curve.ts';
	import type { GraphDraw } from '#lib/wealth/picture.ts';
	import { linePath } from '../chart.ts';
	import { dateLabels, gutterOf, pointSaid, rangeOf, shapeOf, smallDots } from '../curve.ts';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Columns from './graph-columns.svelte';
	import { keysOf, longFigs, readOf, type Col } from './graph-columns.ts';
	import { BOX, curveMove, gone, movedTo, pinned, upBy, veiled, type Move } from './graph-move.ts';
	import Plot from './graph-plot.svelte';
	import Ranges from './graph-ranges.svelte';
	import { linesOn } from './graph-rows.ts';
	import { arrive } from './holding-arrive.ts';

	let { draw, section, sheet, pic, masked }: DrawProps<GraphDraw> & { section: CurveSection } = $props();

	let chosen = $state<CurveRangeId | undefined>();
	let width = $state(300);
	let whole = $state(320);

	const home = $derived(
		section.ranges
			.filter((r) => r.off === undefined)
			.reduce<CurveRange | undefined>((a, b) => (a && a.from <= b.from ? a : b), undefined) ?? NONE
	);
	const whatIf = $derived(sheet.trail?.whatIf);
	/** One scale while the What if is open: the slider's, from its first stop on. */
	const tried = $derived.by(() => {
		if (!pic.trying || masked || !whatIf) return undefined;
		const stop = pic.stop ?? whatIf.stops[whatIf.at];
		const [put, net, now, times] = stop?.heights ?? [];
		if (!stop || put === undefined || net === undefined || now === undefined || times === undefined) return undefined;
		return { stop, put, net, now, times };
	});
	/** The whole of it while the What if is open: the slider's scale is drawn for that range alone. */
	const range = $derived(tried ? home : (rangeOf(section, chosen) ?? home));

	const shape = $derived(shapeOf(section, home));
	const newest = $derived(shape.points.at(-1));
	const move = $derived.by((): Move => {
		// a range that starts over nothing stands higher on a scale that starts at nothing
		if (tried) return { sx: 1, dx: 0, sy: tried.times, dy: (tried.times * home.low) / (home.high - home.low || 1) };
		const m = curveMove(home, range);
		return masked ? veiled(m, [...shape.points, ...stood]) : m;
	});
	/** What was in at each balance: with amounts hidden, the scale keeps the steps in view too. */
	const stood = $derived(
		shape.points.flatMap((p) =>
			p.point.inY === undefined ? [] : [{ x: p.x, y: (p.point.inY - home.low) / (home.high - home.low || 1) }]
		)
	);

	/** The newest balance, where it stands or where the What if puts it, on the widest range's places. */
	const end = $derived(
		newest && (tried ? { x: newest.x, y: (tried.now - move.dy) / (move.sy || 1) } : { x: newest.x, y: newest.y })
	);
	const dots = $derived(
		shape.points.map((p, i) => ({
			day: p.point.day,
			at: movedTo(move, i === shape.points.length - 1 && end ? end : p)
		}))
	);
	const seen = $derived(dots.filter((d) => !gone(d.at)).map((d) => ({ day: d.day, ...d.at })));
	const small = $derived(smallDots(seen.length, width));
	const line = $derived(shape.points.slice(0, -1).map((p) => [p.x, p.y] as const));
	const tip = $derived.by(() => {
		const before = shape.points.at(-2);
		return before && end
			? linePath([
					[before.x, before.y],
					[end.x, end.y]
				])
			: '';
	});

	const ys = $derived.by(() => {
		if (masked) return [];
		if (!tried) return range.ys;
		return linesOn(home.ys, upBy(move));
	});
	const dates = $derived(
		dateLabels(range.xs, width).map(({ tick, anchor }) => ({ label: tick.label, x: tick.at * width, anchor }))
	);

	const day = $derived(pic.lit?.startsWith('at:') ? pic.lit.slice(3) : undefined);
	const cols = $derived.by((): readonly Col[] => {
		if (!tried) return readOf(draw, range.id, day);
		const { stop, put, net, now } = tried;
		const [gain, of] = stop.outs;
		const own = readOf(draw, home.id);
		return own.flatMap((c): Col[] => {
			if (c.key === 'in') return [{ ...c, low: 0, high: put }];
			if (c.key === 'out') return [{ ...c, low: net, high: put }];
			if (c.key === 'now') return [{ ...c, fig: stop.now ?? stop.say.fig ?? c.fig, low: 0, high: now }];
			if (c.key !== 'gain' || !gain?.fig) return [];
			const up = gain.up ?? true;
			return [
				{
					key: 'gain',
					label: [up ? 'Rose' : 'Fell', of?.text].filter(Boolean).join(' '),
					fig: { ...gain.fig, pre: up ? '▲ ' : '▼ ' },
					good: up,
					low: Math.min(net, now),
					high: Math.max(net, now),
					sup: pic.stop !== undefined
				}
			];
		});
	});
	const cut = $derived(!tried && range.low > 0);
	const inside = $derived(
		sheet.sections.flatMap((s) => (s.kind === 'inside' && s.rows.every((r) => r.share !== undefined) ? s.rows : []))
	);

	const ORDER = ['balance', 'in', 'gain', 'paid', 'taken', 'loss', 'fee'];
	const legend = $derived([...section.legend].sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key)));
	const said = (at: string) => {
		const p = section.points.find((q) => q.day === at);
		return p ? pointSaid(p, masked) : '';
	};
</script>

<div
	class="gk k-acc"
	class:wide={longFigs(cols, masked)}
	style:--gk-y="{gutterOf(section, masked)}px"
	bind:clientWidth={whole}
	{@attach arrive}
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
			start={rangeOf(section, undefined)?.id ?? range.id}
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
					<path class="bal" d={linePath(line)} />
					<path class="bal" class:sup={tried && pic.stop} d={tip} />
				</g>
			{/snippet}
			{#snippet over()}
				{#each dots as d, i (d.day)}
					<div class="gk-pin" class:gone={gone(d.at)} style:transform={pinned(d.at)}>
						<i
							class="gk-dot"
							class:now={i === dots.length - 1}
							class:is-small={small}
							class:sup={i === dots.length - 1 && tried && pic.stop}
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
				inside={day || tried ? [] : inside}
				part="cols"
			/>
		{/if}
	</div>
	<Columns {cols} {cut} {pic} {masked} width={whole} part="sum" />
</div>
