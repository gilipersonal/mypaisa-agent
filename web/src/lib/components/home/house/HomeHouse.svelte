<script lang="ts">
	// Home as the home being paid for (MA-504, h1): one house is everything owned, each kind a storey as high as its part;
	// the cloth in its scaffolding is what is owed, and the strip of months takes it down, loan by loan. On a wide page the
	// cards stand in the picture beside the house and the months along its foot; on a phone the picture is the page and a
	// sheet stands over it, whose first line is the months. `HomeChoice` holds the month and the part picked, and the house,
	// the boards, the strip and every card read it. The picture is for looking: everything it shows is said in words.
	import '#lib/styles/isles.css';
	import '#lib/styles/home-house.css';
	import { goto, onNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onDestroy, tick, untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { CARD_FROM, type Height } from '#lib/components/sheets/drag.ts';
	import Over from '#lib/components/sheets/Over.svelte';
	import Stand from '#lib/components/sheets/Stand.svelte';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { measured } from '#lib/components/through/sizes.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { currencyOf } from '#lib/components/header/options.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { isNight } from '#lib/pictures/night.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import type { Box } from '#lib/world/types.ts';
	import { clothCss } from '#lib/world/house/hues.ts';
	import { MS } from '#lib/world/house/plan.ts';
	import type { KindId, Spot } from '#lib/world/house/types.ts';
	import { Glide, GLIDE_MS } from '../isles/glide.svelte.ts';
	import LoansSheet from '../isles/LoansSheet.svelte';
	import { endsOf, namesOf, oweTitle, restOf, type End } from '../isles/sky.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import MonthDock from '../month/MonthDock.svelte';
	import { monthSaid, oursSaid } from '../month/panel.ts';
	import Boards from './Boards.svelte';
	import { padOf, sizeFor, type Room } from './boards.ts';
	import { leaveBy } from './door.ts';
	import EachMonth from './EachMonth.svelte';
	import { houseOf, kindOf, partOfHouse } from './house.ts';
	import HousePicture from './HousePicture.svelte';
	import HouseTotal from './HouseTotal.svelte';
	import LargestCrates from './LargestCrates.svelte';
	import LargestSheet from './LargestSheet.svelte';
	import LoanSheet from './LoanSheet.svelte';
	import MadeOf from './MadeOf.svelte';
	import MonthStrip from './MonthStrip.svelte';
	import PayoutsSheet from './PayoutsSheet.svelte';
	import { sheetPlace } from './place.ts';
	import ReadyCard from './ReadyCard.svelte';
	import WhoseLines from './WhoseLines.svelte';

	let {
		choice,
		foot,
		back = false
	}: {
		choice: HomeChoice;
		foot: string;
		/** Home was gone back to. */
		back?: boolean;
	} = $props();
	const privacy = usePrivacy();
	const width = new PageWidth();
	$effect(() => width.follow(document.getElementById('main')));

	const page = $derived(choice.page);
	const even = $derived(privacy.on || page.house?.even === true);
	const data = $derived(houseOf(page));
	const cloths = $derived(clothCss(data.loans, isNight()));
	const ends = $derived(endsOf(page.loans));
	const whole = $derived(page.picks[0]);
	/** A viewer's copy holds only the records shared with them, and the storeys are everyone's: it has no count to give. */
	const held = $derived(page.isles && !page.isles.even ? page.isles.kinds : []);
	const months = $derived(choice.last > 0 && page.loans.length > 0);
	const money = (fig: Fig) => (privacy.on ? 'hidden' : maskedMoney(fig.amount, fig.currency, false, { whole: true }));

	/** What was said last. It is gone once amounts are hidden, if it was said while they were not. */
	let spoken = $state({ words: '', hidden: false });
	const say = (words: string) => {
		spoken = { words, hidden: privacy.on };
	};
	const said = $derived(privacy.on && !spoken.hidden ? '' : spoken.words);

	/* ---------- the month ---------- */
	const glide = new Glide(untrack(() => choice.at));
	let ms = GLIDE_MS;
	/** The month a hand has moved to: it is there already. */
	let landed = $state<number | undefined>();
	const still = $derived(choice.reading !== undefined || choice.at === landed);
	$effect(() => {
		const [to, there] = [choice.at, still];
		untrack(() => {
			glide.to(to, there, ms);
		});
	});
	onDestroy(() => {
		glide.stop();
	});
	function jump(month: number, last = false) {
		landed = undefined;
		ms = last ? MS.flag : GLIDE_MS;
		choice.pick(month);
		const end = month > 0 ? ends.find((e) => e.at === month) : undefined;
		say(`${monthSaid(page, choice.month, privacy.on)}${end ? `. ${namesOf(end.loans)} paid off` : ''}`);
	}
	function hand(month: number) {
		choice.pick(month);
		landed = month;
	}

	/** What the month has just gone past. */
	let paid = $state.raw<{ end: End; key: number } | undefined>();
	let was = untrack(() => choice.at);
	$effect(() => {
		const at = choice.at;
		untrack(() => {
			const end = ends.findLast((e) => e.at > was && e.at <= at);
			if (end) paid = { end, key: (paid?.key ?? 0) + 1 };
			was = at;
		});
	});

	/* ---------- whose ---------- */
	const picking = $derived(/^(?:member|country):/.test(choice.part?.id ?? '') ? choice.part : undefined);
	const theirs = $derived(partOfHouse(picking));
	// A part is today's: picking one goes back to today, and another month to the whole. The last thing done is what shows.
	let before = untrack(() => ({ at: choice.at, part: picking?.id }));
	$effect(() => {
		const now = { at: choice.at, part: picking?.id };
		untrack(() => {
			if (now.part !== undefined && now.at > 0) {
				if (now.part === before.part) choice.whole();
				else choice.today();
			}
			// a month picked from the open sheet ("See Home in Jan 2027"): down, for it is the house that is to be seen
			if (now.at !== before.at && now.at > 0 && height === 'full') height = 'low';
			if (now.part !== before.part) {
				const own = choice.part?.own;
				if (own) say(`${own.title}, ${money(own.fig)}`);
				if (now.part !== undefined && height === 'full') height = 'half';
			}
			before = now;
		});
	});

	/* ---------- the sheets ---------- */
	let height = $state<Height>('low');
	/** What scrolls in the sheet, which stands in the shell and not in this page. */
	const inSheet = () => document.querySelector('.hh-sheet > .sht-body');
	onNavigate(() => {
		sheetPlace.leave({ height, top: inSheet()?.scrollTop ?? 0 });
	});
	$effect(() => {
		const left = back && low ? untrack(() => sheetPlace.back()) : undefined;
		if (!left) return;
		height = left.height;
		void tick().then(() => inSheet()?.scrollTo({ top: left.top, behavior: 'instant' }));
	});
	let loanId = $state<string | undefined>();
	let over = $state<'loan' | 'loans' | 'currencies' | 'payouts' | 'largest' | undefined>();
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
	const sheets = {
		loan: shown('loan'),
		loans: shown('loans'),
		currencies: shown('currencies'),
		payouts: shown('payouts'),
		largest: shown('largest')
	};
	const show = (what: typeof over) => () => {
		over = what;
	};
	function openLoan(id: string) {
		loanId = id;
		over = 'loan';
	}
	/** A press on the picture: a storey is the way to its kind, a cloth to its loan, the roof to every loan. */
	function press(what: string) {
		const kind = kindOf(`kind:${what}`);
		if (page.loans.some((l) => l.id === what)) openLoan(what);
		else if (!kind) {
			if (page.loans.length > 0) over = 'loans';
		} else if (sight) {
			const [box, frame] = [picture?.at(what)?.box, sight.getBoundingClientRect()];
			const from = box
				? { left: frame.left + box.l, top: frame.top + box.t, width: box.r - box.l, height: box.b - box.t }
				: frame;
			leaveBy(sight, from, kind.tone, () => void goto(resolve('/assets/kind/[kind]', { kind: kind.id })));
		}
	}

	/* ---------- where everything is ---------- */
	let stage: HTMLElement | undefined = $state();
	let sight: HTMLElement | undefined = $state();
	let top: HTMLElement | undefined = $state();
	let sum: HTMLElement | undefined = $state();
	let cards: HTMLElement | undefined = $state();
	let time: HTMLElement | undefined = $state();
	let picture = $state<{ at: (name: string) => Spot | undefined; nudge: (id: KindId) => void } | undefined>();
	let boards = $state<{ place: () => void } | undefined>();
	let cover = $state(0);
	let across = $state(0);
	let room = $state.raw<Room | undefined>();
	let total = $state.raw<Box | undefined>();
	const low = $derived(width.width < CARD_FROM);
	/** The smallest phones, whose shelf has less room for the largest's front. */
	const SMALL = 350;
	const NARROW = 390;
	/** Under this the stage is as low as it goes (home-house.css). */
	const short = new MediaQuery('(max-height: 899px)', false);
	const size = $derived(sizeFor(low, across || width.width - 64));

	function measure() {
		if (!sight || !top || !stage) return;
		across = stage.clientWidth;
		const box = sight.getBoundingClientRect();
		const main = document.getElementById('main');
		const words = top.getBoundingClientRect();
		const [w, h] = [Math.round(box.width), Math.round(box.height)];
		const next: Room = {
			w,
			h,
			head: Math.round(words.top - box.top),
			top: Math.round(words.bottom - box.top),
			said: Math.round(words.right - box.left),
			cards: cards ? Math.round(cards.getBoundingClientRect().left - box.left) - 2 : w,
			time: time?.offsetHeight ?? 0,
			under: main ? Math.max(0, h - main.clientHeight) : 0
		};
		if (!room || Object.entries(next).some(([k, v]) => room?.[k as keyof Room] !== v)) room = next;
		const figure = sum?.getBoundingClientRect();
		total = figure && {
			l: figure.left - box.left,
			t: figure.top - box.top,
			r: figure.right - box.left,
			b: figure.bottom - box.top
		};
	}
	$effect(() => measured([stage, sight, top, sum, cards, time], measure));
	/** How far right the boards may reach, and how far down. */
	const beside = $derived((low ? room?.w : room?.cards) ?? 0);
	const floor = $derived((room?.h ?? 0) - (low ? cover + (room?.under ?? 0) : (room?.time ?? 0)) - 10);
	const pad = $derived(room && room.w > 0 ? padOf(size, room, cover) : undefined);

	const pictured = $derived(
		whole
			? `One house for everything owned. ${
					page.loans.length > 0
						? `The finished part is ${oursSaid(page)}${choice.month.oursPct ? `, ${choice.month.oursPct}` : ''}; the part in scaffolding is owed${choice.month.owedPct ? `, ${choice.month.owedPct}` : ''}.`
						: 'Nothing is owed.'
				}`
			: 'An empty plot, and what is owed.'
	);
	const kept = $derived(months ? `Later months are ${page.total.kept.replace(/ value$/, ' values')}. ` : '');
</script>

{#snippet made()}
	{#if whole}
		<MadeOf
			{whole}
			part={picking}
			{held}
			{low}
			small={width.width < NARROW}
			onstorey={(id: KindId) => {
				if (!picking) picture?.nudge(id);
			}}
		/>
	{/if}
{/snippet}
{#snippet ready()}<ReadyCard {choice} part={picking !== undefined} onall={show('payouts')} />{/snippet}
{#snippet each()}
	{#if page.loans.length > 0}
		<EachMonth {choice} {cloths} {even} part={picking !== undefined} onloans={show('loans')} />
	{/if}
{/snippet}
{#snippet largest()}
	{#if choice.part}<LargestCrates
			part={choice.part}
			{low}
			small={width.width < SMALL}
			snug={size !== 'full' || short.current}
			{even}
			onall={show('largest')}
		/>{/if}
{/snippet}
{#snippet whose()}{#if whole}<WhoseLines {choice} {whole} {even} />{/if}{/snippet}
{#snippet owned()}<div class="hh-co hh-a">{@render made()}{@render largest()}</div>{/snippet}
{#snippet rest()}<div class="hh-co hh-b">{@render ready()}{@render each()}{@render whose()}</div>{/snippet}
{#snippet note()}<p class="hh-foot">{kept}{foot}</p>{/snippet}
{#snippet strip()}
	{#if months}
		<MonthStrip
			{choice}
			{data}
			at={glide.at}
			{low}
			{even}
			{cloths}
			onhand={() => {
				landed = choice.at;
			}}
			onjump={jump}
		/>
	{:else}
		<p class="hh-only">{restOf(page)}</p>
	{/if}
{/snippet}
{#snippet body()}
	<div class="hh-body">
		{@render made()}{@render ready()}{@render each()}{@render largest()}{@render whose()}{@render note()}
	</div>
{/snippet}

<section
	class="hh-home"
	class:bare={!whole}
	data-size={size}
	aria-label="Total wealth, what is owned and what is owed"
	data-testid={TestIDs.homeHero}
>
	<div class="hh-stage" bind:this={stage}>
		<div class="hh-top" bind:this={top}>
			<HouseTotal {choice} part={picking} bind:sum oncurrencies={show('currencies')} />
		</div>
		<div class="hh-sight" bind:this={sight}>
			<HousePicture
				bind:this={picture}
				{data}
				{even}
				month={glide.at}
				part={theirs}
				{pad}
				label={pictured}
				onpress={press}
				onmonth={hand}
				onframe={() => boards?.place()}
			/>
			<Boards
				bind:this={boards}
				{choice}
				at={(name: string) => picture?.at(name)}
				{low}
				room={beside}
				{floor}
				over={low ? total : undefined}
				{cloths}
				{still}
				{even}
				away={picking !== undefined}
				{paid}
				onowed={show('loans')}
				onloan={openLoan}
			/>
		</div>
		{#if size === 'full' || size === 'mid'}
			<div class="hh-cards" bind:this={cards}>
				{#if size === 'full'}{@render owned()}{@render rest()}{:else if whole}{@render owned()}{:else}{@render rest()}{/if}
			</div>
		{/if}
		{#if !low}<div class="hh-time" bind:this={time}>{@render strip()}</div>{/if}
	</div>
	{#if low}
		<Stand
			bind:height
			half={0.5}
			label="The months, and the rest of Home"
			tone="stone"
			class="hh-sheet"
			head={strip}
			{body}
			onheight={(px: number) => {
				cover = px;
			}}
		/>
	{:else}
		{#if months}<MonthDock {choice} />{/if}
		<div class="hh-below">
			{#if size === 'slim'}{@render owned()}{/if}
			{#if size !== 'full' && (size === 'slim' || whole)}{@render rest()}{/if}
			{@render note()}
		</div>
	{/if}
	<p class="sr-only" role="status">{said}</p>
</section>

<Over bind:open={sheets.currencies.open} title="In other currencies">
	{#each page.total.figs as f (f.currency)}
		<div class="isl-row">
			<span class="isl-nm">{currencyOf(f.currency).name}</span>
			<span class="isl-am"><Amount fig={f.fig} /></span>
			<span class="isl-no">{f.rate ?? 'what everything is added up in'}</span>
		</div>
	{/each}
</Over>
<Over bind:open={sheets.loans.open} title={oweTitle(page)} sub={page.line?.clearText} tone="stone">
	<LoansSheet {choice} />
</Over>
<Over bind:open={sheets.loan.open} title={loan?.name ?? ''} tone="stone">
	{#if loan}
		<LoanSheet
			{choice}
			{loan}
			stone={page.isles?.stones?.find((s) => s.id === loan.id)}
			onall={page.loans.length > 1 ? show('loans') : undefined}
		/>
	{/if}
</Over>
<Over bind:open={sheets.payouts.open} title="Every payout" sub="The soonest first" tone="c5">
	{#snippet children(close)}<PayoutsSheet {choice} {close} />{/snippet}
</Over>
<Over bind:open={sheets.largest.open} title={choice.part?.largest.title ?? ''} sub={choice.part?.own.note}>
	{#if choice.part && whole}<LargestSheet part={choice.part} {whole} />{/if}
</Over>
