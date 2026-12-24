<script lang="ts">
	// Assets (MA-217; board Web v4 · Assets and debts 1a, item a, picked 1 Dec 2026; MA-381, board Web v5 · Lists 1a,
	// option a, picked 2 Dec 2026): the page opens on its kinds, never its rows, beside the summary: what we own, what
	// needs a look and what matures next. A kind opens in the page's own flow: five rows or fewer whole, else its three
	// largest, one line for the rest and "Show all", which opens them over the page (MA-465); nothing scrolls inside a
	// card. `/assets/kind/<kind>` is this page with that kind's list open. With 12 records or fewer no kind folds away. A
	// chosen record takes the whole page at every width (MA-473, 1a, picked 23 Dec 2026: "The detail screen needs to
	// hold the full screen, and then I can come back"), on two sides from 900 px; each has its own address, so Back works.
	// The list stays as it was left, out of sight, so coming back finds the same kind, step and place. Every figure is
	// read through the wealth source's queries, in the view and currency the head's pills set. Nothing is created or deleted here: that is the chat's.
	// While it is read it shows its own cards' shapes, a record its name at once, then each column reveals in one
	// cascade (MA-390 1c). The summary counts how each XIRR is worked out (MA-217, 2c). It never says its figures are
	// illustrative (MA-217 Q3). In api mode a viewer is refused Assets until MA-396 (S2), and the page says so in place.
	// MA-446 (option A): above the kinds and the summary, What it is made of: one bar of the whole, split by kind or by
	// owner, each part tapped open in its panel (`PartsChart`); it shows while the summary carries it.
	// MA-459 (Investments 1a): every investment together, at /assets/investments, takes the page as a record does; an
	// account's way back goes there.
	// MA-469 (option 1c, picked 22 Dec 2026): first after what we own, the money trail of the investments and deposits,
	// or of the one open in the list, with the records behind the step picked. What it is made of moved under it.
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { onMount } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Layers from '@lucide/svelte/icons/layers';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { assetQuery, assetsQuery, investmentsQuery, overviewQuery } from '#lib/api/queries.ts';
	import { viewerRefusal } from '#lib/api/wealth-api.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { afterReveal } from '#lib/components/home/count.ts';
	import { INVESTMENTS_ASK, PAGE_ASKS, assetAsk } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Overview } from '#lib/wealth/overview.ts';
	import { NO_FILTERS, type LookRow } from '#lib/wealth/records.ts';
	import DatedList from './DatedList.svelte';
	import InvestmentsPane from './InvestmentsPane.svelte';
	import InvestmentsShape from './InvestmentsShape.svelte';
	import { assetsView } from './filters.svelte.ts';
	import KindsPane from './KindsPane.svelte';
	import KindsShape from './KindsShape.svelte';
	import ListPane from './ListPane.svelte';
	import MethodsCard from './MethodsCard.svelte';
	import Money from './Money.svelte';
	import PartsChart from './PartsChart.svelte';
	import { partsOf } from './parts.ts';
	import PartsShape from './PartsShape.svelte';
	import TrailCard from './TrailCard.svelte';
	import Words from './Words.svelte';
	import Msg from './Msg.svelte';
	import { AUDIT } from './places.ts';
	import RecIcon from './RecIcon.svelte';
	import RecordShape from './RecordShape.svelte';
	import RowsShape from './RowsShape.svelte';
	import Sheet from './Sheet.svelte';
	import SummaryHero from './SummaryHero.svelte';
	import SummaryShape from './SummaryShape.svelte';

	let {
		id,
		kind,
		investments = false
	}: {
		id?: string | undefined;
		/** The kind the address names, whose list opens over the page. */
		kind?: string | undefined;
		/** Every investment together is open, in a record's place. */
		investments?: boolean;
	} = $props();

	const source = useWealth();
	const choice = useHeaderChoice();
	const shell = useShell();
	/** Under 700 px of page the record's name is the page's own title. The page is the window under 1024 px, and is never
	 * under 700 px beside the sidebar. */
	const narrow = new MediaQuery('(max-width: 699px)', false);
	const width = new PageWidth();
	onMount(() => width.follow(document.getElementById('main')));

	const page = createQuery(() => ({
		...assetsQuery(source, choice.view, choice.currency, NO_FILTERS),
		placeholderData: keepPreviousData
	}));
	const record = createQuery(() => ({
		...assetQuery(source, id ?? '', choice.currency),
		enabled: id !== undefined
	}));
	const every = createQuery(() => ({
		...investmentsQuery(source, choice.view, choice.currency),
		enabled: investments,
		placeholderData: keepPreviousData
	}));
	const people = createQuery(() => ({
		...overviewQuery(source, choice.view, choice.currency),
		placeholderData: keepPreviousData,
		select: (o: Overview) => ({ views: o.views, rate: o.hero.rate })
	}));

	const data = $derived(page.data);
	const chosenRow = $derived(id ? data?.groups.flatMap((g) => g.rows).find((r) => r.id === id) : undefined);
	const solo = $derived(narrow.current);

	// The page's cascade plays once, as its figures first land; the list come back to stands where it is, and a record
	// reveals on its own (MA-390 1c).
	let settled = $state(false);
	$effect(() => {
		if (data === undefined || settled) return;
		return afterReveal(() => {
			settled = true;
		});
	});
	const reveal = $derived(data !== undefined && !settled);
	const look = $derived<LookRow[]>(data?.summary.look ?? []);
	/** A viewer's refusal (403 `not_for_viewers`, MA-217 S2), said in the page's place: trying again changes nothing. */
	const refused = $derived(
		viewerRefusal(page.error) ?? viewerRefusal(record.error) ?? (investments ? viewerRefusal(every.error) : undefined)
	);
	/** A record, or every investment, is open: it has the page to itself. */
	const open = $derived(id !== undefined || investments);
	/** The list has been drawn: it stays, hidden, while a record is open. */
	let listed = $state(false);
	$effect(() => {
		if (!open) listed = true;
	});
	const read = $derived(investments ? every.data !== undefined : record.data !== undefined);
	/** Where the phone's crumb goes: an investment account's to every investment, any other's to Assets. */
	const crumb = $derived(record.data?.back ?? { href: '/assets' as const, label: 'Assets' });
	const parts = $derived(data ? partsOf(data.summary) : undefined);
	/** The kind open in the list, when it has a money trail of its own. */
	const openKind = $derived(data?.few ? undefined : data?.groups.find((g) => g.id === assetsView.open && g.trail));
	const trail = $derived(openKind?.trail ?? data?.trail);
