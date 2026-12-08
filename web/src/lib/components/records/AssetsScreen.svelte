<script lang="ts">
	// Assets (MA-217; board Web v4 · Assets and debts 1a, item a, picked 1 Dec 2026; MA-381, board Web v5 · Lists 1a,
	// option a, picked 2 Dec 2026): the page opens on its kinds, never its rows, beside the summary: what we own, what
	// needs a look and what matures next. A kind opens in the page's own flow to its eight largest (five under 600 px),
	// then one line for the rest and "Show all", its page of its own; nothing scrolls inside a card. With 12 records or
	// fewer the page lists them all under their kinds. A chosen record opens beside the kinds from 700 px of page, its
	// own page under it; each has its own address, so Back works. Every figure is read through the wealth source's
	// queries, in the view and currency the head's pills set. Nothing is created or deleted here: that is the chat's.
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { MediaQuery } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Layers from '@lucide/svelte/icons/layers';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { assetQuery, assetsQuery, overviewQuery } from '#lib/api/queries.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { PAGE_ASKS, assetAsk } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import { NARROW_UNDER } from '#lib/components/lists/paging.ts';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Overview } from '#lib/wealth/overview.ts';
	import { NO_FILTERS, type LookRow } from '#lib/wealth/records.ts';
	import DatedRows from './DatedRows.svelte';
	import { assetsView } from './filters.svelte.ts';
	import KindsPane from './KindsPane.svelte';
	import ListPane from './ListPane.svelte';
	import Money from './Money.svelte';
	import Words from './Words.svelte';
	import Msg from './Msg.svelte';
	import { AUDIT } from './places.ts';
	import RecIcon from './RecIcon.svelte';
	import Sheet from './Sheet.svelte';
	import SummaryHero from './SummaryHero.svelte';

	let { id }: { id?: string | undefined } = $props();

	const source = useWealth();
	const choice = useHeaderChoice();
	const shell = useShell();
	/** Under 700 px of page the record is a page of its own. The page is the window under 1024 px, and is never under
	 * 700 px beside the sidebar. */
	const narrow = new MediaQuery('(max-width: 699px)', false);
	/** Under 600 px an opened kind shows five rows, not eight. */
	const phone = new MediaQuery(`(max-width: ${String(NARROW_UNDER - 1)}px)`, false);

	const page = createQuery(() => ({
		...assetsQuery(source, choice.view, choice.currency, NO_FILTERS),
		placeholderData: keepPreviousData
	}));
	const record = createQuery(() => ({
		...assetQuery(source, id ?? '', choice.currency),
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
	/** Needs a look: the few things to look at first; the rest wait in their kinds. */
	const look = $derived<LookRow[]>(data?.summary.look?.slice(0, 3) ?? []);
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

{#snippet skeletonRows(n: number)}
	{#each { length: n } as _, k (k)}
		<div class="sk-row" aria-hidden="true">
			<span class="mp-skel sk-lead"></span>
			<span class="sk-t"><span class="mp-skel h-3 w-3/4"></span><span class="mp-skel h-3 w-1/2"></span></span>
			<span class="sk-v"><span class="mp-skel h-3 w-16"></span></span>
		</div>
	{/each}
{/snippet}

{#snippet groupsPane()}
	{#if data?.few}
		<ListPane groups={data.groups} chosen={id} base="/assets" label="The records" />
	{:else if data}
		<KindsPane
			groups={data.groups}
			chosen={id}
			base="/assets"
			label="The records, by kind"
			narrow={phone.current}
			view={assetsView}
		/>
	{:else}
		<div class="l5-card l5-kinds" aria-busy="true" aria-label="The records, by kind">
			<div class="l5-ch"><span class="mp-skel h-4 w-24"></span></div>
			{@render skeletonRows(5)}
		</div>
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

{#snippet needsLook()}
	{#if look.length > 0}
		<section class="l5-card" aria-labelledby="ad-look" data-testid={TestIDs.listLook}>
			<div class="l5-ch">
				<h2 id="ad-look" class="mp-hl m-0">Needs a look · {String(data?.summary.look?.length ?? 0)}</h2>
				<span class="mp-foot mp-ink2">from the records</span>
			</div>
			{#each look as r (r.id)}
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
		<Sheet sheet={record.data} back={{ href: '/assets', label: 'All assets' }} />
	{:else if record.isError}
		<Msg
			icon="refresh-cw"
			bad
			alert
			title="This record could not be read"
			text="Nothing is lost: the record is as it was, and the list beside it is up to date. Try again in a moment."
		>
			<div class="flex flex-wrap gap-2">
				<button type="button" class="mp-btn mp-btn-tinted min-h-11" onclick={() => record.refetch()}>
					<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
				</button>
				<a class="mp-btn mp-btn-plain" href={resolve('/assets')}>All assets</a>
			</div>
		</Msg>
	{:else}
		<div class="rec" aria-busy="true" aria-label="Reading the record">
			<div class="sec">
				<span class="mp-skel h-3 w-40"></span>
				<span class="mp-skel h-6 w-64"></span>
				<span class="mp-skel h-8 w-48"></span>
				<span class="mp-skel h-3 w-full"></span>
			</div>
			<div class="sec"><span class="mp-skel h-40 w-full"></span></div>
			<div class="sec"><span class="mp-skel h-16 w-full"></span></div>
		</div>
		<p class="sr-only" aria-live="polite">Reading the record…</p>
	{/if}
{/snippet}

<div class="mp-pagepad adp">
	<header class="mp-pagehead">
		<div class="hd-t">
			{#if solo && id}
				<a class="crumb" href={resolve('/assets')}><ChevronLeft class="lc" aria-hidden="true" />Assets</a>
				<h1 id="page-title" class="mp-large ttl">
					{record.data?.missing ? 'Not found' : (record.data?.title ?? chosenRow?.name ?? 'Assets')}
				</h1>
				<p class="mp-foot mp-ink2 pp">
					{record.data ? record.data.sub : record.isError ? 'Illustrative figures' : 'Reading the record'}
				</p>
			{:else}
				<h1 id="page-title" class="mp-large ttl">Assets</h1>
				<p class="mp-foot mp-ink2 pp">
					{data ? data.head : page.isError ? 'Illustrative figures' : 'Reading the records · Illustrative figures'}
				</p>
			{/if}
		</div>
		<HeaderControls
			views={people.data?.views}
			rate={people.data?.rate}
			ask={id && record.data && !record.data.missing ? assetAsk(record.data.title) : PAGE_ASKS.assets}
		/>
	</header>
	<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
	<PauseBanner />

	{#if !data && page.isError}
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
	{:else if data?.empty}
		{@render empty(data.admin, data.adminName)}
	{:else if solo && id}
		<div class="rp">{@render recordPane()}</div>
	{:else if solo}
		<div class="l5-colm">
			{#if data}<SummaryHero hero={data.summary.hero} />{:else}<div
					class="mp-skel sk-hero"
					aria-hidden="true"
				></div>{/if}
			{@render stale()}
			{@render needsLook()}
			{@render groupsPane()}
		</div>
	{:else if id}
		<div class="two">
			<div class="lcol">{@render groupsPane()}</div>
			<div class="rp">{@render recordPane()}</div>
		</div>
	{:else}
		<div class="l5-ovw">
			<div class="l5-colm">{@render groupsPane()}</div>
			<div class="l5-cols rp">
				{#if data}
					{@const s = data.summary}
					{@render stale()}
					<SummaryHero hero={s.hero} />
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
					{#if s.maturing.rows.length > 0}
						<section class="mp-card cpad" aria-labelledby="ad-maturing">
							<div class="ctl">
								<h2 id="ad-maturing" class="mp-hl m-0">Maturing next</h2>
								<span class="mp-foot mp-ink2">
									{s.maturing.rows.length > 5 ? `5 of ${String(s.maturing.rows.length)}` : 'from the records'}
								</span>
							</div>
							<DatedRows rows={s.maturing.rows.slice(0, 5)} />
							<p class="mp-foot mp-ink2 pp">{s.maturing.foot}</p>
						</section>
					{/if}
					{#if s.whose}
						<section class="mp-card cpad" aria-labelledby="ad-whose">
							<div class="ctl">
								<h2 id="ad-whose" class="mp-hl m-0">{s.whose.title}</h2>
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
								{#each [...s.whose.members, ...s.whose.places] as m (m.label)}
									<div>
										<span class="mp-foot mp-ink2">{m.label}</span>
										<span class="mp-hl nowrap"><Money fig={m.fig} /></span>
										<span class="mp-foot mp-ink2"><Words text={m.note} /></span>
									</div>
								{/each}
							</div>
							{#if s.whose.foot}<p class="mp-foot mp-ink2 pp">{s.whose.foot}</p>{/if}
						</section>
					{/if}
				{:else}
					<div aria-busy="true" class="flex flex-col gap-5" aria-label="Reading the records">
						<div class="mp-skel sk-hero"></div>
						<div class="mp-skel h-48 rounded-[var(--mp-r-card)]"></div>
					</div>
					<p class="sr-only" aria-live="polite">Reading the records…</p>
				{/if}
			</div>
		</div>
	{/if}
</div>
