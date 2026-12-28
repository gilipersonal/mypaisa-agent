<script lang="ts">
	// A deposit that compounds, as stairs (MA-489, 1a): what was put in is one long slab, cut since it is far taller than
	// it is drawn, and each quarter's interest is a step on it that runs from its day to the end. A year or less has its
	// amounts in its steps; past that the steps are thin, a flight a year, with what each year adds beside it, and a
	// pressed one opens. While a rate is tried the same steps climb or sink to it, and a dashed line keeps the record's.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Player } from '#lib/components/home/month/leaves-motion.ts';
	import type { StepsDraw } from '#lib/wealth/picture.ts';
	import { bitsSaid } from '../curve.ts';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Hit from './Hit.svelte';
	import { arriveOnce, counted, dayAfter, daysBetween, figOf, sayOf } from './steps-common.ts';
	import StepsScrub from './steps-scrub.svelte';
	import { A_YEAR, liftOf, spread, stairsOf, ticksOf, topOf } from './steps-stairs.ts';

	let { draw, sheet, pic, masked }: DrawProps<StepsDraw> = $props();
	const privacy = usePrivacy();
	const hidden = $derived(masked || privacy.on);

	const tried = $derived(hidden ? undefined : pic.stop?.steps);
	const stairs = $derived(stairsOf(draw, { masked: hidden, trying: pic.trying, tried, whatIf: sheet.trail?.whatIf }));
	const single = $derived(stairs.single);
	const done = $derived(draw.steps.filter((s) => s.done).length);
	const lit = $derived(liftOf(pic.lit, stairs, done));

	// how much of the width is the days; the rest is where the last step stands out
	const width = $derived(single ? 80 : 92);
	const today = $derived(sheet.picture?.today ?? '');
	const across = (days: number) => (draw.days > 0 ? (width * Math.min(draw.days, Math.max(0, days))) / draw.days : 0);
	const now = $derived(across(draw.gone));
	const xs = $derived(draw.steps.map((s) => across(draw.gone + daysBetween(today, s.day))));

	/** The days named under it: the first, then each quarter's of one year, or each year's. */
	const dates = $derived([
		{ x: 0, step: -1, on: dayAfter(today, -draw.gone) },
		...draw.steps.flatMap((s, i) =>
			single || i % A_YEAR === A_YEAR - 1 || i === draw.steps.length - 1
				? [{ x: xs[i] ?? 0, step: i, on: dayAfter(s.day, 0) }]
				: []
		),
		...(draw.steps.length === 0 ? [{ x: width, step: 0, on: dayAfter(today, draw.days - draw.gone) }] : [])
	]);
	const places = $derived(dates.map((d) => d.x));
	const wide = $derived(ticksOf(places, single ? 14 : 18));
	const narrow = $derived(ticksOf(places, single ? 15 : 28));
	const least = $derived(ticksOf(places, single ? 15 : 38));
	const flag = $derived(!single && lit.step !== undefined ? draw.steps[lit.step] : undefined);
	const flagAt = $derived(lit.step === undefined ? -100 : (xs[lit.step] ?? 0));
	const dateLit = (step: number) =>
		(step < 0 && pic.is('in')) ||
		(single && step === lit.step) ||
		(step === draw.steps.length - 1 && (pic.is('land') || pic.is('days')));

	const top = $derived(topOf(stairs.now, stairs.foot));
	const raised = $derived(lit.up.at(-1) ?? 0);
	/** Today's mark stands on the last step that is in. */
	const stand = $derived.by(() => {
		const step = stairs.now[done - 1];
		return step ? step.y + step.h + (lit.up[done - 1] ?? 0) : stairs.foot;
	});
	const head = $derived(Math.max(topOf(stairs.own, stairs.foot), top) + (single ? 26 : 24));

	const years = $derived.by(() => {
		const flights = Array.from({ length: single ? 0 : stairs.flights }, (_, year) => {
			const last = Math.min(stairs.now.length, (year + 1) * A_YEAR) - 1;
			const [low, high] = [stairs.now[year * A_YEAR], stairs.now[last]];
			const middle = low && high ? (low.y + high.y + high.h) / 2 : 0;
			// at a rate tried the api says what the deposit comes to by then, not what the year would add
			return { year, y: middle + (lit.up[last] ?? 0), adds: draw.years?.[year], comes: tried?.[last]?.value };
		});
		const at = spread(
			flights.map((f) => f.y),
			18
		);
		return flights.map((f, i) => ({ ...f, y: at[i] ?? f.y }));
	});
	/** The years have a button each while each can be 44 px tall; past that one place runs up through them all. */
	const press = $derived.by(() => {
		const from = stairs.foot - 6;
		const room = stairs.height - from;
		const top = (years.at(-1)?.y ?? 0) + 9;
		return { from, room: Math.min(room, top - from), apart: room >= 44 * years.length };
	});
	/** The year whose words are the nearest to a place up the column. */
	const yearAt = (part: number) => {
		const off = years.map(({ y }) => Math.abs(y - press.from - part * press.room));
		return off.indexOf(Math.min(...off));
	};

	const lands = $derived(tried?.at(-1)?.value ?? figOf(sheet.picture, 'land') ?? draw.steps.at(-1)?.value);
	const put = $derived(figOf(sheet.picture, 'in'));
	const keys = $derived(['in', ...draw.steps.map((_, i) => `step:${String(i)}`)]);
	const says = (key: string, or: string) => {
		const text = sayOf(sheet.picture, key);
		return text ? bitsSaid(text, hidden) : or;
	};
	const said = (stop: number) =>
		says(keys[stop] ?? '', stop === 0 ? 'What was put in' : (draw.steps[stop - 1]?.label ?? ''));
	const saidYear = (year: number) => says(`year:${String(year)}`, `Year ${String(year + 1)} of the deposit`);
	/** The last step whose day is at or before a place across. */
	const at = (part: number) => xs.reduce((stop, x, i) => (part * 100 >= x ? i + 1 : stop), 0);

	function play(card: HTMLElement): (player: Player) => void {
		return (player) => {
			const wipe = [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }];
			const all = (name: string) => [...card.querySelectorAll<HTMLElement>(name)];
			player.move(card.querySelector<HTMLElement>('.stair-in'), wipe, 360);
			const wait = single ? 90 : Math.min(40, 480 / Math.max(1, draw.steps.length));
			all('.stair-bar').forEach((bar, i) => {
				const off = `${String(8 + i * 2)}px, ${String(-8 - i * 2)}px`;
				const rest = getComputedStyle(bar).transform;
				const own = rest === 'none' ? '' : rest;
				player.move(
					bar,
					[
						{ transform: `translate(${off}) ${own}`, opacity: 0 },
						{ transform: rest, opacity: 1 }
					],
					320,
					{
						delay: 140 + i * wait
					}
				);
			});
			all('.stair-t, .stair-y > *').forEach((words, i) => {
				player.move(words, [{ opacity: 0 }, { opacity: 1 }], 200, { delay: 300 + i * (single ? 90 : 60) });
			});
			player.move(card.querySelector<HTMLElement>('.stair-gone'), wipe, 620);
			const pin = card.querySelector<HTMLElement>('.stair-pin');
			const from = `translateX(${String(-(pin?.offsetLeft ?? 0) / 2)}px)`;
			player.move(pin, [{ transform: from }, { transform: 'none' }], 620);
		};
	}
