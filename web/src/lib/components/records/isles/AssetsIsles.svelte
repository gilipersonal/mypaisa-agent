<script lang="ts">
	// Assets as the turning islands (MA-497, option 3a, picked 29 Dec 2026; docs/design/reviews/MA-497/3a/assets.*): one
	// island fills the sky with its records standing on it, a swipe, the arrows or the row of five turn to the next, a
	// press goes near to a record and back again. What is in front is said in words on one card: beside the picture on a
	// wide page, on a phone the sheet that stands at its foot. Under the picture, or behind the sheet's rows, is the rest
	// of the page: How it got here, Needs a look, Maturing next and how each XIRR is worked out. Every figure is the
	// document's. A record's own page (MA-489) takes the whole page; this stays, hidden, and turns to that record, so
	// coming back finds its island and it.
	import { onDestroy, tick, untrack } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/chevron-left';
	import ArrowRight from '@lucide/svelte/icons/chevron-right';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Clock from '@lucide/svelte/icons/clock';
	import Layers from '@lucide/svelte/icons/layers';
	import SquareFunction from '@lucide/svelte/icons/square-function';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Islands from '#lib/components/isles/Islands.svelte';
	import Picker from '#lib/components/isles/Picker.svelte';
	import Plates from '#lib/components/isles/Plates.svelte';
	import CountUp from '#lib/components/loading/CountUp.svelte';
	import { moved } from '#lib/components/loading/moved.ts';
	import Over from '#lib/components/sheets/Over.svelte';
	import Stand from '#lib/components/sheets/Stand.svelte';
	import { CARD_FROM, type Height } from '#lib/components/sheets/drag.ts';
	import { assetsSource } from '#lib/components/search/assets.ts';
	import Finder from '#lib/components/search/Finder.svelte';
	import type { FindType } from '#lib/components/search/types.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { londonWall } from '#lib/stub/clock.ts';
	import '#lib/styles/isles.css';
	import '#lib/styles/isles-assets.css';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import type { KindId, LookRow } from '#lib/wealth/records.ts';
	import type { Pick, Spot } from '#lib/world/types.ts';
	import Lit from '../change/Lit.svelte';
	import DatedList from '../DatedList.svelte';
	import { assetsView } from '../filters.svelte.ts';
	import MethodsCard from '../MethodsCard.svelte';
	import Bits from '../Bits.svelte';
	import Money from '../Money.svelte';
	import RecIcon from '../RecIcon.svelte';
	import TagKey from '../tags/TagKey.svelte';
	import type { TagView } from '../tags/view.svelte.ts';
	import Words from '../Words.svelte';
	import { fits, inPage, type Asked } from './find.ts';
	import { Front, type IslesPage } from './front.svelte.ts';
	import Head from './Head.svelte';
	import KindBody from './KindBody.svelte';
	import Looks from './Looks.svelte';
	import MadeOf from './MadeOf.svelte';
	import { barsOf, coversOf, platesOf, type Sizes } from './over.ts';
	import Reach from './Reach.svelte';
	import RecordBody from './RecordBody.svelte';
	import TrailIsles from './TrailIsles.svelte';

	let {
		page,
		tags,
		id,
		kind
	}: {
		page: IslesPage;
		tags: TagView;
		/** The record whose own page is open, while this waits behind it. */
		id?: string | undefined;
		/** The kind the address names: its island is the one near. */
		kind?: string | undefined;
	} = $props();

	const uid = $props.id();
	const privacy = usePrivacy();
	const width = new PageWidth();
	const main = () => document.getElementById('main');
	$effect(() => width.follow(main()));
	const phone = $derived(width.width < CARD_FROM);
	/** Beside the picture, on a page with one column under it (isles-assets.css has the same width). */
	const narrow = $derived(!phone && width.width <= 1040);

	const isleOf = (name: string | undefined): KindId | undefined => page.isles.kinds.find((k) => k.id === name)?.id;
	// the chat's Portfolio card leads to a kind by naming it here; it is asked once
	const front = untrack(() => {
		const chat = isleOf(assetsView.open);
		assetsView.open = undefined;
		const made = new Front(() => page, tags, isleOf(kind) ?? chat);
		if (id !== undefined) made.near(id);
		return made;
	});
	onDestroy(() => {
		front.leave();
	});

	const isle = $derived(front.isle);
	const rec = $derived(front.rec);
	const hero = $derived(page.summary.hero);
	const look = $derived(page.summary.look ?? []);
	const due = $derived(page.summary.maturing.rows);
	const rose = $derived.by(() => {
		if (!page.change) return undefined;
		const { words: _words, ...change } = page.change;
		return change;
	});

	/* ---------- what is told, and what follows ---------- */

	/** Does it when what it is asked after changes; what it reads on the way is no reason to do it again. */
	function whenever(changes: () => unknown, act: () => void) {
		$effect(() => {
			changes();
			untrack(act);
		});
	}

	whenever(
		() => kind,
		() => {
			const to = isleOf(kind);
			if (to && to !== front.isle?.id) front.go(to);
		}
	);
	whenever(
		() => id,
		() => {
			if (id !== undefined) front.near(id);
		}
	);
	// a word kept to from the key, a tag or the three parts; another view of the household
	whenever(
		() => [tags.chosen, page],
		() => {
			if (front.thing !== null && !front.rec) front.back();
			front.settle();
		}
	);
	// the ring with no names on it is no place to be left: from further away it comes near again
	$effect(() => {
		if (front.level === 0) front.level = 1;
	});
	/** How often the picture has come to rest: a label's place on its record is asked for again each time. */
	let rested = $state(0);
	const nowhere = () => null;
	let islands = $state<
		| { order: (kind: KindId) => readonly string[]; place: (id: string) => { x: number; y: number; w: number } | null }
		| undefined
	>();
	/** The records in front as a swipe meets them, so the arrows go the same way. They stand in no other order until the
	 * picture is built again, and it comes to rest after that. */
	const along = () => (rested && isle ? (islands?.order(isle.id) ?? []) : []);
	/** Another island than the address names has come to rest: the address says so no longer. */
	function settled() {
		rested += 1;
		if (kind && id === undefined && isleOf(kind) && isle && isle.id !== kind)
			void goto(resolve('/assets'), { replace: true, reset: false });
	}

	/* ---------- going ---------- */

	let height = $state<Height>('low');
	let card: HTMLElement | undefined = $state();
	let line: HTMLElement | undefined = $state();

	/** The keyboard's place follows what it was on: into the record it opened, or back to its line in the list. */
	async function follow(to: string) {
		const on = document.activeElement;
		const from = on?.closest('.asl-sheet') ?? (stage?.contains(on) ? stage : undefined);
		await tick();
		if (!from || (document.activeElement !== document.body && document.activeElement !== null)) return;
		// a phone's sheet stands in the shell, not here
		const sheet = line?.closest('.asl-sheet');
		(sheet?.querySelector<HTMLElement>(to) ?? sheet?.querySelector<HTMLElement>('.asl-nm'))?.focus({
			preventScroll: true
		});
	}
	function near(to: string) {
		void follow('.asl-back');
		front.near(to);
		if (phone) height = 'half';
		else up();
	}
	function back() {
		const was = front.thing;
		void follow(`[data-record="${CSS.escape(was ?? '')}"]`);
		front.back();
	}
	function go(to: KindId) {
		front.go(to);
	}
	/** On a wide page the picture is brought back into sight; a phone's always is. */
	function up() {
		const page = main();
		if (!page || !stage || stage.getBoundingClientRect().top >= page.getBoundingClientRect().top) return;
		page.scrollTo({ top: 0, behavior: calm() ? 'instant' : 'smooth' });
	}
	const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	function picked(to: Pick) {
		if (to.record !== null && to.record !== front.thing) near(to.record);
		else if (to.kind !== null && to.kind !== isle?.id) go(to.kind);
		else if (rec) back();
	}
	function pressed(to: KindId) {
		if (to !== isle?.id) go(to);
		else if (rec) back();
		else if (phone) height = height === 'low' ? 'half' : 'low';
	}
	function looked(to: LookRow['to']) {
		over = undefined;
		if ('record' in to) near(to.record);
		else {
			const kind = isleOf(to.kind);
			if (kind) go(kind);
			if (phone) height = 'half';
			else up();
		}
	}
	/* ---------- one place to look (MA-502) ---------- */

	/** With five or fewer there is nothing to look for. */
	const searched = $derived(page.isles.kinds.reduce((n, k) => n + k.things.length, 0) > 5);
	const source = $derived(
		assetsSource(page, { hidden: privacy.on, year: Number(londonWall(new Date()).date.slice(0, 4)) })
	);
	function sought(to: string): boolean {
		const rec = front.records.get(to);
		if (rec && !fits(rec, front.asked)) front.clear();
		near(to);
		return true;
	}
	const focusOn = (to: string) =>
		line?.closest('.asl-sheet')?.querySelector<HTMLElement>(to)?.focus({ preventScroll: true });
	/** What was asked for is in front: a wide page's keyboard goes on from its name, a phone's from the search it left. */
	function goneOnTo() {
		if (phone) height = 'half';
		else {
			up();
			void tick().then(() => focusOn('.asl-nm'));
		}
	}
	/** A kind is its island; a finer type is its records on theirs, the others pale. */
	function soughtType(type: FindType, ids: readonly string[]) {
		const to = isleOf(type.of ?? type.id);
		if (type.of === undefined) front.clear();
		else front.keep({ only: new Set(ids) });
		if (to) go(to);
		goneOnTo();
	}
	function soughtAll(ids: readonly string[]) {
		front.back();
		front.keep({ only: new Set(ids) });
		goneOnTo();
	}
	/** The keyboard goes on from the record that was found: from the way into it, or on a phone from its name, which is in
	 * sight while the sheet stands at half. */
	function landed() {
		focusOn(phone ? '.asl-nm' : '.asl-open');
	}

	/** Escape steps back once: from a record to its island, then lets go of what the records are kept to. */
	function key(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented) return;
		if (rec) back();
		else if (front.on && (!phone || height === 'low')) front.clear();
		else if (e.currentTarget === stage && !phone) {
			// at the island already: the picture's own way back would leave it
		} else return;
		e.preventDefault();
		e.stopPropagation();
	}

	/* ---------- over the page ---------- */

	type Sheet = 'made' | 'look' | 'due' | 'trail' | 'rates';
	let over = $state<Sheet | undefined>();
	const TITLES: Record<Sheet, string> = {
		made: 'What we own',
		look: 'Needs a look',
		due: 'Maturing next',
		trail: 'How it got here',
		rates: 'How each XIRR is worked out'
	};
	/** What it shows stays until it has gone from the page. */
	let shown = $state<Sheet>('made');
	$effect(() => {
		if (over) shown = over;
	});
	let trailOf = $state<KindId | undefined>();

	/* ---------- where things are ---------- */

	let stage: HTMLElement | undefined = $state();
	let top: HTMLElement | undefined = $state();
	let sum: HTMLElement | undefined = $state();
	let plates = $state<{ frame: () => void; place: () => void } | undefined>();
	let size = $state.raw<Sizes>({ w: 0, h: 0, top: 0, sum: 0, card: 0, view: 0, at: 0, scrolled: 0 });
	/** How much of the foot of the screen the standing sheet covers. */
	let covered = $state(0);

	const tuck = $derived(phone && height !== 'low');
	const covers = $derived(coversOf(size, { phone, tuck, covered }));
	const middle = $derived((covers.top + size.h - covers.bottom) / 2 - 22);

	function measure() {
		const page = main();
		if (!stage || !top || !sum || !page || stage.offsetHeight === 0) return;
		const at = Math.round(stage.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop);
		size = {
			w: stage.clientWidth,
			h: stage.clientHeight,
			top: top.offsetHeight,
			sum: sum.offsetTop + sum.offsetHeight,
			card: phone ? 0 : (card?.offsetWidth ?? 0),
			view: page.clientHeight,
			at,
			scrolled: page.scrollTop
		};
	}
	$effect(() => {
		const [page, ...parts] = [main(), stage, top, card];
		if (!page) return;
		const seen = new ResizeObserver(measure);
		for (const part of [page, ...parts]) if (part) seen.observe(part);
		page.addEventListener('scrollend', measure);
		return () => {
			seen.disconnect();
			page.removeEventListener('scrollend', measure);
		};
	});
	whenever(() => [phone, tuck, rec], measure);
	// a sheet that comes up takes the page's heading out of sight, so the island keeps its room; it comes back with it
	whenever(
		() => [tuck, phone],
		() => {
			const page = main();
			if (!phone || !page || size.at === 0 || id !== undefined) return;
			const at = tuck ? size.at : 0;
			if (Math.abs(page.scrollTop - at) > 1) page.scrollTo({ top: at, behavior: calm() ? 'instant' : 'smooth' });
		}
	);
	whenever(
		() => [covers, size],
		() => plates?.place()
	);

	/* ---------- the words over the picture ---------- */

	const said = (fig: Fig) => (privacy.on ? 'hidden' : maskedMoney(fig.amount, fig.currency, false, { whole: true }));
	const light = $derived.by(() => {
		if (!front.on) return null;
		const lit = new Set(page.isles.kinds.flatMap((k) => front.of(k).map((t) => t.id)));
		return (record: string) => lit.has(record);
	});
	const part = $derived(front.who ?? front.where ?? null);
	const before = $derived(front.beside(-1, along()));
	const after = $derived(front.beside(1, along()));
	const status = $derived.by(() => {
		if (rec) return `${rec.thing.name}, ${said(inPage(rec.thing, page.currency).main)}`;
		if (!isle) return '';
		return front.on
			? `${isle.label}, ${String(front.things.length)} of ${isle.count} fit`
			: `${isle.label}, ${said(isle.fig)}, ${isle.count}`;
	});
