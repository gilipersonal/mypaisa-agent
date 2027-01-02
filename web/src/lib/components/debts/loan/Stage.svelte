<script lang="ts">
	// The island a debt's page turns (MA-505, d2, as the design round drew it; docs/design/reviews/MA-505/d2/): the sky with
	// what is left as a range on its horizon, the island itself, the ruler of dates along the edge of the ground, and the
	// words of the place it is at, with the figure large. On a laptop the words stand beside it; on a phone they stand over
	// it and the rest of the page is in the sheet at its foot. What it says is its story's (`story.ts`); it knows places,
	// parts and presses, and nothing of loans.
	import { tick, untrack, type Snippet } from 'svelte';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Layers from '@lucide/svelte/icons/layers';
	import Maximize from '@lucide/svelte/icons/maximize-2';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Bits from '#lib/components/records/Bits.svelte';
	import Money from '#lib/components/records/Money.svelte';
	import { calm } from '#lib/components/sheets/hands.ts';
	import { formatMoney } from '#lib/formatting/money.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import Plates from '../../through/Plates.svelte';
	import Reel from '../../through/Reel.svelte';
	import Ruler from '../../through/Ruler.svelte';
	import Scene from '../../through/Scene.svelte';
	import Sky from '../../through/Sky.svelte';
	import { measured } from '../../through/sizes.ts';
	import { seasonOf, skyHour } from '../../through/sky.ts';
	import type { Box, PartPlate, Through } from '../../through/types.ts';
	import { spoken } from '../card/days.ts';
	import Split from '../bits/Split.svelte';
	import { holdOf, type HoldPart } from '../hold/subject.ts';
	import type { DebtDrawn } from '#lib/wealth/debt-drawn.ts';
	import type { Known } from '../known.ts';
	import { heir, isLost, madeAgain, openerOf, tellerOf } from './hand.ts';
	import Range from './Range.svelte';
	import { mostFrom } from './range.ts';
	import { figOf, groundOf, overOf, padOf, payFigOf, rangeUnder, SHORT_FIG, SHORT_NEAR } from './room.ts';
	import { mainAt, type Act, type Move, type Pair, type Story } from './story.ts';

	let {
		story,
		drawn,
		known,
		form,
		hidden,
		title,
		whose,
		back,
		phone,
		beside,
		height,
		covered,
		chips,
		buttons,
		act,
		sheet,
		onrings,
		onsay,
		onlow
	}: {
		story: Story;
		/** The drawing as the api sent it: the island hides its own sizes. */
		drawn: DebtDrawn;
		/** What its record says of it, the same object while that stays so. */
		known: Known;
		/** The word of its picture on Debts, for a record that names none. */
		form: string | undefined;
		hidden: boolean;
		title: string;
		whose: string;
		back: { href: '/assets' | '/debts'; label: string };
		phone: boolean;
		/** The words stand beside the island, not over it. */
		beside: boolean;
		height: number;
		/** A phone's sheet stands higher than its first line. */
		covered: boolean;
		chips: Snippet;
		/** Update and Ask. */
		buttons: Snippet;
		/** A press that is the page's own: every payment, a figure to fill, the chat. */
		act: Snippet<[Act, boolean]>;
		/** A phone's sheet, with what of the picture's words belongs in it. */
		sheet: Snippet<[Snippet]>;
		onrings: (ids: readonly string[]) => void;
		onsay: (words: string) => void;
		/** The picture is about to move and must be seen. */
		onlow: () => void;
	} = $props();

	/** `hidden` is the scene's own business: the same island is drawn level. */
	const subject = $derived(holdOf(drawn, { hidden: false, form, known }));
	let through = $state.raw<Through<HoldPart> | null>(null);

	/* ---------- where it is ---------- */

	const normal = (place: number): number => story.side?.(place) ?? Math.max(0, Math.min(story.last, Math.round(place)));
	let pos = $state(untrack(() => story.now));
	let near = $state.raw<HoldPart | null>(null);
	/** The months fly past: only the figure and its month are told. */
	let fast = $state(false);
	let rested = $state(true);
	let light = $state(0.12);
	const at = $derived(normal(pos));
	let season = $state(untrack(() => seasonOf(story.month(story.now))));

	const tale = $derived((near === null ? null : story.near(near, at)) ?? story.at(at));
	const close = $derived(near !== null && story.near(near, at) !== null);
	const line = $derived((phone ? tale.short : undefined) ?? tale.line ?? []);

	/** So many places a second are too many to read. */
	const FLYING = 16;
	let last = { t: 0, p: 0 };
	function moved(place: number): void {
		const now = performance.now();
		const speed = now > last.t ? (Math.abs(place - last.p) / (now - last.t)) * 1000 : 0;
		last = { t: now, p: place };
		pos = place;
		rested = false;
		fast = !story.side && speed > FLYING && !calm();
		if (!fast) season = seasonOf(story.month(normal(place)));
	}
	const keyOf = (): string => `${String(at)} ${near ?? ''}`;
	const isNews = tellerOf(untrack(keyOf));
	function settled(place: number): void {
		pos = place;
		fast = false;
		rested = true;
		season = seasonOf(story.month(normal(place)));
		// what was near is not there at this place
		if (near !== null && !close) leave(true);
		grown();
		tell();
	}
	/** What stands there is read out once, when it has come to rest; not on the way, nor as the page opens. */
	function tell(): void {
		if (!isNews(keyOf())) return;
		const fig = tale.fig
			? spoken(
					[tale.fig].map((f) => ({ fig: f })),
					hidden
				)
			: (tale.text ?? '');
		onsay(`${tale.name}. ${fig}. ${spoken(tale.line ?? [], hidden)}`);
	}
	$effect(() => {
		onrings(story.rings(at, near));
	});
	$effect(() => {
		const engine = through;
		if (!engine) return;
		// a record that was read again is another island, which may have taken the place of one on its way here
		untrack(() => {
			pos = engine.here;
			fast = false;
			rested = engine.here === engine.to;
		});
		const offs = [
			engine.on('move', moved),
			engine.on('stop', settled),
			engine.on('grab', () => {
				if (near !== null && near !== 'pay') leave(true);
			}),
			engine.on('part', pressed),
			engine.on('frame', () => {
				if (story.still) light = engine.hour;
			})
		];
		return () => {
			for (const off of offs) off();
		};
	});

	/* ---------- where a press goes ---------- */

	/** A card is turned on, never back: the next place that shows that side. */
	function placeFor(place: number): number {
		if (!story.side || !through) return place;
		const now = Math.round(through.to);
		return story.side(now) === place ? now : now + 1;
	}
	function go(place: number, ms = 620): void {
		void through?.go(placeFor(place), ms);
	}
	/** What led near to a part, and where the same one is found once it is made again. */
	let opener: HTMLElement | undefined;
	/** The button under the last press: Safari gives none the focus when it is tapped. */
	let button: HTMLElement | undefined;
	let again = '';
	let away = $state<HTMLButtonElement>();
	let stage = $state<HTMLElement>();

	function approach(part: HoldPart): void {
		if (story.near(part, at) === null) return;
		if (near === null) {
			opener = openerOf(button, document.activeElement as HTMLElement | null, stage);
			again = madeAgain(opener);
		}
		near = part;
		// the payment in hand may be another month's, and the island turns to the month its words are of
		const to = story.lies?.(part, at) ?? at;
		const there = to === at;
		if (!there) go(to);
		onlow();
		void tick().then(() => {
			fitted();
			// on its way it is told once it is there
			if (there) tell();
			away?.focus({ preventScroll: true });
		});
	}
	/** `quiet`: something else has the reader's hand, so nothing is said and the focus stays. */
	function leave(quiet = false): void {
		if (near === null) return;
		near = null;
		left(quiet);
	}
	function left(quiet = false): void {
		void tick().then(() => {
			fitted();
			if (quiet) return;
			tell();
			if (lost()) focused(opener, again === '' ? null : named(again));
		});
	}

	/* ---------- where the focus is, once what had it has gone ---------- */

	const named = (one: string): HTMLElement | null => stage?.querySelector<HTMLElement>(one) ?? null;
	const lost = (): boolean => isLost(document.activeElement, stage);
	/** To one of these that is still there, else to the ruler, or to the labels of an island that is turned to no other place. */
	function focused(...first: readonly (HTMLElement | null | undefined)[]): void {
		heir([...first, named('[role="slider"]'), named('[data-plate]')])?.focus({ preventScroll: true });
	}
	export function turnTo(move: Move): void {
		onlow();
		if (move === 'turn') {
			leave(true);
			if (through) void through.go(Math.round(through.to) + 1, 620);
		} else if ('near' in move) approach(move.near);
		else {
			leave(true);
			go(move.place);
		}
	}
	function pressed(part: HoldPart | null): void {
		const move = part === null ? null : story.press(part);
		if (move) turnTo(move);
		else if (part !== null && story.near(part, at)) approach(part);
		else leave();
	}
	const step = (by: 1 | -1): number | null => story.step(at, by, near);
	export function sweep(by: 1 | -1): void {
		const to = step(by);
		if (to !== null) turnStep(to);
	}
	function turnStep(to: number): void {
		if (near !== 'pay') leave(true);
		go(to, near === 'pay' ? 380 : 620);
	}

	/* ---------- the ruler ---------- */

	const dates = $derived(story.dates);
	const pad = $derived(phone ? 72 : 96);
	/** A key that means a side of a card, and not a day along the ruler. */
	function keyed(e: KeyboardEvent): void {
		const to = e.altKey || e.ctrlKey || e.metaKey ? undefined : dates.key?.(e.key);
		if (to === undefined || to === null) return;
		e.preventDefault();
		e.stopPropagation();
		turnTo({ place: to });
	}
	function ruled(to: number, ms: number): void {
		leave(true);
		onlow();
		if (!through) return;
		const place = dates.back(to);
		if (!story.side) {
			if (ms === 0) through.track(place);
			else void through.go(place, ms);
		} else if (story.side(through.to) !== place) go(place, ms || 420);
	}
	/** It is always where the island is. Two sides of a card may lie on one day, so what is said is the one in hand. */
	const valued = (): string => {
		const one = story.at(at);
		return `${one.name}, ${one.fig ? spoken([{ fig: one.fig }], hidden) : (one.text ?? '')}`;
	};
	/** The same measure as the ruler's own, for the range over it. */
	const x = (place: number): number => {
		const [from, to] = [dates.from ?? 0, Math.max(dates.to ?? dates.max, dates.today)];
		return pad + ((width - 2 * pad) * (place - from)) / Math.max(1, to - from);
	};

	/* ---------- the room each part has ---------- */

	let width = $state(0);
	let tellBox = $state<HTMLElement>();
	let wordBox = $state<HTMLElement>();
	let dialBox = $state<HTMLElement>();
	let probe = $state<HTMLElement>();
	let wide = $state(0);
	/** Where the words begin, and where they end: kept while a walk goes on, so that the island stands still under them. */
	let words = $state.raw({ left: 0, foot: 0, box: { l: 0, t: 0, r: 0, b: 0 } });
	const large = $derived(figOf({ phone, beside, still: story.still, width, wide }));
	const ground = $derived(groundOf({ phone, width, height, fig: large, ranged: story.range !== null }));
	/** Where the words stand beside the island the range goes on under them, and never up to their buttons. */
	const range = $derived(
		beside && story.range && words.left > 0
			? rangeUnder({
					most: ground.range,
					shore: height - ground.ground + 2,
					foot: words.foot,
					left: mostFrom(story.range, x, words.left)
				})
			: ground.range
	);
	const packed = $derived(beside && close && near === 'pay');
	const fig = $derived(
		packed
			? payFigOf({ height, ground: ground.ground, large })
			: ground.short
				? Math.min(close ? SHORT_NEAR : SHORT_FIG, large)
				: large
	);
	/** As today's labels have it, so that it stays where it is while the months go by. */
	const aside = $derived.by(() => {
		const first = ground.short ? story.plates(story.now).filter((p) => p.first) : [];
		return first.length > 0 && first.every((p) => p.side === 'left');
	});
	const clear = $derived(
		padOf({
			phone,
			beside,
			width,
			left: words.left,
			words: words.foot,
			ground: ground.ground,
			near: close,
			hangs: drawn.draw.kind === 'loan',
			aside
		})
	);

	function fitted(): void {
		if (!stage || !tellBox || !wordBox) return;
		const own = stage.getBoundingClientRect();
		// on a phone the facts under the words are in the sheet
		const box = (phone ? wordBox : tellBox).getBoundingClientRect();
		const now = { l: box.left - own.left, t: box.top - own.top, r: box.right - own.left, b: box.bottom - own.top };
		const foot = Math.round(now.b);
		const start = tellBox.offsetLeft;
		if (foot === words.foot && start === words.left) return;
		words = { left: start, foot, box: now };
	}
	/** Words longer than any before them: the island goes down for them, and stays. */
	function grown(): void {
		const box = phone ? wordBox : tellBox;
		if (beside || !stage || !box) return;
		if (box.getBoundingClientRect().bottom - stage.getBoundingClientRect().top > words.foot + 3) fitted();
	}
	$effect(() => {
		if (!stage || !probe) return;
		const [own, long] = [stage, probe];
		return measured([own, long], () => {
			width = own.clientWidth;
			wide = long.offsetWidth / 100;
			void tick().then(fitted);
		});
	});
	$effect(() => {
		const shape = [fig, hidden, phone, beside];
		if (shape.length) void tick().then(fitted);
	});

	const printed = (one: Fig): string =>
		hidden
			? maskedMoney(one.amount, one.currency, true)
			: formatMoney(one.amount, one.currency, { whole: !/\.\d*[1-9]/.test(one.amount) });

	/** What no label may lie on. */
	function kept(): Box[] {
		if (!stage) return [];
		const own = stage.getBoundingClientRect();
		const over = [tellBox, dialBox, ...stage.querySelectorAll<HTMLElement>('[data-keep]')].flatMap((node) => {
			if (!node) return [];
			const box = node.getBoundingClientRect();
			if (box.width === 0 || box.height === 0) return [];
			return [{ l: box.left - own.left, t: box.top - own.top, r: box.right - own.left, b: box.bottom - own.top }];
		});
		return [...over, { l: 0, t: height - ground.ground, r: width, b: height }];
	}
	const plates = $derived(
		story
			.plates(at)
			.filter((p) => (beside || !p.roomy) && (p.first === true || !ground.short))
			.map((p): PartPlate<HoldPart> => ({
				id: p.id,
				part: p.part,
				text: p.text,
				...(p.fig && { fig: p.fig }),
				...(p.sub !== undefined && !ground.short && { sub: p.sub }),
				side: p.side,
				above: true,
				say: p.say,
				go: () => {
					turnTo(p.go);
				}
			}))
	);

	// a label, and what may be done with the part gone near to, go with the place they belong to
	$effect.pre(() => {
		const shown = [plates, tale, close];
		const had = document.activeElement;
		if (shown.length === 0 || lost()) return;
		void tick().then(() => {
			if (had?.isConnected === false && lost()) focused();
		});
	});
	/* ---------- the way out ---------- */

	let leaving = $state(false);
	async function out(e: MouseEvent): Promise<void> {
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || calm()) return;
		e.preventDefault();
		leaving = true;
		await new Promise((done) => setTimeout(done, 380));
		await goto(resolve(back.href));
	}
	const main = $derived(mainAt(story, at));
	const off = $derived(beside ? words.left * 0.5 + 200 : 0);
