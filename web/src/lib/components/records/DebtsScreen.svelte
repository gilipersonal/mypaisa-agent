<script lang="ts">
	// Debts (MA-214; board Web v4 · Assets and debts 1a, item b, picked 1 Dec 2026; MA-381, Web v5 · Lists 1a): laid out
	// as Assets is. The loans and the card at the left, each with how much is repaid and when it ends, and what is coming
	// up under them; beside them what we owe, how it runs off to the day the last loan ends, by member, and the card.
	// A chosen loan takes the whole page (MA-473, 1a), as an asset does, and the list waits as it was left. With 12 debts or fewer they are listed under their
	// kinds; from 13 the page opens on its kinds as Assets does; a list past five shows three and opens over the page
	// (MA-465), a kind's at `/debts/kind/<kind>` too. Nothing scrolls inside a card. Nothing is created or deleted here. While it is read it shows its own cards' shapes, a loan its name at
	// once, then each column reveals in one cascade (MA-390 1c). MA-446 (option A): above the loans and the summary,
	// What we owe, part by part: one bar of the whole, split by loan or by member, each part tapped open in its panel
	// (`PartsChart`), while the summary carries it; the run-off on the hero reads any month.
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { onMount } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { debtQuery, debtsQuery, overviewQuery } from '#lib/api/queries.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { afterReveal } from '#lib/components/loading/count.ts';
	import { PAGE_ASKS, debtAsk } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import { viewLabel } from '#lib/components/header/options.ts';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { looksOf } from '#lib/components/debts/isle/look.ts';
	import NotTheirs from '#lib/components/debts/page/NotTheirs.svelte';
	import { CARD_FROM } from '#lib/components/sheets/drag.ts';
	import type { Overview } from '#lib/wealth/overview.ts';
	import { HOUSEHOLD_VIEW } from '#lib/wealth/prefs.ts';
	import DatedList from './DatedList.svelte';
	import { debtsView } from './filters.svelte.ts';
	import KindsPane from './KindsPane.svelte';
	import ListPane from './ListPane.svelte';
	import Money from './Money.svelte';
	import Msg from './Msg.svelte';
	import PartsChart from './PartsChart.svelte';
	import { partsOf } from './parts.ts';
	import PartsShape from './PartsShape.svelte';
	import { AUDIT } from './places.ts';
	import RecIcon from './RecIcon.svelte';
	import RecordShape from './RecordShape.svelte';
	import RowsShape from './RowsShape.svelte';
	import Sheet from './Sheet.svelte';
	import SummaryHero from './SummaryHero.svelte';
	import SummaryShape from './SummaryShape.svelte';
	import Words from './Words.svelte';

	let {
		id,
		kind
	}: {
		id?: string | undefined;
		/** The kind the address names, whose list opens over the page. */
		kind?: string | undefined;
	} = $props();

	const source = useWealth();
	const choice = useHeaderChoice();
	const shell = useShell();
	const narrow = new MediaQuery('(max-width: 699px)', false);
	const width = new PageWidth();
	onMount(() => width.follow(document.getElementById('main')));

	const page = createQuery(() => ({
		...debtsQuery(source, choice.view, choice.currency),
		placeholderData: keepPreviousData
	}));
	const record = createQuery(() => ({
		...debtQuery(source, id ?? '', choice.currency),
		enabled: id !== undefined
	}));
	const people = createQuery(() => ({
		...overviewQuery(source, choice.view, choice.currency),
		placeholderData: keepPreviousData,
		select: (o: Overview) => ({ views: o.views, rate: o.hero.rate })
	}));

	const data = $derived(page.data);
	const chosenRow = $derived(id ? data?.groups.flatMap((g) => g.rows).find((r) => r.id === id) : undefined);
	const solo = $derived(narrow.current);
	/** The debt open is not of the member whose view this is, who owes nothing (QA-d9): said once both are read, and never
	 * of the household, nor of the view that was left while the next is read. One paid off is on no list, its own
	 * owner's either, so it is drawn. */
	const away = $derived.by(() => {
		if (id === undefined || !data?.empty || page.isPlaceholderData || choice.view === HOUSEHOLD_VIEW) return undefined;
		if (!record.data || record.data.missing || record.data.drawn?.end.how === 'clear') return undefined;
		return { title: record.data.title, who: viewLabel(choice.view, people.data?.views) };
	});

	/** The list has been drawn: it stays, hidden, while a loan is open. */
	let listed = $state(false);
	$effect(() => {
		if (id === undefined) listed = true;
	});

	// The page's cascade plays once, as its figures first land; the list come back to stands where it is, and a loan
	// reveals on its own (MA-390 1c).
	let settled = $state(false);
	$effect(() => {
		if (data === undefined || settled) return;
		return afterReveal(() => {
			settled = true;
		});
	});
	const reveal = $derived(data !== undefined && !settled);
	const parts = $derived(data ? partsOf(data.summary) : undefined);
	/** The document drawn as the range and the islands, where it is one (MA-496). */
	const drawn = $derived(data?.drawn ? { ...data, drawn: data.drawn } : undefined);
	const ranged = $derived(drawn !== undefined);
	/** Read once, the first time there is a range to draw. */
	const reading = $derived(ranged ? import('#lib/components/debts/page/DebtsRange.svelte') : undefined);
	/** On a phone the picture is the whole page, and its sky goes up behind the heading. Said here, not asked by `:has()`:
	 * that would be asked again at every step of the walk. */
	const phone = $derived(width.width < CARD_FROM);
	const drawnOne = $derived(record.data !== undefined && !record.data.missing && !!record.data.drawn);
	/** A debt has the thing and the shade on its own page that it has on this one. */
	const look = $derived(drawn && id !== undefined ? looksOf(drawn.drawn.debts).get(id) : undefined);
	/** Its place while it is read, fetched when it is first drawn: a page with no range never asks for it. */
	let shape: Promise<typeof import('#lib/components/debts/page/RangeShape.svelte')> | undefined;
	const place = () => (shape ??= import('#lib/components/debts/page/RangeShape.svelte'));
