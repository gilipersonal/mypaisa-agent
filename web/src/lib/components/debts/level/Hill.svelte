<script lang="ts">
	// The picture of a loan that does not fall (MA-496, option 1d, picked 29 Dec 2026; docs/design/reviews/MA-496/1d/
	// homeloan): a flat-topped hill from today to the month it is cleared, where it ends in a cliff; the sum not drawn yet as
	// the dashed peak behind it; a light in the paper for each payment; and beyond the cliff, over the water, what the loan is
	// for. Paper mist lies wherever nothing is on record. The range and the island are the parts every page of Debts shares;
	// here is what this page alone lays over them. All of it is hidden from a screen reader but the walker, who is a slider.
	import type { Snippet } from 'svelte';
	import Money from '#lib/components/records/Money.svelte';
	import { lookOf } from '../isle/look.ts';
	import { calm } from '#lib/components/sheets/hands.ts';
	import type { DebtLook, MonthNo, RidgeView } from '../parts.ts';
	import Ridge from '../ridge/Ridge.svelte';
	import Sky from '../sky/Sky.svelte';
	import { laidOf, lampsOf, namedOf, padsOf, plateBy, plateOn, sameLay, wedgeOf, type Hung, type Laid } from './lay.ts';
	import { bank, veil, type Mist } from './mist.ts';
	import { gatheredOf, monthWords, peakOf, yearsOn, type LoanDrawn, type Walk } from './walk.ts';
	import { spoken, thingOf } from './words.ts';

	let {
		drawn,
		look,
		walk,
		hidden,
		wide,
		width,
		height,
		side,
		foot,
		at = $bindable(),
		here = $bindable(),
		walker = true,
		interest = false,
		label,
		valuetext,
		onsettle,
		onhold,
		onpress,
		strip,
		pill
	}: {
		drawn: LoanDrawn;
		look: DebtLook;
		walk: Walk;
		hidden: boolean;
		wide: boolean;
		width: number;
		height: number;
		side: number;
		foot: number;
		/** The month the walk goes to, and the one the walker is in on the way. */
		at: MonthNo;
		here: MonthNo;
		walker?: boolean;
		/** What the wait costs is drawn inside the hill. */
		interest?: boolean;
		label: string;
		valuetext: (month: MonthNo) => string;
		onsettle?: (month: MonthNo) => void;
		onhold?: (held: boolean) => void;
		onpress?: () => void;
		/** The walk's words and buttons, on a card at the picture's foot; a wide page's alone. */
		strip?: Snippet;
		/** A phone's one button over the picture's foot. */
		pill?: Snippet;
	} = $props();

	const ID = 'loan';
	const { draw } = $derived(drawn);
	const paid = $derived(draw.way === 'clear');
	const peak = $derived(hidden ? undefined : peakOf(draw, walk));
	/** It has been cleared, on the walk: its sheet lies flat and its island is let go. */
	const over = $derived(walk.end !== null && here >= walk.end);
	/** Nothing is known of the way it comes down, so mist lies along the path. */
	const veiled = $derived(draw.way === 'level' && draw.toCome === 0 && !hidden);
	/** What was before the picture's first month is on record: then no mist comes in from the left. */
	const past = $derived(walk.first < walk.now && walk.v.some((y) => y > 0));
	/** Each payment made has its notch, as on a loan that repays; the walk of a cleared one is a year at a time or none. */
	const notches = $derived(
		past && !paid
			? walk.t
					.filter((t) => t > walk.first && t <= walk.now)
					.map((t) => ({ id: `n${String(t)}`, t, kind: 'notch' as const, say: '' }))
			: []
	);

	let stripHigh = $state(84);
	const pads = $derived(
		padsOf({
			width,
			height,
			side,
			foot,
			phone: !wide,
			pill: pill !== undefined,
			strip: strip && wide ? stripHigh : 0,
			peak: peak !== undefined,
			ends: walk.end !== null
		})
	);
	/** A home still being built is finished by the time it is yours: its scaffolding is gone once the island hangs free. */
	const RISEN = 1150;
	let built = $state(false);
	$effect(() => {
		const to = over;
		const due = setTimeout(
			() => {
				built = to;
			},
			calm() ? 0 : RISEN
		);
		return () => {
			clearTimeout(due);
		};
	});
	const isles = $derived([
		{
			id: ID,
			...(built ? { ...lookOf({ ...drawn, beingBuilt: false }), nth: look.nth } : look),
			...thingOf(drawn, walk, here),
			end: walk.end
		}
	]);

	/* ---------- what is laid over the range, once it has come to rest ---------- */

	let view = $state.raw<RidgeView | null>(null);
	let laid = $state.raw<Laid>();
	let quiet: ReturnType<typeof setTimeout> | undefined;
	function framed(now: RidgeView, _times: number, man: { month: MonthNo }) {
		here = Math.floor(man.month + 1e-6);
		if (now === view) return;
		view = now;
		const next = laidOf(now, walk, laid);
		clearTimeout(quiet);
		if (sameLay(laid, next)) return;
		// once the paper has stopped moving: a range opens like a book, and the lights would chase it
		quiet = setTimeout(() => {
			laid = next;
		}, 60);
	}
	$effect(() => () => {
		clearTimeout(quiet);
	});
	const mists = $derived.by((): (Mist & { kind: 'near' | 'far' | 'veil' })[] => {
		if (!laid) return [];
		const s = wide ? 26 : 18;
		const { top, ground, xs } = laid;
		const tall = ground - top;
		const from = xs[0] ?? 0;
		const all: (Mist & { kind: 'near' | 'far' | 'veil' })[] = [];
		if (!past && !(paid && tall < s))
			all.push({ ...bank(0, top - s * 0.9, from - (wide ? 8 : 5), tall + s * 0.8, s, 3), kind: 'near' });
		if (walk.end === null) {
			// on a phone a wider one is a white wall
			const w = wide ? (width - side) * 0.3 + side : width * 0.25;
			all.push({ ...bank(width - w, top - s * 1.8, w, tall + s * 2.4, s, 4), kind: 'far' });
		} else if (veiled) {
			const span = (xs.at(-1) ?? from) - from;
			all.push({ ...veil(from + span * 0.22, from + span * 0.86, top + s * 0.5, s * 0.8), kind: 'veil' });
		}
		return all;
	});
	const lamps = $derived(laid && draw.toCome > 0 && !paid ? lampsOf(laid, walk, !wide) : []);
	const years = $derived.by(() => {
		// no year of a loan with no end is named, nor one of a cleared loan whose past is not known
		if (!laid || walk.end === null || (paid && !past)) return [];
		const { xs } = laid;
		const [first, last] = [walk.t[0] ?? 0, walk.t.at(-1) ?? 1];
		const [left, right] = [xs[0] ?? 0, xs.at(-1) ?? 0];
		const x = (m: MonthNo) => left + ((right - left) * (m - first)) / Math.max(1, last - first);
		// the last stands on the land, not in the water
		return yearsOn(walk, x, wide ? 56 : 44, right - 15);
	});

	const gathered = $derived(interest && !hidden ? gatheredOf(draw, walk) : undefined);
	const wedge = $derived(laid && gathered ? wedgeOf(laid, gathered, draw.leftY) : undefined);
	const marked = $derived(namedOf(walk, !wide, laid?.xs));
	/** The chain hangs before the hill's edge on a wide page, so the last sum keeps this far from it. */
	const CHAIN = 18;

	/* ---------- the sum not drawn yet, named at its summit ---------- */

	/** Under this width its words are fewer. */
	const NARROW = 384;
	let plateWide = $state(150);
	let plateHigh = $state(46);
	const gap = $derived.by(() => {
		if (!laid || !peak || draw.leftY <= 0) return undefined;
		const { xs, ground, top } = laid;
		const [first, last] = [xs[walk.now - walk.first] ?? xs[0] ?? 0, xs.at(-1) ?? 0];
		const part = (peak.top - walk.now) / ((walk.end ?? peak.top) - walk.now);
		const summit = { x: first + (last - first) * part, y: ground - (ground - top) / draw.leftY };
		return plateBy(summit, { w: plateWide, h: plateHigh }, { width, phone: !wide, man: { x: first, y: top } });
	});

	/* ---------- what floats there, named over it, clear of the hill ---------- */

	let scene = $state<HTMLElement>();
	let hung = $state.raw<Hung>();
	let nameWide = $state(150);
	let nameHigh = $state(46);
	/** How high the walker stands, whom it does not cover. */
	const MAN = 62;
	/** The sky keeps where its islands are to itself, so the one here is asked once it hangs still. */
	function ask() {
		const box = scene?.getBoundingClientRect();
		const isle = scene?.querySelector('.debt-sky-one > .debt-isle')?.getBoundingClientRect();
		if (!box || !isle || isle.width === 0) return;
		hung = {
			x: isle.left - box.left + isle.width / 2,
			top: isle.top - box.top,
			foot: isle.bottom - box.top,
			wide: isle.width
		};
	}
	// away while it rises or comes down; asked again after, for a new one is made when a home is finished
	const still = $derived(view !== null && width > 0 && height > 0 ? pads : undefined);
	$effect(() => {
		if (!still) return;
		const from = over && !paid ? RISEN - 100 : 200;
		hung = undefined;
		const due = [from, from + 500, from + 1400].map((ms) => setTimeout(ask, ms));
		return () => {
			due.forEach(clearTimeout);
		};
	});
	/** On a phone the sum at the summit stands left of it, and a long name keeps to the room that leaves. */
	const beyond = $derived(gap && !over && gap.side === 'up' ? gap.x + plateWide : 0);
	const named = $derived(
		hung
			? plateOn(
					hung,
					{ w: nameWide, h: nameHigh },
					{
						from: beyond,
						to: width - side,
						floor: (laid?.ground ?? height) - (walker ? MAN : 8)
					},
					over
				)
			: undefined
	);
