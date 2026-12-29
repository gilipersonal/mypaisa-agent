<script lang="ts">
	// Home as the turning islands (MA-497, 3a): what is owned as five islands on a ring that turns under the finger, what is
	// owed as stones chained under them, and the sun on its way over both, which is the month picked (MA-477). On a phone
	// the picture is the page, down to the tab bar, and a sheet stands over it that says what is in front and holds the
	// rest; on a wide page the sheet is a card in the picture, the row of five a dock at its foot, and what pays out and
	// the largest stand below. `HomeChoice` holds the month and the part picked, and the sun, the stones, the islands and
	// every figure read it. The picture is for looking: the tabs, the plates, the slider and the sheets say it all.
	import '#lib/styles/isles-home.css';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onDestroy, untrack } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Islands from '#lib/components/isles/Islands.svelte';
	import Picker from '#lib/components/isles/Picker.svelte';
	import Plates from '#lib/components/isles/Plates.svelte';
	import type { Plate } from '#lib/components/isles/plate.ts';
	import { CARD_FROM, type Height } from '#lib/components/sheets/drag.ts';
	import Over from '#lib/components/sheets/Over.svelte';
	import Stand from '#lib/components/sheets/Stand.svelte';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { currencyOf } from '#lib/components/header/options.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Isle, Isles } from '#lib/wealth/isles.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import type { KindId } from '#lib/wealth/records.ts';
	import type { Box, Level, Pick } from '#lib/world/types.ts';
	import { leftAt } from '../month/cards.ts';
	import { ALL, type HomeChoice } from '../month/choice.svelte.ts';
	import MonthDock from '../month/MonthDock.svelte';
	import PayoutsCard from '../month/PayoutsCard.svelte';
	import FrontHead from './FrontHead.svelte';
	import { Glide } from './glide.svelte.ts';
	import LargestIsles from './LargestIsles.svelte';
	import LoanSheet from './LoanSheet.svelte';
	import LoansSheet from './LoansSheet.svelte';
	import OwedIsles from './OwedIsles.svelte';
	import SkyTotal from './SkyTotal.svelte';
	import { endsOf, namesOf, oweTitle, partId, partOf, poseAt, restOf } from './sky.ts';
	import { platesOf } from './stones.ts';
	import SumsIsles from './SumsIsles.svelte';
	import SunWay from './SunWay.svelte';
	import WhoseIsles from './WhoseIsles.svelte';

	let { choice, isles, foot }: { choice: HomeChoice; isles: Isles; foot: string } = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const width = new PageWidth();
	$effect(() => width.follow(document.getElementById('main')));
	const wide = $derived(width.width >= CARD_FROM);

	const even = $derived(privacy.on || isles.even === true);
	const kinds = $derived(isles.kinds);
	const page = $derived(choice.page);
	const ends = $derived(endsOf(page.loans));
	const money = (fig: Fig) => (privacy.on ? 'hidden' : maskedMoney(fig.amount, fig.currency, false, { whole: true }));

	/* ---------- what is in front ---------- */
	let picked = $state<KindId | undefined>();
	/** The one in front; another view may have no such island. */
	const front = $derived(kinds.find((k) => k.id === picked)?.id ?? kinds[0]?.id);
	const isle = $derived(kinds.find((k) => k.id === front));
	let level = $state<Level>(0);
	/** What was said last. It is gone once amounts are hidden, if it was said while they were not. */
	let spoken = $state({ words: '', hidden: false });
	const say = (words: string) => {
		spoken = { words, hidden: privacy.on };
	};
	const said = $derived(privacy.on && !spoken.hidden ? '' : spoken.words);

	function face(id: KindId | undefined) {
		if (!id || id === front) return;
		picked = id;
		const now = kinds.find((k) => k.id === id);
		if (now) say(`${now.label} in front, ${money(now.fig)}`);
	}
	function turn(by: 1 | -1) {
		const i = kinds.findIndex((k) => k.id === front);
		face(kinds[(i + by + kinds.length) % kinds.length]?.id);
	}

	/* ---------- nearer, and on to Assets ---------- */
	const NEARER_MS = 620;
	let going = $state(false);
	let leaving: ReturnType<typeof setTimeout> | undefined;
	function open(to: Isle) {
		if (going) return;
		const on = () => void goto(resolve(to.href));
		// nothing to see under Reduce Motion, nor behind a phone's open sheet
		if ((!wide && height === 'full') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			on();
			return;
		}
		going = true;
		level = 1;
		leaving = setTimeout(on, NEARER_MS);
	}
	/** A plain press flies there; one that asks for a new tab is the link's own. */
	function follow(e: MouseEvent, to: Isle) {
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		open(to);
	}
	onDestroy(() => {
		clearTimeout(leaving);
	});
	function press(id: KindId) {
		if (id === front && isle) open(isle);
		else face(id);
	}

	/* ---------- the month ---------- */
	const glide = new Glide(untrack(() => choice.at));
	/** The month a hand has moved to: it is there already. */
	let landed = $state<number | undefined>();
	const still = $derived(choice.reading !== undefined || choice.at === landed);
	$effect(() => {
		const [to, there] = [choice.at, still];
		untrack(() => {
			glide.to(to, there);
		});
	});
	$effect(() => () => {
		glide.stop();
	});
	function jump(month: number) {
		landed = undefined;
		choice.pick(month);
		const end = ends.find((e) => e.at === month);
		say(
			`${choice.month.label}${end && month > 0 ? `: ${namesOf(end.loans)} paid off` : ''}. ${money(choice.month.net)} ours, ${money(choice.month.owed)} owed`
		);
	}
	const pose = $derived(poseAt(page, isles, glide.at, even));

	/* ---------- whose ---------- */
	const picking = $derived(choice.part && choice.part.id !== ALL ? choice.part : undefined);
	const part = $derived(partOf(isles, partId(picking?.id ?? '')));
	const parts = $derived(
		part && Object.fromEntries(part.kinds.map((k) => [k.id, { fig: k.fig, brief: k.brief, share: k.ofIsle }]))
	);
	// A part is today's: picking one goes back to today, and another month to the whole. The last thing done is what shows.
	let before = untrack(() => ({ at: choice.at, part: picking?.id }));
	$effect(() => {
		const now = { at: choice.at, part: picking?.id };
		untrack(() => {
			if (now.part !== undefined && now.at > 0) {
				if (now.part === before.part) choice.whole();
				else choice.today();
			}
			// a month picked from the open sheet ("See Home in Jan 2027"): down, for it is Home that is to be seen
			if (now.at !== before.at && now.at > 0 && height === 'full') height = 'low';
			if (now.part !== before.part) {
				const own = choice.part?.own;
				if (own) say(`${own.title}, ${money(own.fig)}`);
				// down again, so that the part is seen in the picture
				if (now.part !== undefined && height === 'full') height = 'half';
			}
			before = now;
		});
	});

	/* ---------- the sheets ---------- */
	let height = $state<Height>('low');
	let loanId = $state<string | undefined>();
	let over = $state<'loan' | 'loans' | 'currencies' | undefined>();
	const loan = $derived(page.loans.find((l) => l.id === loanId));
	const shown = (what: typeof over) => ({
		get open() {
			return over === what;
		},
		set open(now: boolean) {
			if (now) over = what;
			else if (over === what) over = undefined;
		}
	});
	const [oneLoan, allLoans, currencies] = [shown('loan'), shown('loans'), shown('currencies')];
	function openLoan(id: string) {
		loanId = id;
		over = 'loan';
	}
	function pick({ kind, stone }: Pick) {
		if (going) return;
		if (stone !== null) openLoan(stone);
		else if (kind !== null) press(kind);
	}

	/* ---------- where everything is ---------- */
	let sky: HTMLElement | undefined = $state();
	let world: HTMLElement | undefined = $state();
	let cells: HTMLElement | undefined = $state();
	let arc: HTMLElement | undefined = $state();
	let dock: HTMLElement | undefined = $state();
	let cover = $state(0);
	let room = $state.raw({ w: 0, h: 0, cells: 0, under: 0, arc: 0, dock: 0 });
	/** The card's width and what is clear of it, on a wide page. */
	const card = $derived(width.width < 1000 ? 320 : 330);
	const across = $derived(wide ? Math.max(0, room.w - card - 22) : room.w);
	const slim = $derived(across > 0 && across < (wide ? 440 : 384));
	const tiny = $derived(across > 0 && across < 350);
	/** From this wide, two more stones have room for their names. */
	const ROOMY = 560;

	function measure() {
		if (!world) return;
		const box = world.getBoundingClientRect();
		const top = (node: HTMLElement | undefined) => (node ? node.getBoundingClientRect().top - box.top : 0);
		const next = {
			w: Math.round(box.width),
			h: Math.round(box.height),
			cells: Math.round(top(cells)),
			under: Math.round(top(cells) + (cells?.offsetHeight ?? 0)),
			arc: Math.round(top(arc)),
			dock: Math.round(dock ? box.height - top(dock) : 0)
		};
		if (Object.entries(next).some(([k, v]) => room[k as keyof typeof next] !== v)) room = next;
	}
	$effect(() => {
		// a part that has gone from the page is null here, not undefined: the dock has no place on a phone
		const nodes = [sky, world, cells, arc, dock].filter((n) => n instanceof Element);
		const seen = new ResizeObserver(measure);
		for (const node of nodes) seen.observe(node);
		untrack(measure);
		return () => {
			seen.disconnect();
		};
	});

	const SUN = $derived(wide ? 92 : 74);
	/** The sheet is half up: what is ours and the sun step aside, so the islands are always seen over it. */
	const folded = $derived(!wide && height === 'half');
	const clear = $derived(folded ? room.cells + 2 : choice.last > 0 ? room.arc + SUN : room.under + (wide ? 34 : 14));
	const pad = $derived(
		wide
			? { top: clear, right: room.w - across, bottom: room.dock + 4, left: 0 }
			: {
					top: Math.min(clear, room.h - 200),
					right: 0,
					bottom: Math.max(0, Math.min(cover, room.h - clear - 130)),
					left: 0
				}
	);

	/* ---------- the labels ---------- */
	let plates = $state<{ frame: () => void; place: () => void } | undefined>();
	const stones = $derived(
		platesOf({ page, isles, ends, at: choice.at, front, wide: across >= ROOMY, folded, part: part !== undefined })
	);
	const items = $derived<Plate[]>([
		...(isle
			? [
					{
						id: isle.id,
						name: isle.label,
						tone: isle.tone,
						like: 'rock' as const,
						up: 6,
						leads: true,
						say: `Open ${isle.label} in Assets`,
						go: () => {
							open(isle);
						}
					}
				]
			: []),
		...stones.map(({ loan: of, like }) => ({
			id: of.id,
			name: of.short,
			fig: leftAt(of, choice.at)?.fig,
			tone: 'stone' as const,
			small: true,
			like,
			say: `${of.name}, ${maskedMoney(leftAt(of, choice.at)?.fig.amount ?? '0', leftAt(of, choice.at)?.fig.currency ?? 'GBP', false, { whole: true })} owed. ${of.ends}`,
			go: () => {
				openLoan(of.id);
			}
		}))
	]);
	const hung = $derived((isles.stones ?? []).filter((s) => s.on && (pose.stones[s.id] ?? 0) > 0).map((s) => s.id));
	const platesIn = (): Box =>
		wide
			? { l: 14, t: room.arc + 60, r: across - 14, b: room.h - room.dock - 8 }
			: { l: 10, t: folded ? clear + 6 : room.arc + 60, r: room.w - 10, b: room.h - cover - 8 };
	const taken = (): Box[] => {
		if (folded || choice.last <= 0) return [];
		const t = room.arc;
		return [
			{ l: across / 2 - 130, t, r: across / 2 + 130, b: t + (wide ? 86 : 72) },
			{ l: 0, t, r: 70, b: t + 74 },
			{ l: across - 80, t, r: across, b: t + 74 }
		];
	};
	$effect(() => {
		// what is clear of the sheet and the dock has changed, so the labels have other places
		const labels = pad.top + pad.bottom + across > 0 ? plates : undefined;
		untrack(() => labels?.place());
	});

	const pictured = $derived(
		`${String(kinds.length)} ${kinds.length === 1 ? 'island' : 'islands in one sky, one for each kind of thing owned'}. ${
			page.loans.length > 0 ? `${String(page.loans.length)} stones are what is owed.` : 'Nothing is owed.'
		}`
	);
	const kept = $derived(choice.last > 0 ? `Later months are ${page.total.kept.replace(/ value$/, ' values')}. ` : '');