</script>

<div class="st-box" data-draw={draw.kind}>
	<div
		class={['stair', { single, tried, fine: stairs.flights > 3, late: now > width / 2 }]}
		style:--h="{stairs.height}px"
		{@attach (card: HTMLElement) => arriveOnce(card, play(card))}
	>
		<div class="stair-in" class:on={pic.is('in') || pic.is('whose')} data-part="in">
			<span>
				{#if put}<Money fig={put} /> put in{:else}Put in{/if}
			</span>
			<svg class="stair-cut" viewBox="0 0 16 36" aria-hidden="true">
				<path d="M5 0 L1 9 L7 18 L1 27 L5 36" /><path d="M12 0 L8 9 L14 18 L8 27 L12 36" />
			</svg>
		</div>
		<div class="stair-run">
			<div
				class="stair-pin"
				aria-hidden="true"
				style:left="{now}%"
				style:bottom="{stand}px"
				style:--long="{head - stand}px"
			>
				<b style:--back="{-now}%">
					{#if single || tried}Today{:else}Today <Money fig={sheet.value} />{/if}
				</b><i></i>
			</div>
			{#each draw.steps as s, i (i)}
				{@const own = stairs.own[i] ?? { y: 0, h: 0 }}
				{@const is = stairs.now[i] ?? own}
				<i
					class={['stair-bar', { due: !s.done, on: lit.on[i] }]}
					data-part="step:{i}"
					style:left="{xs[i]}%"
					style:bottom="{own.y}px"
					style:height="{own.h}px"
					style:--y="{own.y - is.y - (lit.up[i] ?? 0)}px"
					style:--k={is.h / own.h}
				></i>
				{#if single}
					<span
						class={['stair-t', { due: !s.done, tight: (xs[i] ?? 0) > 70 }]}
						aria-hidden="true"
						style:--x="{xs[i]}%"
						style:--y="{-(is.y + is.h / 2 + (lit.up[i] ?? 0))}px"
					>
						+<Money fig={tried?.[i]?.added ?? s.added} />
					</span>
				{/if}
			{/each}
			{#if !single && lit.step !== undefined && flag}
				{@const is = stairs.now[lit.step] ?? { y: 0, h: 0 }}
				{#key lit.step}
					<div
						class={['stair-open', { due: !flag.done, out: flagAt > 34 }]}
						aria-hidden="true"
						style:left="{flagAt}%"
						style:bottom="{is.y}px"
						style:height="{Math.max(20, is.h)}px"
					>
						<span>+<Money fig={tried?.[lit.step]?.added ?? flag.added} /></span>
					</div>
				{/key}
			{/if}
			{#if tried}
				<div class="stair-was" aria-hidden="true" style:bottom="{topOf(stairs.own, stairs.foot)}px">
					<span>
						<span class="st-wide"><Money fig={draw.steps.at(-1)?.value ?? sheet.value} /></span> on record
					</span>
				</div>
			{/if}
			{#each dates as d, i (i)}
				<span
					class={[
						'st-lab stair-day',
						{
							on: dateLit(d.step),
							offw: !wide.includes(i) || (flag && Math.abs(d.x - flagAt) < 18),
							offn: !narrow.includes(i) || (flag && Math.abs(d.x - flagAt) < 30),
							offs: !least.includes(i)
						}
					]}
					aria-hidden="true"
					style:left="{d.x}%"
				>
					{#if single}{d.on.d} {d.on.month} <span class="st-wide">{d.on.y}</span>{:else}<span class="st-wide">
							{d.on.d}
						</span>
						{d.on.month}
						{d.on.y}{/if}
				</span>
			{/each}
			{#if flag}
				{@const on = dayAfter(flag.day, 0)}
				<span class="st-lab stair-day on flag" aria-hidden="true" style:--x="{flagAt}%">{on.d} {on.month} {on.y}</span>
			{/if}
			<i class="stair-rail stair-gone" style:width="{now}%"></i>
			{#if now < width}
				<i
					class="stair-rail stair-left"
					class:on={pic.is('days')}
					style:left="calc({now}% + 2px)"
					style:width="calc({width - now}% - 2px)"
				></i>
			{/if}
			<span class="st-lab stair-count" style:left="0">{counted(draw.gone)} <span class="st-wide">days</span> gone</span>
			<span class="st-lab stair-count" style:right="{100 - width}%">
				{counted(Math.max(0, draw.days - draw.gone))} days left
			</span>
			<StepsScrub
				{pic}
				{keys}
				{at}
				label="The deposit, quarter by quarter"
				rest={bitsSaid(sheet.picture?.rest ?? [], hidden)}
				{said}
			/>
		</div>
		{#if lands}
			<div class="stair-land" class:on={pic.is('land')} style:--y="{-(top + raised)}px"><Money fig={lands} /></div>
		{/if}
		{#each years as { year, y, adds, comes } (year)}
			<div class="stair-y" class:on={pic.is(`year:${String(year)}`)} style:--y="{-y}px">
				<span class="stair-yw" class:drop={years.length > 3 || pic.trying}>Year {year + 1}</span>
				{#if tried}{#if comes}<b><Money fig={comes} /></b>{/if}{:else if adds}<b>
						+<Money fig={adds} />
					</b>{/if}
			</div>
			{#if press.apart}
				<Hit
					{pic}
					key="year:{year}"
					label="Year {year + 1} of the deposit"
					style="right:0;width:var(--yr);height:44px;bottom:{press.from + year * 44}px"
				/>
			{/if}
		{/each}
		{#if !press.apart}
			<StepsScrub
				{pic}
				keys={years.map(({ year }) => `year:${String(year)}`)}
				up
				at={yearAt}
				label="The deposit, year by year"
				rest={bitsSaid(sheet.picture?.rest ?? [], hidden)}
				said={saidYear}
				style="inset:auto 0 {press.from}px auto;width:var(--yr);height:{press.room}px"
			/>
		{/if}
	</div>
</div>