</script>

{#snippet partsCard()}
	{#if parts}
		<PartsChart
			chart={parts}
			page="debts"
			onview={(v: string) => {
				choice.setView(v);
			}}
		/>
	{:else if !data}
		<PartsShape title="What we owe, part by part" />
	{/if}
{/snippet}

{#snippet recordPane()}
	{#if record.data?.missing}
		<Msg
			icon="file-question-mark"
			title="No record at this address"
			text="The link may be mistyped, or the record was deleted in the chat. A deleted record leaves every list and total; its events, audit rows and files are kept, and an admin can restore it in the chat."
		>
			<div class="flex flex-wrap gap-2">
				<a class="mp-btn mp-btn-tinted min-h-11" href={resolve('/debts')}>All debts</a>
				<a class="mp-btn mp-btn-plain" href={resolve(AUDIT)}>Open Audit</a>
			</div>
		</Msg>
	{:else if record.data}
		{#key record.data.id}
			<Sheet sheet={record.data} back={{ href: '/debts', label: 'All debts' }} wide={width.wide} {look} />
		{/key}
	{:else if record.isError}
		<Msg
			icon="refresh-cw"
			bad
			alert
			title="This record could not be read"
			text="Nothing is lost: the record is as it was. Try again in a moment."
		>
			<div class="flex flex-wrap gap-2">
				<button type="button" class="mp-btn mp-btn-tinted min-h-11" onclick={() => record.refetch()}>
					<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
				</button>
				<a class="mp-btn mp-btn-plain" href={resolve('/debts')}>All debts</a>
			</div>
		</Msg>
	{:else}
		<RecordShape back={{ href: '/debts', label: 'All debts' }} name={chosenRow?.name} wide={width.wide} />
		<p class="sr-only" aria-live="polite">Reading the record…</p>
	{/if}
{/snippet}

<!-- MA-496 (1d): the range and the islands, where the document can be drawn; until then the page as it was -->
{#snippet waiting()}
	{#await place() then read}<read.default />{/await}
{/snippet}
{#snippet range()}
	{#if drawn}
		{#await reading}
			{@render waiting()}
		{:then read}
			{#if read}
				<read.default
					page={drawn}
					{id}
					{kind}
					onview={(v: string) => {
						choice.setView(v);
					}}
				/>
			{/if}
		{/await}
	{:else}
		{@render waiting()}
	{/if}
{/snippet}

<!-- what we owe, loan by loan, beside its summary; one column on a phone -->
{#snippet list()}
	{#if !solo}<div class="contents" class:mp-reveal={reveal}>{@render partsCard()}</div>{/if}
	<div class="l5-ovw">
		<div class="lcol" class:mp-reveal={reveal}>
			{#if solo}{@render partsCard()}{/if}
			{#if solo && data}
				<SummaryHero hero={data.summary.hero} />
			{:else if solo}
				<SummaryShape chart />
			{/if}
			{#if data}
				{#if data.few}
					<ListPane groups={data.groups} base="/debts" label="The debts" asked={kind} />
				{:else}
					<KindsPane
						groups={data.groups}
						base="/debts"
						label="The debts, by kind"
						asked={kind}
						view={debtsView}
						of="of what we owe"
					/>
				{/if}
				{#if data.comingUp.length > 0}
					<section class="mp-card cpad" aria-labelledby="ad-coming">
						<div class="ctl">
							<h2 id="ad-coming" class="mp-hl m-0">Coming up</h2>
							<span class="mp-foot mp-ink2">payments and check-ins</span>
						</div>
						<DatedList rows={data.comingUp} title="Coming up" noun="payments and check-ins" />
					</section>
				{/if}
			{:else}
				<div class="lp" aria-hidden="true"><RowsShape n={4} /></div>
				<RowsShape n={3} title="Coming up" lead={false} />
				{#if solo}<p class="sr-only" aria-live="polite">Reading the debts…</p>{/if}
			{/if}
		</div>
		{#if !solo}
			<div class="rp" class:mp-reveal={reveal}>
				{#if data}
					{@const s = data.summary}
					<SummaryHero hero={s.hero} chart={s.runoff} />
					{#if s.byMember}
						<section class="mp-card cpad" aria-labelledby="ad-member">
							<div class="ctl">
								<h2 id="ad-member" class="mp-hl m-0">By member</h2>
								<span class="mp-foot mp-ink2">the joint mortgage counts half to each</span>
							</div>
							<div class="owe-t" role="table" aria-labelledby="ad-member">
								<div role="row" class="contents">
									<span role="columnheader" class="h l">Member</span>
									<span role="columnheader" class="h">Owes</span>
									<span role="columnheader" class="h">A month</span>
									<span role="columnheader" class="h">Interest left</span>
								</div>
								{#each s.byMember.rows as r (r.label)}
									<div role="row" class="contents">
										<span role="cell" class="l" class:t={r.total}>{r.label}</span>
										<span role="cell" class:t={r.total}><Money fig={r.owes} /></span>
										<span role="cell" class:t={r.total}><Money fig={r.month} /></span>
										<span role="cell" class:t={r.total}><Money fig={r.interest} /></span>
									</div>
								{/each}
							</div>
							<p class="ftn mp-foot mp-ink2 pp"><RecIcon name="info" small /><span>{s.byMember.note}</span></p>
						</section>
					{/if}
					{#if s.joint}
						<section class="mp-card cpad" aria-labelledby="ad-joint">
							<div class="ctl">
								<h2 id="ad-joint" class="mp-hl m-0">{s.joint.title}</h2>
								<span class="mp-foot mp-ink2">{s.joint.aside}</span>
							</div>
							<p class="mp-sub pp"><Words text={s.joint.text} /></p>
						</section>
					{/if}
					{#if s.card}
						<section class="mp-card cpad" aria-labelledby="ad-card">
							<div class="ctl">
								<h2 id="ad-card" class="mp-hl m-0">{s.card.title}</h2>
								<span class="mp-foot mp-ink2">{s.card.aside}</span>
							</div>
							<p class="mp-sub pp"><b>{s.card.lead}</b> <Words text={s.card.text} /></p>
							<DatedList rows={s.card.rows} title={s.card.title} noun="lines" />
							<p class="ftn mp-foot mp-ink2 pp"><RecIcon name="info" small /><span>{s.card.foot}</span></p>
						</section>
					{/if}
				{:else}
					<SummaryShape chart />
					<RowsShape n={3} title="By member" lead={false} />
					<p class="sr-only" aria-live="polite">Reading the debts…</p>
				{/if}
			</div>
		{/if}
	</div>
{/snippet}

<div
	class="mp-pagepad adp"
	class:dr-under-sky={phone && id === undefined && (ranged || (!data && !page.isError)) && !data?.empty}
	class:dl-under-sky={phone && id !== undefined && drawnOne && !away}
>
	<header class="mp-pagehead">
		<div class="hd-t">
			{#if solo && id && !away}
				<a class="crumb" href={resolve('/debts')}><ChevronLeft class="lc" aria-hidden="true" />Debts</a>
				<h1 id="page-title" class="mp-large ttl">
					{record.data?.missing ? 'Not found' : (record.data?.title ?? chosenRow?.name ?? 'Debts')}
				</h1>
				{#if record.data !== undefined || !record.isError}
					<p class="mp-foot mp-ink2 pp">{record.data ? record.data.sub : 'Reading the record'}</p>
				{/if}
			{:else}
				<h1 id="page-title" class="mp-large ttl">Debts</h1>
				{#if data !== undefined || !page.isError}
					<p class="mp-foot mp-ink2 pp">{data ? data.head : 'Reading the records'}</p>
				{/if}
			{/if}
		</div>
		<HeaderControls
			views={people.data?.views}
			rate={people.data?.rate}
			ask={id && record.data && !record.data.missing && !away ? debtAsk(record.data.title) : PAGE_ASKS.debts}
		/>
	</header>
	<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
	<PauseBanner />

	{#if id === undefined && !data && page.isError}
		<div class="solo">
			<Msg
				icon="refresh-cw"
				bad
				alert
				title="Debts could not be read"
				text="Nothing is lost: the records are as they were. Try again in a moment."
			>
				<button type="button" class="mp-btn mp-btn-tinted min-h-11" onclick={() => page.refetch()}>
					<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
				</button>
			</Msg>
		</div>
	{:else if away}
		<NotTheirs title={away.title} who={away.who} />
	{:else if data?.empty && id === undefined}
		<div class="solo">
			<div class="rec msg">
				<span class="mp-icontile"><RecIcon name="landmark" /></span>
				<div class="mtx">
					<h2 class="mp-t3 m-0">Nothing is owed</h2>
					<p class="mp-sub mp-ink2 pp">
						No loan, mortgage or card balance is on record. If you take one on, tell MyPaisa in the chat: who lends, the
						payment, and when it ends.
					</p>
				</div>
				{#if data.admin}
					<ul class="said"><li>“The mortgage with Nationwide, £1,456 a month.”</li></ul>
					<button
						type="button"
						class="mp-btn mp-btn-primary min-h-11"
						onclick={() => {
							shell.openChat();
						}}
					>
						<MessageCircle class="lc lc-s" aria-hidden="true" />Open the chat
					</button>
				{/if}
			</div>
		</div>
	{:else}
		{#if id !== undefined}<div class="rp" class:mp-reveal={record.data !== undefined}>{@render recordPane()}</div>{/if}
		{#if (id === undefined || listed) && !data?.empty}<div class="contents" hidden={id !== undefined}>
				{#if drawn !== undefined || !data}{@render range()}{:else}{@render list()}{/if}
			</div>{/if}
	{/if}
</div>