</script>

{#snippet picker()}
	<Picker
		{kinds}
		front={front ?? null}
		most={wide ? 56 : 58}
		{parts}
		{even}
		row={wide && across >= 660}
		panel="{uid}-front"
		onpick={press}
	/>
{/snippet}
{#snippet payouts()}
	{#if page.payouts}
		<PayoutsCard {choice} payouts={page.payouts} />
	{/if}
{/snippet}
{#snippet note()}<p class="hi-foot">{kept}{foot}</p>{/snippet}
{#snippet head()}
	{#if isle}<FrontHead id="{uid}-front" {isle} {wide} {part} pick={picking} onopen={follow} />{/if}
{/snippet}
{#snippet body()}
	<div class="hi-body">
		{#if !wide}
			<div class="hi-pick">{@render picker()}</div>
			{@render payouts()}
		{/if}
		<WhoseIsles {choice} {isles} />
		{#if !wide && choice.part}<LargestIsles part={choice.part} {kinds} most={3} />{/if}
		<SumsIsles stats={page.total.stats} />
		<OwedIsles
			{choice}
			{slim}
			onopen={() => {
				over = 'loans';
			}}
		/>
		{#if !wide}{@render note()}{/if}
	</div>
{/snippet}

<section
	class="hi-sky"
	class:wide
	class:slim
	class:tiny
	class:goes={going}
	data-sheet={wide ? undefined : height}
	style:--hi-across="{across}px"
	style:--hi-card="{card}px"
	aria-label="Total wealth, what is owned and what is owed"
	data-testid={TestIDs.homeSky}
	bind:this={sky}
>
	<div class="hi-top">
		<SkyTotal
			{choice}
			{still}
			bind:cells
			oncurrencies={() => {
				over = 'currencies';
			}}
		/>
	</div>
	{#if choice.last > 0}
		<div class="hi-way-in" bind:this={arc}>
			{#if across > 0}
				<SunWay
					{choice}
					at={glide.at}
					width={across}
					{wide}
					onhand={() => {
						landed = choice.at;
					}}
					onjump={jump}
				/>
			{/if}
		</div>
	{:else}
		<p class="hi-rest">{restOf(page)}</p>
	{/if}
	<div class="hi-world" bind:this={world}>
		<Islands
			{isles}
			month={pose}
			bind:front={
				() => front,
				(id: KindId | undefined) => {
					face(id);
				}
			}
			bind:level
			part={part?.id ?? null}
			hidden={even}
			sun={false}
			{pad}
			label={pictured}
			onpick={pick}
			onframe={() => plates?.frame()}
		>
			{#snippet children({ at })}
				<Plates bind:this={plates} {items} {at} room={platesIn} keep={taken} lead={front} off={hung} hide={going} />
			{/snippet}
		</Islands>
	</div>
	<div class="hi-card">
		<Stand
			bind:height
			half={0.465}
			label="What is in front, and the rest of Home"
			{head}
			{body}
			onheight={(px: number) => {
				cover = px;
			}}
			onswipe={turn}
		/>
	</div>
	{#if wide}
		<div class="hi-dock" bind:this={dock}>
			{#if kinds.length > 1}
				<button
					type="button"
					class="hi-turn"
					aria-label="Turn to the island before"
					data-testid={TestIDs.isleTurnBack}
					onclick={() => {
						turn(-1);
					}}
				>
					<ChevronLeft class="lc" aria-hidden="true" />
				</button>
			{/if}
			{@render picker()}
			{#if kinds.length > 1}
				<button
					type="button"
					class="hi-turn"
					aria-label="Turn to the next island"
					data-testid={TestIDs.isleTurnOn}
					onclick={() => {
						turn(1);
					}}
				>
					<ChevronRight class="lc" aria-hidden="true" />
				</button>
			{/if}
		</div>
	{/if}
	<p class="sr-only" role="status">{said}</p>
</section>

{#if wide}
	<MonthDock {choice} />
	<div class="hi-below">
		{@render payouts()}
		{#if choice.part}<div class="mp-card"><LargestIsles part={choice.part} {kinds} most={7} /></div>{/if}
	</div>
	{@render note()}
{/if}

<Over bind:open={currencies.open} title="In other currencies">
	{#each page.total.figs as f (f.currency)}
		<div class="isl-row">
			<span class="isl-nm">{currencyOf(f.currency).name}</span>
			<span class="isl-am"><Amount fig={f.fig} /></span>
			<span class="isl-no">{f.rate ?? 'what everything is added up in'}</span>
		</div>
	{/each}
</Over>
<Over bind:open={allLoans.open} title={oweTitle(page)} sub={page.line?.clearText} tone="stone">
	<LoansSheet {choice} />
</Over>
<Over bind:open={oneLoan.open} title={loan?.name ?? ''} tone="stone">
	{#if loan}
		<LoanSheet
			{choice}
			{loan}
			stone={isles.stones?.find((s) => s.id === loan.id)}
			{kinds}
			onall={page.loans.length > 1
				? () => {
						over = 'loans';
					}
				: undefined}
		/>
	{/if}
</Over>
