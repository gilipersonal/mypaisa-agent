<script lang="ts">
	// Home, pick a month (MA-477; board Web v5 · Home 1a; docs/backend/home-month-design.md): total wealth leads, a line of
	// what is owed is the page's one control, and the month picked on it moves the whole page. Whose view, the currency,
	// the appearance and Hide amounts are the head's four pills, held by the shell so they carry from page to page. It
	// reads one document through its query, which the stream's records.changed refetches, so a change confirmed in the chat
	// moves every card with no reload. Nothing is created or corrected here: a row opens its record, which has the pencil,
	// and a household with no records is shown how to begin in the chat (HomeEmpty). While its figures are read it shows
	// its own cards' shapes, then reveals in one cascade (MA-390 1c).
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { homeQuery } from '#lib/api/queries.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { PAGE_ASKS } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import HomeEmpty from './HomeEmpty.svelte';
	import HomeShapes from './HomeShapes.svelte';
	import { hasHouse } from './house/house.ts';
	import Cards from './month/Cards.svelte';
	import { HomeChoice } from './month/choice.svelte.ts';
	import MonthDock from './month/MonthDock.svelte';
	import Panel from './month/Panel.svelte';

	const source = useWealth();
	const header = useHeaderChoice();
	const privacy = usePrivacy();

	const home = createQuery(() => ({
		...homeQuery(source, header.view, header.currency),
		placeholderData: keepPreviousData
	}));

	// A view this household does not know (a member kept from another sign-in) is answered for the household: the pill
	// follows what the page shows.
	$effect(() => {
		const read = home.data;
		if (read && !home.isPlaceholderData && read.view !== header.view) header.setView(read.view);
	});

	// A document the api masked for a viewer (MA-388 AC4) is drawn in privacy mode, whatever the switch says, while it
	// is on the page.
	const masked = $derived(home.data?.masked === true);
	$effect(() => {
		if (masked) return privacy.hold();
	});

	// What is picked belongs to the view on the page: a read again and another currency keep it, another view starts at
	// today with the whole. The new view's own is made as its document lands, so no month of one is drawn on the other.
	const shown = $derived(home.data?.page ? home.data.view : undefined);
	const choice = $derived.by(() => {
		if (shown === undefined) return undefined;
		const first = untrack(() => home.data?.page);
		return first && new HomeChoice(() => home.data?.page ?? first);
	});

	// MA-504: the home being paid for, where the document has its heights. The picture and its sheets are fetched only then,
	// and should they not arrive, the page is drawn as it was before them.
	const housed = $derived(hasHouse(home.data?.page));
	const drawn = $derived(housed ? import('./house/HomeHouse.svelte') : undefined);
	/** Home was gone back to, so its sheet on a phone stands as it was left. */
	let back = $state(false);
	afterNavigate((nav) => {
		back = nav.type === 'popstate';
	});
	/** Its sky while it is read, fetched when it is first drawn: a page with no house never asks for it. */
	let shape: Promise<typeof import('./house/HouseWait.svelte')> | undefined;
	const waiting = () => (shape ??= import('./house/HouseWait.svelte'));
	/** The page's head stands on that sky: it does so from the first, unless there turns out to be none. */
	const sky = $derived(housed || (!home.data && !home.isError));

	// The pill names whose view it is, so the line under the title keeps only the day: "Mon 26 Oct". It never says the
	// figures are illustrative (the owner, 11 Dec 2026, MA-388 D2).
	const sub = $derived.by(() => {
		const read = home.data;
		if (!read) return '\u00a0'; // the line keeps its height while the figures are read
		const who = read.views.find((v) => v.id === read.view)?.label;
		return who && read.head.startsWith(`${who} · `) ? read.head.slice(who.length + 3) : read.head;
	});
</script>

{#snippet reading()}
	{#if sky}
		{#await waiting() then read}{#if read}<read.default />{/if}{:catch}<HomeShapes />{/await}
	{:else}<HomeShapes />{/if}
	<p class="sr-only" aria-live="polite">Reading the household's figures…</p>
{/snippet}

{#snippet unread(again: () => void)}
	<div class="mp-card cpad" role="alert">
		<h2 class="mp-hl">Home could not be read</h2>
		<p class="mp-foot mp-ink2 pp">Nothing is lost: the records are as they were. Try again in a moment.</p>
		<button type="button" class="mp-btn mp-btn-tinted mp-btn-small self-start" onclick={again}>Try again</button>
	</div>
{/snippet}

{#snippet months(choice: HomeChoice, foot: string)}
	<!-- MA-390 1c: the page reveals in one cascade, its cards rising 45 ms apart (loading.css) -->
	<div class="mp-reveal contents">
		<Panel {choice} />
		<MonthDock {choice} />
		<Cards {choice} />
		<p class="mp-foot mp-ink2">{foot}</p>
	</div>
{/snippet}

<div class="mp-pagepad" class:hh-page={sky}>
	<header class="mp-pagehead">
		<div>
			<h1 id="page-title" class="mp-large">Home</h1>
			<p class="mp-foot mp-ink2">{sub}</p>
		</div>
		<HeaderControls views={home.data?.views} rate={home.data?.rate} ask={PAGE_ASKS.home} />
	</header>
	<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
	<PauseBanner />

	{#if home.data && choice && drawn}
		{#await drawn}
			{@render reading()}
		{:then { default: HomeHouse }}
			<HomeHouse {choice} foot={home.data.foot} {back} />
		{:catch}
			{@render months(choice, home.data.foot)}
		{/await}
	{:else if home.data && choice}
		{@render months(choice, home.data.foot)}
	{:else if home.data}
		<HomeEmpty view={home.data.view} currency={header.currency} {reading} {unread} />
	{:else if home.isError}
		{@render unread(() => void home.refetch())}
	{:else}
		{@render reading()}
	{/if}
</div>