</script>

<svelte:document
	onclickcapture={(e: MouseEvent) => {
		button = e.target instanceof Element ? (e.target.closest<HTMLElement>('button') ?? undefined) : undefined;
	}}
/>

{#snippet pair(p: Pair)}
	<div class="dh-pair" class:has={p.bed}>
		{#if p.bed}<i class="dl-bed {p.bed}" aria-hidden="true"></i>{/if}
		<dt>{p.label}</dt>
		<dd>
			<b>
				{#if p.fig}<Money fig={p.fig} />{:else}{p.text ?? ''}{/if}
			</b>
			{#if p.note}<span>{p.note}</span>{/if}
		</dd>
	</div>
{/snippet}

{#snippet pairs()}
	{#if tale.pairs && tale.pairs.length > 0}
		<dl class="dh-pairs">
			{#each tale.pairs as p (p.label)}{@render pair(p)}{/each}
		</dl>
	{/if}
{/snippet}

{#snippet one(a: Act, main: boolean)}
	{#if a.does === 'move'}
		<button
			type="button"
			class="dl-btn"
			class:field={main}
			aria-label={a.say}
			onclick={() => {
				turnTo(a.move);
			}}
		>
			{#if typeof a.move === 'object' && 'near' in a.move}<Layers class="lc" aria-hidden="true" />{/if}{a.text}
		</button>
	{:else}{@render act(a, main)}{/if}
{/snippet}

<!-- what belongs to the part gone near to: what it is made of, and what may be done with it -->
{#snippet made()}
	{#each tale.sums ?? [] as sum (sum.label)}<Split {...sum} bar={!hidden} />{/each}
{/snippet}
{#snippet bar()}
	{@const parts = (tale.pairs ?? []).filter((p) => p.bed && p.y)}
	{#if !hidden && parts.length > 1}
		<div class="dl-bar" aria-hidden="true">
			{#each parts as p (p.label)}<i class="dl-bed {p.bed}" style:flex-grow={p.y}></i>{/each}
		</div>
	{/if}
{/snippet}
{#snippet its()}
	{#if tale.acts && tale.acts.length > 0}
		<div class="dh-acts">
			{#each tale.acts as a, i (a.text)}{@render one(a, i === 0)}{/each}
		</div>
	{/if}
{/snippet}

{#snippet acts()}
	<div class="dh-acts">
		{#if main}{@render one(main, true)}{/if}
		{@render buttons()}
	</div>
{/snippet}

<!-- in a phone's sheet, first: today's facts, and what may be done; a small one's holds what may be done near to a part,
     whose words would else lie over the ruler and its arrows -->
{#snippet first()}
	{#if close}{@render made()}{#if ground.short}{@render its()}{/if}{:else}{@render pairs()}{/if}
	{@render acts()}
	<div class="dl-chips">{@render chips()}</div>
{/snippet}

<div
	class="dh-stage"
	class:phone
	class:beside
	class:short={ground.short}
	class:is-near={close}
	class:packed
	class:is-fast={fast}
	class:is-out={leaving}
	style:height="{height}px"
	style:--fig="{fig}px"
	style:--dh-aside="{off}px"
	style:--dh-over="{overOf(width)}px"
	bind:this={stage}
>
	<Sky
		hour={story.still ? skyHour(light) : story.hour(pos)}
		{season}
		along={story.last > 0 && !story.side ? Math.max(0, Math.min(1, pos / story.last)) : 0}
		ground={ground.ground}
		{beside}
		words={beside ? [{ l: words.left, t: 0, r: width, b: height }] : [words.box]}
	>
		{#snippet horizon(view)}
			<Range {view} fall={story.range} tall={range} at={dates.on(pos)} {x} />
		{/snippet}
		<div class="dh-scene">
			<Scene
				{subject}
				label="{title}: the island that is {story.noun}. Its words{story.still
					? ''
					: ' and the ruler of dates'} say everything in it."
				{hidden}
				pad={clear}
				lit={near === null ? null : [near]}
				bind:near={
					() => near,
					(to: HoldPart | null) => {
						near = to;
					}
				}
				onleave={left}
				arrive
				onready={(made: Through<HoldPart> | null) => {
					through = made;
				}}
			>
				<Plates items={plates} {through} keep={kept} hide={close || leaving || (covered && ground.short)} />
			</Scene>
		</div>
	</Sky>

	<div
		class="dh-dial"
		style:top="{height - ground.ground + 1}px"
		role="presentation"
		inert={story.still}
		onkeydowncapture={keyed}
		bind:this={dialBox}
	>
		<Ruler
			max={dates.max}
			at={dates.on(pos)}
			today={dates.today}
			marks={dates.marks}
			label={dates.label}
			valuetext={valued}
			jump={dates.jump}
			onmove={ruled}
			{pad}
			roomy={!phone}
			{...dates.from === undefined ? {} : { from: dates.from }}
			{...dates.to === undefined ? {} : { to: dates.to }}
			{...dates.blank ? { blank: true } : {}}
		/>
		{#if !story.still && !story.side}
			<div data-testid={TestIDs.debtStops}>
				{#each [-1, 1] as const as by (by)}
					{@const to = step(by)}
					<button
						type="button"
						class="dh-turn"
						class:on={by === 1}
						aria-disabled={to === null}
						aria-label={to === null
							? by === 1
								? 'This is the end'
								: 'This is the start'
							: `${by === 1 ? 'On to' : 'Back to'} ${near === 'pay' ? (story.near('pay', to)?.name ?? '') : story.at(to).name}`}
						onclick={() => {
							if (to !== null) turnStep(to);
						}}
					>
						{#if by === 1}<ChevronRight class="lc" aria-hidden="true" />{:else}<ChevronLeft
								class="lc"
								aria-hidden="true"
							/>{/if}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	{#if !phone}
		<a class="dl-back" data-keep href={resolve(back.href)} onclick={out}>
			<ChevronLeft class="lc" aria-hidden="true" />{back.label}
		</a>
	{/if}

	<div class="dh-tell" bind:this={tellBox}>
		<i class="dh-paper" aria-hidden="true"></i>
		{#if !phone}
			<!-- the page's own heading says both to a screen reader -->
			<div class="dh-who" aria-hidden="true">
				<p>{whose}</p>
				<p class="dh-title">{title}</p>
			</div>
		{/if}
		<div class="dh-words" bind:this={wordBox}>
			<p class="dh-sum">
				{#if tale.fig}<Reel fig={tale.fig} still={fast} {rested} live={false} />{:else}<Reel
						text={tale.text ?? ''}
						{rested}
						live={false}
					/>{/if}
			</p>
			<div class="dh-when">
				<h3>{tale.name}</h3>
				{#if close}
					<button
						type="button"
						class="dh-home"
						aria-label="Back to all of it"
						bind:this={away}
						onclick={() => {
							leave();
						}}
					>
						<Maximize class="lc" aria-hidden="true" /><span>All of it</span>
					</button>
				{:else if at !== story.now}
					<button
						type="button"
						class="dh-home"
						aria-label="Back to today"
						onclick={() => {
							turnTo({ place: story.now });
							focused();
						}}
					>
						<CalendarCheck class="lc" aria-hidden="true" /><span>Today</span>
					</button>
				{/if}
			</div>
			{#if line.length > 0}<p class="dh-line"><Bits bits={line} /></p>{/if}
			{#if close && phone}{@render pairs()}{@render bar()}{#if !ground.short}{@render its()}{/if}{/if}
		</div>
		{#if !phone}
			<div class="dh-rest">
				{@render pairs()}
				{#if close}{@render made()}{@render its()}{:else}
					<div class="dl-chips">{@render chips()}</div>
					{@render acts()}
				{/if}
			</div>
		{/if}
	</div>
	<span class="dh-probe" aria-hidden="true" bind:this={probe}>{printed(story.longest)}</span>
</div>
{#if phone}{@render sheet(first)}{/if}
