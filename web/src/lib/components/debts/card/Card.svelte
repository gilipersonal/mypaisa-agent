<script module lang="ts">
	import type { Part } from '../loan/picture.ts';
	/** Its figures are the leaves and the tabs. Its events, its details and its files stand under the picture, side by side:
	 * in the card they made it taller than a laptop, or left the page's right half empty. */
	export const beside: readonly Part[] = [];
	export const own: readonly Part[] = ['stats'];
	export const tall = 624;
</script>

<script lang="ts">
	// The credit card's own page (MA-496, 1d): the sea at the foot of the range. A card is not a loan, it has no end, so it
	// has no mountain: it stands on its raft at its mooring, and a statement is a wave as high as what it asks, over its own
	// days. The paper boat rides them, under a finger, the arrow keys or a press; when it is paid the wave goes down, and
	// the next one is dashed until it is in. Every word and amount is in the sheet beside it, so the picture is for the eye.
	import { onMount, untrack } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CountUp from '#lib/components/loading/CountUp.svelte';
	import Money from '#lib/components/records/Money.svelte';
	import RecChip from '#lib/components/records/RecChip.svelte';
	import { calm, frames } from '#lib/components/sheets/hands.ts';
	import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
	// the frame's own styles first, whichever file lands first
	import '#lib/styles/debts-loan.css';
	import '#lib/styles/debts-card.css';
	import Head from '../bits/Head.svelte';
	import type { PictureProps } from '../loan/picture.ts';
	import Boat from './Boat.svelte';
	import { saidOf } from './credit.ts';
	import { dayStyle } from './day.ts';
	import {
		askedAt,
		backOf,
		dayAt,
		dayName,
		flagOf,
		heard,
		holderOf,
		lineOf,
		plateAt,
		stands,
		swellsOf,
		tellAt,
		type Swell
	} from './days.ts';
	import { Parts } from './parts.ts';
	import { marked, placeOf, sinceSigns, waveBox, type Box } from './place.ts';
	import Raft from './Raft.svelte';
	import { boatOf, Sail } from './sail.svelte.ts';
	import Sea from './Sea.svelte';
	import Sky from './Sky.svelte';
	import Told from './Told.svelte';
	import Wave from './Wave.svelte';

	let {
		sheet,
		drawn,
		hidden,
		wide,
		width,
		height,
		side,
		foot,
		at: stood,
		frame,
		onsheet,
		onstands
	}: PictureProps<CardDraw> = $props();

	const draw = $derived(drawn.draw);
	const swells = $derived(swellsOf(draw, drawn.today, hidden));
	// before it is measured it is drawn for a room it may well have, so it is whole from the first
	const at = $derived(
		placeOf(
			{
				width: width || (wide ? 1116 : 390),
				height: height || (wide ? tall : 640),
				side,
				foot,
				top: wide ? 66 : 14
			},
			swells
		)
	);

	const light = dayStyle();
	const parts = new Parts();
	const { part } = parts;
	const sail = untrack(
		() =>
			new Sail({
				swells: () => swells,
				at: () => at,
				parts,
				clock: frames,
				calm,
				settled: () => {
					frame.say(valuetext);
				}
			})
	);
	const front = $derived(Math.min(sail.front, Math.max(0, swells.length - 1)));
	const w = $derived(swells[front]);
	const day = $derived(w ? Math.min(sail.day, w.last) : 0);
	const tell = $derived(tellAt(draw, w, day, front === 0));
	/** Its figures are the leaves and the tabs already, but one an admin may correct keeps its row and its pencil. */
	const pencilled = $derived(sheet.sections.some((s) => s.kind === 'stats' && s.stats.some((f) => f.edit)));
	const valuetext = $derived(heard(draw, w, day, front === 0, hidden));
	const asked = $derived(w && day !== w.rest ? askedAt(draw, w, day) : undefined);
	const owes = $derived(w !== undefined && stands(w, day));
	const boat = $derived(boatOf(at));
	/** What is owed today, or that it is in credit. */
	const now = $derived(saidOf(sheet.value, sheet.valueNote, draw.state === 'credit'));
	/** The boat is at today, its statement paid, and this much has been spent since. */
	const since = $derived(w?.since === true && day === w.rest);
	/** The figure counts up once, as the page is shown, and not again when the boat comes back to today. */
	const counted = { once: false };
	onMount(() => {
		counted.once = true;
	});

	$effect(() => untrack(() => sail.arrive()));
	// drawn again whenever its room or its record changes, and still after that
	$effect(() => {
		const most = at.step > 0 ? swells.length : 0;
		untrack(() => {
			if (sail.front >= most) sail.go(0);
			sail.wake();
		});
	});
	$effect(() => () => {
		sail.stop();
	});
	$effect(() => {
		const id = !w || w.id === 'balance' ? undefined : w.id === 'next' ? 'next' : owes ? 'statement' : 'paid';
		untrack(() => {
			onstands(id ? [id] : []);
		});
	});

	/* ---------- the plates ---------- */
	let asks = $state(120);
	let flagWidth = $state(110);
	let nowWidth = $state(104);
	const flag = $derived(w ? flagOf(draw, w, day) : undefined);
	const x = (each: Swell, place: number) => at.x0 + (each.from + place) * at.step;
	/** What it asks, on the wave. A low wave would leave the boat behind it: then it stands over the boat. */
	const plate = $derived.by(() => {
		// on a small phone it would cover the wave, and the sheet just under it says the same
		if (!w || (at.low && owes)) return undefined;
		const half = asks / 2;
		const card = at.big ? at.card.x + at.card.width + 14 + half + front * at.span * at.step : 0;
		const middle = Math.max(x(w, w.long * (at.low ? 0.5 : 0.4)), card, 8 + half + front * at.span * at.step);
		const high = w.id === 'next' || !owes ? 0 : at.tall * w.high;
		const by = x(w, w.id === 'balance' ? w.long * 0.3 : day);
		const apart = half + boat.width * 0.42;
		const low = at.water - (at.big ? 60 : 54);
		const above = at.water - high - boat.over - 56;
		if (Math.abs(middle - by) >= apart || high >= 60) return { x: middle, y: low };
		// beside the boat, where there is room before the flag; else over it
		if (by + apart + half <= x(w, w.long) + 12) return { x: by + apart, y: low };
		return { x: middle, y: above < 8 ? low : above };
	});
	const signs = $derived(
		w?.since && !at.low ? sinceSigns(at, w, { flag: flagWidth, now: nowWidth }, boat.over) : undefined
	);
	const pole = $derived.by(() => {
		if (!w || !flag || at.low) return undefined;
		const lift = at.big ? 86 : 70;
		if (signs && flag.paid) return { ...signs.flag, top: at.water - lift - 48, lift, under: false };
		const by = x(w, flag.at) + (at.big ? 34 : 26);
		const left = Math.min(by, at.free - 8 - flagWidth + front * at.span * at.step);
		return {
			left,
			top: at.water - lift - 48,
			pole: Math.max(left + 5, Math.min(by, left + flagWidth - 6)),
			lift,
			// the boat on the wave's lip would stand on it
			under: owes && x(w, day + 0.5) + boat.width * 0.45 > left
		};
	});
	const px = (n: number) => `${n.toFixed(2)}px`;
	const box = (b: Box) => `left:${px(b.left)};top:${px(b.top)};width:${px(b.width)};height:${px(b.height)}`;

	/* ---------- the hand ---------- */
	function pick(to: number, place?: number) {
		// the sheet is over the picture that is about to move
		if (!wide && stood === 'full') onsheet('half');
		sail.go(to, place);
		frame.say(valuetext);
	}
	function key(e: KeyboardEvent) {
		if (!w) return;
		const now = sail.springs.goal('day');
		const to = {
			ArrowRight: now + 1,
			ArrowUp: now + 1,
			ArrowLeft: now - 1,
			ArrowDown: now - 1,
			PageUp: now + 7,
			PageDown: now - 7,
			Home: 0,
			End: w.last
		}[e.key];
		if (to === undefined) return;
		e.preventDefault();
		sail.go(front, to);
	}

	interface Hold {
		id: number;
		x: number;
		y: number;
		what: 'day' | 'pan';
		/** It has gone far enough to be a drag. */
		far: boolean;
		trail: { t: number; x: number }[];
	}
	let hold: Hold | undefined;
	let dragged = false;
	/** Across the sky from statement to statement, across the wave and the water from day to day; under 8 px a press. */
	function down(e: PointerEvent & { currentTarget: HTMLElement }) {
		dragged = false;
		const on = e.target as Element;
		const boating = on.closest('.cd-boat') !== null;
		if (e.button !== 0 || hold || (!boating && on.closest('button,a'))) return;
		const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
		const days = (w?.last ?? 0) > 0;
		hold = {
			id: e.pointerId,
			x: e.clientX,
			y: e.clientY,
			what: days && (boating || y > at.water - at.tall - 8) ? 'day' : 'pan',
			far: false,
			trail: [{ t: e.timeStamp, x: e.clientX }]
		};
	}
	function move(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (hold?.id !== e.pointerId) return;
		if (!hold.far) {
			const dx = Math.abs(e.clientX - hold.x);
			if (dx < 8 || dx < Math.abs(e.clientY - hold.y)) return;
			hold.far = true;
			hold.x = e.clientX;
			sail.take(hold.what);
			e.currentTarget.setPointerCapture(e.pointerId);
		}
		hold.trail = [...hold.trail.slice(-5), { t: e.timeStamp, x: e.clientX }];
		sail.drag(e.clientX - hold.x);
	}
	function up(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (hold?.id !== e.pointerId) return;
		const { far, what, trail } = hold;
		hold = undefined;
		if (far) {
			dragged = true;
			const [a, z] = [trail[0], trail.at(-1)];
			const thrown = a && z && z.t - a.t > 4 && e.timeStamp - z.t < 80;
			sail.drop(thrown ? (z.x - a.x) / (z.t - a.t) : 0);
		} else if (e.type === 'pointerup' && what === 'day' && !(e.target as Element).closest('button,.cd-boat')) {
			sail.press(e.clientX - e.currentTarget.getBoundingClientRect().left);
		}
	}
	/** The click that ends a drag is not a press of what is under it. */
	function quiet(e: MouseEvent) {
		if (!dragged || e.detail === 0) return;
		dragged = false;
		e.stopPropagation();
		e.preventDefault();
	}