</script>

<div
	class="dl-scene lvl"
	class:phone={!wide}
	class:over={over && !paid}
	bind:this={scene}
	style:--lvl-side="{side}px"
	style:--lvl-foot="{foot}px"
>
	<div class="lvl-part">
		<Ridge
			t={walk.t}
			sheets={[{ id: ID, tone: look.tone, nth: look.nth, v: walk.v }]}
			now={walk.now}
			bind:at
			ghost={peak && draw.undrawn
				? {
						t: peak.t,
						v: peak.v,
						say: `${spoken([{ fig: draw.undrawn }], false)} not drawn yet`
					}
				: undefined}
			marks={walk.end === null || paid
				? []
				: [
						...notches,
						{
							id: ID,
							t: walk.end,
							kind: 'end',
							tone: look.tone,
							say: `${drawn.title} is cleared, ${drawn.end.label ?? monthWords(walk.end)}`
						}
					]}
			folded={over && !paid ? [ID] : []}
			{hidden}
			{walker}
			pad={pads.ridge}
			roof={pads.roof}
			{label}
			{valuetext}
			{...onsettle && { onsettle }}
			{...onhold && { onhold }}
			onframe={framed}
		/>
	</div>

	<div class="lvl-over" aria-hidden="true">
		{#each mists as m (m.kind)}
			<svg
				class="lvl-mist {m.kind}"
				style:left="{m.x}px"
				style:top="{m.y}px"
				width={m.w + 4}
				height={m.h}
				viewBox="0 0 {m.w + 4} {m.h}"
			>
				<path class="m1" d={m.back} /><path class="m2" d={m.front} />
			</svg>
		{/each}
		{#if laid && lamps.length > 0}
			<div class="lvl-lamps" class:gone={over}>
				{#each lamps as l (l.month)}
					<i
						class:on={l.month <= here}
						style:left="{l.x}px"
						style:top="{l.y}px"
						style:width="{l.w}px"
						style:height="{l.w * 1.5}px"
					></i>
				{/each}
			</div>
		{/if}
		{#if laid}
			{#each years as y (y.year)}
				<span class="lvl-year" style:left="{y.x}px" style:top="{laid.ground + 10}px">{y.year}</span>
			{/each}
		{/if}
		{#if wedge}
			<div
				class="lvl-wedge"
				style:left="{wedge.x}px"
				style:top="{wedge.y}px"
				style:width="{wedge.w}px"
				style:height="{wedge.h}px"
			>
				<svg width={wedge.w} height={wedge.h} viewBox="0 0 {wedge.w} {wedge.h}"><path d={wedge.path} /></svg>
				{#each marked as i, n (i)}
					{@const m = walk.months[i]}
					{@const p = wedge.at(i)}
					{#if m?.interest}
						<span
							class="lvl-by"
							style:left="{p.x - (wide && i === marked.at(-1) ? CHAIN : 0)}px"
							style:bottom="{p.up + 6}px"
							style:--n={n}
						>
							<b><Money fig={m.interest} /></b><span>by {m.label}</span>
						</span>
					{/if}
				{/each}
			</div>
		{/if}
	</div>

	<div class="lvl-part lvl-sky">
		<Sky
			{isles}
			front={ID}
			at={here}
			now={paid ? (walk.t[0] ?? walk.now) : walk.now}
			{view}
			{hidden}
			pad={pads.sky}
			{...onpress && { onpress }}
		/>
	</div>

	{#if gap && draw.undrawn}
		<p
			class="lvl-plate {gap.side}"
			class:gone={over}
			aria-hidden="true"
			bind:offsetWidth={plateWide}
			bind:offsetHeight={plateHigh}
			style:left="{gap.x}px"
			style:top="{gap.y}px"
			style:--tip="{gap.tip}px"
		>
			{#if width < NARROW}
				<b><Money fig={draw.undrawn} /></b><span>not drawn yet</span>
			{:else}
				<b><Money fig={draw.undrawn} /> not drawn yet</b><span>of <Money fig={draw.top} /> sanctioned</span>
			{/if}
		</p>
	{/if}

	{#if named}
		{@const isle = isles[0]}
		<p
			class="lvl-plate isle {named.side}"
			class:own={over}
			aria-hidden="true"
			bind:offsetWidth={nameWide}
			bind:offsetHeight={nameHigh}
			style:left="{named.x}px"
			style:top="{named.y}px"
			style:max-width="{Math.max(120, Math.min(280, width - side - beyond - 12))}px"
			style:--tip="{named.tip}px"
		>
			<b>{isle?.name}</b><span>{isle?.say}</span>
		</p>
	{/if}

	{#if strip && wide}
		<div class="lvl-strip" bind:offsetHeight={stripHigh}>{@render strip()}</div>
	{/if}
	{#if pill && !wide}
		<div class="lvl-pill">{@render pill()}</div>
	{/if}
</div>