</script>

<svelte:window onresize={measure} />

{#if page.summary.stale}
	<div class="note4 warn asl-stale" role="note">
		<RecIcon name="clock" />
		<div class="nb">
			<span class="mp-sub mp-w6 nt">{page.summary.stale.title}</span>
			<span class="mp-foot">{page.summary.stale.text}</span>
		</div>
	</div>
{/if}

{#snippet finder()}
	{#if searched}
		<Finder
			{source}
			{phone}
			onrecord={sought}
			ontype={soughtType}
			onshow={soughtAll}
			onland={landed}
			spot={(to: string) => islands?.place(to) ?? null}
		/>
	{/if}
{/snippet}
{#if !phone}{@render finder()}{/if}

<section
	class="asl-stage"
	class:phone
	class:near={rec !== undefined}
	class:tuck
	class:full={phone && height === 'full'}
	aria-labelledby="{uid}-t"
	style:height={phone && size.view > 0 ? `${String(Math.max(520, size.view))}px` : undefined}
	style:--mid="{middle.toFixed(0)}px"
	style:--side="{covers.right}px"
	style:--veil="{phone ? covers.top + (rec ? 32 : 6) : 176}px"
	bind:this={stage}
	onkeydowncapture={key}
>
	<div class="asl-world">
		<Islands
			bind:this={islands}
			isles={page.isles}
			bind:front={front.kind}
			bind:level={front.level}
			bind:thing={
				() => front.thing,
				(met: string | null) => {
					front.met(met, along());
				}
			}
			{part}
			{light}
			hidden={privacy.on}
			pad={covers}
			label="{isle?.label ?? 'What we own'}, its records standing on an island"
			onpick={picked}
			onframe={() => plates?.frame()}
			onsettle={settled}
		>
			{#snippet children(view: { at: (id: string) => Spot | null })}
				<Plates
					bind:this={plates}
					items={platesOf(front, page.currency, {
						phone,
						low: height === 'low',
						w: size.w,
						at: rested ? view.at : nowhere,
						near,
						back
					})}
					at={view.at}
					room={() => ({
						l: 8,
						t: phone ? covers.top : size.top + 4,
						r: size.w - covers.right - 8,
						b: size.h - covers.bottom - 6
					})}
					keep={() => barsOf(size, covers, middle)}
					off={(isle?.things ?? []).slice(0, 12).map((t) => t.id)}
					hide={phone && height === 'full'}
				/>
			{/snippet}
		</Islands>
	</div>

	<div class="asl-top" bind:this={top}>
		<div class="asl-tot">
			<div class="asl-lab">
				<h2 id="{uid}-t">What we own</h2>
				<button
					type="button"
					class="asl-cur"
					data-testid={TestIDs.isleSum}
					onclick={() => {
						over = 'made';
					}}
				>
					{#if hero.alt}<Money fig={hero.alt} />{:else}Taken apart{/if}<ArrowRight class="lc" aria-hidden="true" /><span
						class="sr-only"
					>
						. By kind, member and country
					</span>
				</button>
			</div>
			<div class="asl-sum" bind:this={sum}>
				<p class="nowrap" use:moved={hero.total.amount}>
					<CountUp fig={hero.total} hold="start"><Money fig={hero.total} /></CountUp>
				</p>
				<!-- beside the total there is room for how much, and not for what it is measured against: a press says that -->
				{#if rose}<Lit change={rose} lead="pct" /><span class="sr-only">{page.change?.words}</span>{/if}
			</div>
			<Reach parts={hero.parts} {tags} most={width.width < 380 ? 8 : 10} />
		</div>
		<div class="asl-pick">
			<Picker
				kinds={page.isles.kinds}
				front={isle?.id ?? null}
				most={phone ? 50 : 56}
				even={page.isles.even ?? false}
				panel="{uid}-card"
				onpick={pressed}
			/>
		</div>
	</div>

	<div class="asl-turn">
		{#if before}
			<button
				type="button"
				class="asl-go"
				aria-label="Back to {before.name}"
				data-testid={TestIDs.isleTurnBack}
				onclick={before.go}
			>
				<ArrowLeft class="lc" aria-hidden="true" />
			</button>
		{/if}
		{#if after}
			<button
				type="button"
				class="asl-go on"
				aria-label="On to {after.name}"
				data-testid={TestIDs.isleTurnOn}
				onclick={after.go}
			>
				<ArrowRight class="lc" aria-hidden="true" />
			</button>
		{/if}
	</div>
	<p class="asl-key">{privacy.on ? 'All one size while amounts are hidden' : 'A thing’s size is its amount'}</p>

	<div class="asl-card" id="{uid}-card" bind:this={card}>
		<Stand
			bind:height
			label="What is in front"
			tone={isle?.tone}
			class="asl-sheet isl-{isle?.tone ?? 'c1'}"
			onheight={(px: number) => {
				covered = px;
			}}
			onswipe={(by: 1 | -1) => {
				(by === 1 ? after : before)?.go();
			}}
		>
			{#snippet head()}
				<!-- svelte-ignore a11y_no_static_element_interactions (Escape, from anything in it) -->
				<div class="adp isl-{isle?.tone ?? 'c1'}" bind:this={line} onkeydown={key}>
					{#if phone}{@render finder()}{/if}
					{#key `${isle?.id ?? ''} ${front.thing ?? ''}`}
						<Head {front} currency={page.currency} onback={back} />
					{/key}
				</div>
			{/snippet}
			{#snippet body()}
				<!-- svelte-ignore a11y_no_static_element_interactions (the same) -->
				<div class="adp asl-bd isl-{isle?.tone ?? 'c1'}" onkeydown={key}>
					{#key `${isle?.id ?? ''} ${front.thing ?? ''}`}
						<div class="asl-in-front">
							{#if rec}<RecordBody {rec} {page} />{:else}<KindBody
									{front}
									{page}
									{tags}
									tight={!phone && (narrow || (isle?.soon.length ?? 0) > 1)}
									onnear={near}
									ongo={go}
								/>{/if}
						</div>
					{/key}
					{#if phone && !rec}
						{#if tags.totals.length > 0}
							<div class="asl-tags"><TagKey view={tags} /></div>
						{/if}
						{@render more()}
					{/if}
				</div>
			{/snippet}
		</Stand>
	</div>
</section>
<p class="sr-only" role="status">{status}</p>

{#snippet trail(from: 'page' | 'sheet')}
	<TrailIsles
		{page}
		bind:of={trailOf}
		onstep={(step: Asked['step']) => {
			front.keep({ step });
			if (from === 'sheet' && step) {
				over = undefined;
				height = 'half';
			}
		}}
	/>
{/snippet}

<!-- on a phone: the rest of the page, each a press away -->
{#snippet more()}
	{@const rows = [
		{
			id: 'look' as const,
			icon: Clock,
			title: `Needs a look · ${String(look.length)}`,
			note: look[0]?.title,
			there: look.length > 0
		},
		{ id: 'due' as const, icon: CalendarDays, title: 'Maturing next', note: due[0]?.note, there: due.length > 0 },
		{
			id: 'trail' as const,
			icon: TrendingUp,
			title: 'How it got here',
			note: 'Put in, taken out, and what it rose by',
			there: page.trail !== undefined
		},
		{
			id: 'made' as const,
			icon: Layers,
			title: 'What it is made of',
			note: 'By kind, member and country',
			there: true
		},
		{
			id: 'rates' as const,
			icon: SquareFunction,
			title: page.summary.methods?.title ?? TITLES.rates,
			note: page.summary.methods?.aside,
			there: page.summary.methods !== undefined
		}
	].filter((r) => r.there)}
	<h3 class="asl-gh">All that we own</h3>
	{#each rows as r (r.id)}
		<button
			type="button"
			class="asl-lk"
			data-testid={TestIDs.isleMore}
			data-more={r.id}
			onclick={() => {
				over = r.id;
			}}
		>
			<span class="asl-ic"><r.icon class="lc" aria-hidden="true" /></span>
			<span class="asl-nm">{r.title}</span>
			{#if r.note}<span class="asl-no"><Words text={r.note} /></span>{/if}
			<ArrowRight class="lc" aria-hidden="true" />
		</button>
	{/each}
	<p class="asl-note"><Words text={hero.line} /></p>
	{#if page.few}<p class="asl-note">{page.few.text}</p>{/if}
{/snippet}

<!-- on a wide page: what is under the picture -->
{#if !phone}
	{#if tags.totals.length > 0}
		<section class="mp-card asl-tags" aria-label="Keep the islands to a word"><TagKey view={tags} /></section>
	{/if}
	<div class="asl-under" class:alone={!page.trail}>
		{#if page.trail}
			<section class="mp-card asl-u" aria-labelledby="{uid}-trail">
				<div class="ctl">
					<h2 id="{uid}-trail" class="mp-hl m-0"><Bits bits={page.trail.title} /></h2>
					{#if page.trail.aside}<span class="mp-foot mp-ink2">{page.trail.aside}</span>{/if}
				</div>
				{@render trail('page')}
			</section>
		{/if}
		<div class="asl-side">
			{#if look.length > 0}
				<section class="l5-card" aria-labelledby="{uid}-look" data-testid={TestIDs.listLook}>
					<div class="l5-ch">
						<h2 id="{uid}-look" class="mp-hl m-0">Needs a look · {String(look.length)}</h2>
						<span class="mp-foot mp-ink2">from the records</span>
					</div>
					<Looks rows={look} onlook={looked} />
				</section>
			{/if}
			{#if due.length > 0}
				<section class="mp-card asl-u" aria-labelledby="{uid}-due">
					<div class="ctl">
						<h2 id="{uid}-due" class="mp-hl m-0">Maturing next</h2>
						<span class="mp-foot mp-ink2">from the records</span>
					</div>
					<DatedList rows={due} title="Maturing next" noun="records" />
					<p class="mp-foot mp-ink2 pp">{page.summary.maturing.foot}</p>
				</section>
			{/if}
			{#if page.summary.methods}
				<button
					type="button"
					class="mp-card asl-rate"
					data-testid={TestIDs.isleMore}
					data-more="rates"
					onclick={() => {
						over = 'rates';
					}}
				>
					<SquareFunction class="lc" aria-hidden="true" />
					<span><b>{page.summary.methods.title}</b><span>{page.summary.methods.aside}</span></span>
					<ArrowRight class="lc" aria-hidden="true" />
				</button>
			{/if}
		</div>
	</div>
	<p class="mp-foot mp-ink2 asl-end">
		<Words text={hero.line} />{#if page.few}&nbsp;{page.few.text}{/if}
	</p>
{/if}

<Over
	bind:open={
		() => over !== undefined,
		(now: boolean) => {
			if (!now) over = undefined;
		}
	}
	title={TITLES[shown]}
	sub={shown === 'made' ? hero.aside : shown === 'trail' ? page.trail?.aside : undefined}
	class="asl-over"
>
	<div class="adp asl-over-b">
		{#if shown === 'made'}
			<MadeOf
				isles={page.isles}
				who={front.who}
				where={front.where}
				onkind={(to: KindId) => {
					over = undefined;
					go(to);
				}}
				onwho={(who: string) => {
					over = undefined;
					front.keep({ who });
				}}
				onwhere={(where: string) => {
					over = undefined;
					front.keep({ where });
				}}
			/>
		{:else if shown === 'look'}
			<Looks rows={look} onlook={looked} />
		{:else if shown === 'due'}
			<DatedList rows={due} title="Maturing next" noun="records" />
			<p class="mp-foot mp-ink2 pp">{page.summary.maturing.foot}</p>
		{:else if shown === 'trail'}
			{@render trail('sheet')}
		{:else if page.summary.methods}
			<MethodsCard methods={page.summary.methods} />
		{/if}
	</div>
</Over>