</script>

{#snippet figure()}
	{#if asked}<Money fig={asked} />{:else}<CountUp fig={now.fig} count={!counted.once}>
			<Money fig={now.fig} />
		</CountUp>{/if}
{/snippet}
{#snippet chips()}
	{#if asked && w?.due !== undefined && w.day}
		<RecChip chip={{ tone: 'neutral', icon: 'calendar', text: `Due ${dayName(dayAt(w, w.due) ?? w.day)}` }} />
	{:else}{@render frame.chips()}{/if}
{/snippet}
{#snippet head()}
	<Head
		over={sheet.over}
		name={sheet.title}
		{figure}
		alt={asked ? undefined : sheet.alt}
		note={asked ? 'to pay' : now.note}
		sub={[{ text: lineOf(draw, w, day) }]}
		{wide}
		{chips}
		act={frame.update}
	/>
{/snippet}
{#snippet body()}
	<Told {draw} {swells} {front} {day} {tell} now={now.fig} uid={frame.uid} onpick={pick} />
	{#if pencilled}{@render frame.stats()}{/if}
	{#if !wide}{@render frame.update()}{/if}
{/snippet}

<!-- the boat is a slider and the plates are buttons: the keyboard has those -->
<div
	class="dl-scene cd-scene"
	class:big={at.big}
	class:low={at.low}
	class:drag={sail.dragging}
	role="group"
	aria-label="The {sheet.title}, on the sea"
	style={light}
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={up}
	onclickcapture={quiet}
>
	<div aria-hidden="true">
		<Sky {at} {part} />
		<div class="cd-strip" {@attach part('strip')}>
			{#each swells as each (each.id)}
				{#if each.id === 'next'}
					<div class="cd-wave" style={box(waveBox(at, each, 0.9))} {@attach part('wave-next')}><Wave is="to" /></div>
				{:else}
					{#if each.id === 'last'}
						<div class="cd-wave" style={box(waveBox(at, each, 1))} {@attach part('wave-was')}><Wave is="was" /></div>
					{/if}
					<div class="cd-wave" style={box(waveBox(at, each))} {@attach part('wave-up')}>
						<Wave is="up" least={each.least === undefined ? undefined : each.least / each.high} />
					</div>
				{/if}
			{/each}
		</div>
	</div>

	{#if w && w.last > 0}
		<div
			class="cd-boat"
			role="slider"
			tabindex="0"
			data-hold
			aria-label="Sail through the days of the statement"
			aria-valuemin="0"
			aria-valuemax={w.last}
			aria-valuenow={day}
			aria-valuetext={valuetext}
			style:width="{boat.width}px"
			onkeydown={key}
			{@attach part('boat')}
		>
			<Boat size={boat.size} />
		</div>
	{:else}
		<div class="cd-boat still" aria-hidden="true" style:width="{boat.width}px" {@attach part('boat')}>
			<Boat size={boat.size} />
		</div>
	{/if}

	<div aria-hidden="true"><Sea {at} {part} /></div>
	{#key sail.landed}
		{#if sail.landed > 0}
			<svg
				class="cd-rings"
				width="200"
				height="40"
				viewBox="-100 -20 200 40"
				style:left="{sail.landedAt - 100}px"
				style:top="{at.water - 12}px"
				aria-hidden="true"
			>
				<ellipse rx="92" ry="13" />
				<ellipse rx="92" ry="13" />
			</svg>
		{/if}
	{/key}

	<div class="cd-rail" style:top="{at.water}px" aria-hidden="true" {@attach part('rail')}>
		{#each swells as each, i (each.id)}
			{#if each.last > 0}
				{#each marked(at, each) as m (m.day)}
					<i
						class:to={each.id === 'next'}
						class:big={m.big}
						class:done={i === front && m.day <= day}
						style:left="{x(each, m.day)}px"
					></i>
				{/each}
			{/if}
		{/each}
		{#if w && w.id !== 'balance'}<b class="cd-pill" {@attach part('pill')}>{plateAt(w, day)}</b>{/if}
	</div>

	<Raft
		{at}
		{part}
		name={sheet.title}
		who={holderOf(drawn.who)}
		back={backOf(sheet, drawn.end.say, hidden)}
		over={sail.turned}
		onturn={() => {
			sail.turn();
		}}
		onlean={(to: { x: number; y: number } | undefined) => {
			sail.lean(to);
		}}
	/>

	<div class="cd-tags" {@attach part('tags')}>
		{#if w}
			{#key w.id}
				{#if plate}
					<button
						type="button"
						class="cd-plate on"
						style:left="{plate.x}px"
						style:top="{plate.y}px"
						bind:clientWidth={asks}
						onclick={() => {
							pick(front, w.id === 'balance' ? undefined : 0);
						}}
					>
						{#if w.id === 'last' && draw.statement}
							<b>
								<Money
									fig={draw.state === 'part' && owes ? (draw.statement.left ?? draw.statement.fig) : draw.statement.fig}
								/>
							</b>
							<span>
								{#if draw.state === 'part' && owes}left of <Money fig={draw.statement.fig} />{:else}came {dayName(
										draw.statement.day
									)}{/if}
							</span>
						{:else if w.id === 'balance'}
							<b><Money fig={now.fig} /></b><span>{now.note}</span>
						{:else}
							<b>{w.late ? 'Not in yet' : 'To come'}</b><span>{w.day ? dayName(w.day) : ''}</span>
						{/if}
					</button>
				{/if}
			{/key}
			{#if signs && since}
				<!-- it is where the boat stands already, so it is no button -->
				<p
					class="cd-plate on is-now"
					style:left="{signs.now.x}px"
					style:top="{signs.now.top}px"
					bind:clientWidth={nowWidth}
				>
					<b><Money fig={now.fig} /></b><span>spent since</span>
				</p>
			{/if}
			{#if flag && pole}
				<i
					class="cd-pole"
					class:mute={pole.under || flag.loose}
					style:left="{pole.pole}px"
					style:top="{at.water - pole.lift}px"
					style:height="{pole.lift + 8}px"
				></i>
				<button
					type="button"
					class="cd-plate"
					class:mute={pole.under}
					style:left="{pole.left}px"
					style:top="{pole.top}px"
					bind:offsetWidth={flagWidth}
					onclick={() => {
						pick(front, flag.paid ? (w.falls ?? w.rest) : w.due);
					}}
				>
					{#if flag.paid && at.big}<span class="cd-tick" aria-hidden="true"><Check /></span>{/if}
					<span>
						<b>{flag.head}</b>{#if flag.foot}<span>{flag.foot}</span>{/if}
					</span>
				</button>
			{/if}
		{/if}
	</div>

	{#if swells.length > 1 && !at.low}
		<div class="cd-turn" style:--turn="{at.turn}px" style:--side="{side}px">
			{#each [{ by: -1, label: 'The statement before' }, { by: 1, label: 'The next statement' }] as go (go.by)}
				<button
					type="button"
					class="cd-go"
					aria-label={go.label}
					aria-disabled={swells[front + go.by] === undefined}
					onclick={() => {
						if (swells[front + go.by]) pick(front + go.by);
					}}
				>
					{#if go.by < 0}<ChevronLeft />{:else}<ChevronRight />{/if}
				</button>
			{/each}
		</div>
	{/if}
	<!-- it would lie on the raft where the picture is short -->
	{#if at.big && at.height >= 520 && w && w.id !== 'balance'}
		<p class="cd-key" style:--side="{side}px">
			{hidden
				? 'While amounts are hidden, the wave’s height says nothing.'
				: 'A wave is as high as its statement. Drag the boat through its days.'}
		</p>
	{/if}
</div>
{@render frame.stand({
	label: sheet.title,
	head,
	body,
	...(swells.length > 1 && {
		onswipe: (by: 1 | -1) => {
			if (swells[front + by]) pick(front + by);
		}
	})
})}