</script>

{#snippet empty(admin: boolean, adminName: string)}
	<div class="solo">
		{#if admin}
			<div class="rec msg">
				<span class="mp-icontile"><RecIcon name="wallet" /></span>
				<div class="mtx">
					<h2 class="mp-t3 m-0">Nothing owned is on record yet</h2>
					<p class="mp-sub mp-ink2 pp">
						Tell MyPaisa about one thing you own, the way you would to a friend. It asks only what is missing, one thing
						at a time, and nothing is saved until you Confirm.
					</p>
				</div>
				<ul class="said">
					<li>“£5,000 in Monzo savings, instant access.”</li>
					<li>“Our flat in Pune, bought for 65 lakh in 2015.”</li>
				</ul>
				<button
					type="button"
					class="mp-btn mp-btn-primary min-h-11"
					onclick={() => {
						shell.openChat();
					}}
				>
					<MessageCircle class="lc lc-s" aria-hidden="true" />Open the chat
				</button>
			</div>
			<div class="mp-card cpad">
				<div class="ctl">
					<h2 class="mp-hl m-0">Or start from one of these</h2>
					<span class="mp-foot mp-ink2">each opens the chat</span>
				</div>
				<div class="flex flex-col">
					{#each [{ icon: 'piggy-bank', title: 'A savings account or cash', note: 'Which bank, and roughly how much' }, { icon: 'house', title: 'A property, in the UK or India', note: 'Where, whose, and what it is worth to you' }, { icon: 'file-text', title: 'A statement or a screenshot', note: 'A PDF, CSV or picture; the agent reads it and asks' }] as s (s.title)}
						<button
							type="button"
							class="start"
							onclick={() => {
								if (s.icon === 'file-text') shell.attachFile();
								else shell.openChat();
							}}
						>
							<span class="mp-icontile tl"><RecIcon name={s.icon} small /></span>
							<span class="rt">
								<span class="mp-sub mp-w6">{s.title}</span><span class="mp-foot mp-ink2">{s.note}</span>
							</span>
							<span class="go"><span>Open in chat</span><ChevronRight class="lc" aria-hidden="true" /></span>
						</button>
					{/each}
				</div>
				<p class="mp-foot mp-ink2 pp">
					No form here creates a record: each of these starts a conversation, and only Confirm saves.
				</p>
			</div>
		{:else}
			<Msg
				icon="wallet"
				title="Nothing owned is on record yet"
				text="{adminName}, the household’s admin, adds records in the chat. They show here as they arrive; nothing is added on this screen."
			/>
		{/if}
	</div>
{/snippet}

{#snippet groupsPane()}
	{#if data?.few}
		<ListPane groups={data.groups} base="/assets" label="The records" asked={kind} />
	{:else if data}
		<KindsPane groups={data.groups} base="/assets" label="The records, by kind" asked={kind} view={assetsView} />
	{:else}
		<KindsShape />
	{/if}
{/snippet}

{#snippet partsCard()}
	{#if parts}
		<PartsChart
			chart={parts}
			page="assets"
			onview={(v: string) => {
				choice.setView(v);
			}}
		/>
	{:else if !data}
		<PartsShape title="What it is made of" />
	{/if}
{/snippet}

{#snippet trailCard()}
	{#if trail && data}
		{#key openKind?.id}
			<TrailCard
				{trail}
				rows={openKind?.rows ?? data.groups.flatMap((g) => g.rows)}
				onAll={openKind
					? () => {
							assetsView.toggle(openKind.id);
						}
					: undefined}
			/>
		{/key}
	{:else if !data}
		<RowsShape n={4} title="How it got here" />
	{/if}
{/snippet}

{#snippet whoseCard()}
	{#if data?.summary.whose}
		{@const whose = data.summary.whose}
		<section class="mp-card cpad" aria-labelledby="ad-whose">
			<div class="ctl">
				<h2 id="ad-whose" class="mp-hl m-0">{whose.title}</h2>
				<span class="mp-foot mp-ink2">
					in {data.currency === 'INR'
						? 'rupees'
						: data.currency === 'USD'
							? 'dollars'
							: data.currency === 'EUR'
								? 'euros'
								: 'pounds'}
				</span>
			</div>
			<div class="split2">
				{#each [...whose.members, ...whose.places] as m (m.label)}
					<div>
						<span class="mp-foot mp-ink2">{m.label}</span>
						<span class="mp-hl nowrap"><Money fig={m.fig} /></span>
						<span class="mp-foot mp-ink2"><Words text={m.note} /></span>
					</div>
				{/each}
			</div>
			{#if whose.foot}<p class="mp-foot mp-ink2 pp">{whose.foot}</p>{/if}
		</section>
	{/if}
{/snippet}

{#snippet stale()}
	{#if data?.summary.stale}
		<div class="note4 warn" role="note">
			<RecIcon name="clock" />
			<div class="nb">
				<span class="mp-sub mp-w6 nt">{data.summary.stale.title}</span>
				<span class="mp-foot">{data.summary.stale.text}</span>
			</div>
		</div>
	{/if}
{/snippet}

{#snippet lookRows(rows: readonly LookRow[])}
	{#each rows as r (r.id)}
		<a
			class="l5-att"
			href={'record' in r.to
				? resolve('/assets/[id]', { id: r.to.record })
				: resolve('/assets/kind/[kind]', { kind: r.to.kind })}
		>
			<span class="mp-icontile mp-pause"><RecIcon name={r.icon} /></span>
			<span class="rt">
				<span class="mp-sub mp-w6">{r.title}</span>
				<span class="mp-foot mp-ink2"><Words text={r.note} /></span>
			</span>
			<ChevronRight class="lc chv2" aria-hidden="true" />
		</a>
	{/each}
{/snippet}

{#snippet needsLook()}
	{#if look.length > 0}
		<section class="l5-card" aria-labelledby="ad-look" data-testid={TestIDs.listLook}>
			<div class="l5-ch">
				<h2 id="ad-look" class="mp-hl m-0">Needs a look · {String(look.length)}</h2>
				<span class="mp-foot mp-ink2">from the records</span>
			</div>
			{@render lookRows(look.slice(0, keptCount(look.length)))}
			{#if look.length > keptCount(look.length)}
				<div class="l5-more">
					<ShowAll title="Needs a look" noun="things" groups={[{ id: 'all', rows: look }]} rows={lookRows} />
				</div>
			{/if}
		</section>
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
				<a class="mp-btn mp-btn-tinted min-h-11" href={resolve('/assets')}>All assets</a>
				<a class="mp-btn mp-btn-plain" href={resolve(AUDIT)}>Open Audit</a>
			</div>
		</Msg>
	{:else if record.data}
		{#key record.data.id}
			<Sheet sheet={record.data} back={{ href: '/assets', label: 'All assets' }} wide={width.wide} />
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
				<a class="mp-btn mp-btn-plain" href={resolve('/assets')}>All assets</a>
			</div>
		</Msg>
	{:else}
		<RecordShape back={{ href: '/assets', label: 'All assets' }} name={chosenRow?.name} wide={width.wide} />
		<p class="sr-only" aria-live="polite">Reading the record…</p>
	{/if}
{/snippet}

{#snippet investmentsPane()}
	{#if every.data}
		<InvestmentsPane page={every.data} wide={width.wide} />
	{:else if every.isError}
		<Msg
			icon="refresh-cw"
			bad
			alert
			title="The investments could not be read"
			text="Nothing is lost: the records are as they were. Try again in a moment."
		>
			<div class="flex flex-wrap gap-2">
				<button type="button" class="mp-btn mp-btn-tinted min-h-11" onclick={() => every.refetch()}>
					<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
				</button>
				<a class="mp-btn mp-btn-plain" href={resolve('/assets')}>All assets</a>
			</div>
		</Msg>
	{:else}
		<InvestmentsShape wide={width.wide} />
		<p class="sr-only" aria-live="polite">Reading the investments…</p>
	{/if}
{/snippet}

{#snippet pane()}
	{#if investments}{@render investmentsPane()}{:else}{@render recordPane()}{/if}
{/snippet}

<!-- what we own, by kind, beside its summary; one column on a phone -->
{#snippet list()}
	{#if solo}
		<div class="l5-colm" class:mp-reveal={reveal}>
			{#if data}<SummaryHero hero={data.summary.hero} />{:else}<SummaryShape />{/if}
			{@render stale()}
			{@render trailCard()}
			{#if data}{@render needsLook()}{:else}<RowsShape n={3} title="Needs a look" />{/if}
			{@render groupsPane()}
			{@render partsCard()}
		</div>
		{#if !data}<p class="sr-only" aria-live="polite">Reading the records…</p>{/if}
	{:else}
		<div class="l5-ovw" class:trl-page={trail !== undefined}>
			<div class="l5-colm" class:mp-reveal={reveal}>
				{@render groupsPane()}
				{@render partsCard()}
				{@render whoseCard()}
			</div>
			<div class="l5-cols rp" class:mp-reveal={reveal}>
				{#if data}
					{@const s = data.summary}
					{@render stale()}
					<SummaryHero hero={s.hero} />
					{@render trailCard()}
					{#if data.few}
						<div class="note4" role="note">
							<Layers class="lc" aria-hidden="true" />
							<div class="nb">
								<span class="mp-sub mp-w6">{data.few.title}</span>
								<span class="mp-foot mp-ink2">{data.few.text}</span>
							</div>
						</div>
					{/if}
					{@render needsLook()}
					{#if s.methods}<MethodsCard methods={s.methods} />{/if}
					{#if s.maturing.rows.length > 0}
						<section class="mp-card cpad" aria-labelledby="ad-maturing">
							<div class="ctl">
								<h2 id="ad-maturing" class="mp-hl m-0">Maturing next</h2>
								<span class="mp-foot mp-ink2">from the records</span>
							</div>
							<DatedList rows={s.maturing.rows} title="Maturing next" noun="records" />
							<p class="mp-foot mp-ink2 pp">{s.maturing.foot}</p>
						</section>
					{/if}
				{:else}
					<SummaryShape />
					{@render trailCard()}
					<RowsShape n={3} title="Needs a look" />
					<RowsShape n={4} title="Maturing next" />
					<p class="sr-only" aria-live="polite">Reading the records…</p>
				{/if}
			</div>
		</div>
	{/if}
{/snippet}

<div class="mp-pagepad adp">
	<header class="mp-pagehead">
		<div class="hd-t">
			{#if solo && investments}
				<a class="crumb" href={resolve('/assets')}><ChevronLeft class="lc" aria-hidden="true" />Assets</a>
				<h1 id="page-title" class="mp-large ttl">Investments</h1>
				{#if every.data === undefined && !every.isError}
					<p class="mp-foot mp-ink2 pp">Reading the investments</p>
				{/if}
			{:else if solo && id}
				<a class="crumb" href={resolve(crumb.href)}>
					<ChevronLeft class="lc" aria-hidden="true" />{crumb.label}
				</a>
				<h1 id="page-title" class="mp-large ttl">
					{record.data?.missing ? 'Not found' : (record.data?.title ?? chosenRow?.name ?? 'Assets')}
				</h1>
				{#if record.data !== undefined || !record.isError}
					<p class="mp-foot mp-ink2 pp">{record.data ? record.data.sub : 'Reading the record'}</p>
				{/if}
			{:else}
				<h1 id="page-title" class="mp-large ttl">Assets</h1>
				{#if data !== undefined || !page.isError}
					<p class="mp-foot mp-ink2 pp">{data ? data.head : 'Reading the records'}</p>
				{/if}
			{/if}
		</div>
		<HeaderControls
			views={people.data?.views}
			rate={people.data?.rate}
			ask={investments
				? INVESTMENTS_ASK
				: id && record.data && !record.data.missing
					? assetAsk(record.data.title)
					: PAGE_ASKS.assets}
		/>
	</header>
	<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
	<PauseBanner />

	{#if refused !== undefined}
		<div class="solo">
			<Msg
				icon="lock"
				title={refused}
				text="Home shows what the household owns and owes. Ask about any figure in the chat."
			>
				<a class="mp-btn mp-btn-tinted min-h-11" href={resolve('/')}>Home</a>
			</Msg>
		</div>
	{:else if !open && !data && page.isError}
		<div class="solo">
			<Msg
				icon="refresh-cw"
				bad
				alert
				title="Assets could not be read"
				text="Nothing is lost: the records are as they were. Try again in a moment."
			>
				<button type="button" class="mp-btn mp-btn-tinted min-h-11" onclick={() => page.refetch()}>
					<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
				</button>
			</Msg>
		</div>
	{:else if data?.empty && !investments}
		{@render empty(data.admin, data.adminName)}
	{:else if data?.empty}
		<div class="rp" class:mp-reveal={read}>{@render pane()}</div>
	{:else}
		{#if open}<div class="rp" class:mp-reveal={read}>{@render pane()}</div>{/if}
		{#if !open || listed}<div class="contents" hidden={open}>{@render list()}</div>{/if}
	{/if}
</div>
