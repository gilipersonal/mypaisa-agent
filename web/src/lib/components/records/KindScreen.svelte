<script lang="ts">
	// All of one kind, a page of its own (MA-381, board Web v5 · Lists 1a, 2): "Show all 34 deposits" opens a page, not a
	// box. A search, an order and the Country filter; the rows under the periods they mature in while the order is
	// Matures soonest, each period a card with how many and how much; and the next twenty added to the page on request,
	// where the button was, so the page does not jump and nothing scrolls inside a card. Beside them the kind's total, its
	// share and its periods. Back returns to the page with the kind still open. Search, order and filter change the view
	// only; nothing is created here. While it is read its name is there at once and its rows and total are their own
	// shapes; then the cards reveal in one cascade (MA-390 1c).
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { assetsQuery, debtsQuery, overviewQuery } from '#lib/api/queries.ts';
	import { viewerRefusal } from '#lib/api/wealth-api.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { afterReveal } from '#lib/components/home/count.ts';
	import { PAGE_ASKS } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import PillChoice from '#lib/components/header/PillChoice.svelte';
	import NextRows from '#lib/components/lists/NextRows.svelte';
	import { matching, pageCount, underGroups } from '#lib/components/lists/paging.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Overview } from '#lib/wealth/overview.ts';
	import type { KindPeriod, ListGroup } from '#lib/wealth/records.ts';
	import { assetsView } from './filters.svelte.ts';
	import {
		ORDER_TITLE,
		inOrder,
		isAssetKind,
		isDebtKind,
		kindCount,
		kindHead,
		kindName,
		kindNoun,
		kindTitle,
		ordersFor,
		rowText,
		type RowOrder
	} from './kinds.ts';
	import Money from './Money.svelte';
	import Msg from './Msg.svelte';
	import RecordRow from './RecordRow.svelte';
	import RowsShape from './RowsShape.svelte';

	let { which, kind }: { which: 'assets' | 'debts'; kind: string } = $props();

	const source = useWealth();
	const choice = useHeaderChoice();
	const phone = new MediaQuery('(max-width: 599px)', false);
	const base = $derived(which === 'assets' ? '/assets' : '/debts');
	const known = $derived(which === 'assets' ? isAssetKind(kind) : isDebtKind(kind));

	const assets = createQuery(() => ({
		...assetsQuery(source, choice.view, choice.currency, {
			kind: isAssetKind(kind) ? kind : 'all',
			country: assetsView.filters.country,
			matures: 'any'
		}),
		enabled: which === 'assets' && isAssetKind(kind),
		placeholderData: keepPreviousData
	}));
	const debts = createQuery(() => ({
		...debtsQuery(source, choice.view, choice.currency),
		enabled: which === 'debts' && isDebtKind(kind),
		placeholderData: keepPreviousData
	}));
	const people = createQuery(() => ({
		...overviewQuery(source, choice.view, choice.currency),
		placeholderData: keepPreviousData,
		select: (o: Overview) => ({ views: o.views, rate: o.hero.rate })
	}));

	const page = $derived(which === 'assets' ? assets : debts);
	const group = $derived<ListGroup | undefined>(page.data?.groups.find((g) => g.id === kind));
	const periods = $derived<readonly KindPeriod[]>(which === 'assets' ? (assets.data?.periods ?? []) : []);
	const countryMenu = $derived(which === 'assets' ? assets.data?.menus.find((m) => m.id === 'country') : undefined);
	const noMatch = $derived(which === 'assets' ? assets.data?.noMatch : undefined);
	/** A viewer's refusal on Assets in api mode (MA-217 S2, until MA-396), said in the page's place. */
	const refused = $derived(which === 'assets' ? viewerRefusal(assets.error) : undefined);

	let query = $state('');
	let picked = $state<RowOrder | undefined>(undefined);
	const orders = $derived(group ? ordersFor(group.rows) : (['largest'] as RowOrder[]));
	const order = $derived<RowOrder>(picked ?? (orders.includes('soonest') ? 'soonest' : 'largest'));

	const rows = $derived(group ? inOrder(matching(group.rows, query, rowText), order) : []);
	/** The next twenty asked for, counted for this search, order and filter only: a new one starts again at twenty. */
	const key = $derived(`${query}|${order}|${assetsView.filters.country}|${choice.view}`);
	let asked = $state({ key: '', n: 0 });
	const steps = $derived(asked.key === key ? asked.n : 0);
	const count = $derived(pageCount(steps, rows.length));
	const visible = $derived(rows.slice(0, count));
	const grouped = $derived(order === 'soonest' && query.trim() === '' && periods.length > 0);
	const sections = $derived(
		grouped ? underGroups(visible, periods, (r) => r.period) : [{ group: undefined, rows: visible }]
	);
	const noun = $derived(group ? kindNoun(group) : { one: 'record', many: 'records' });
	const title = $derived(group ? kindName(group) : 'Not found');

	let list: HTMLElement | undefined = $state();

	// The page's cascade plays once, as its rows first land; a search that regroups them redraws them in place (MA-390 1c).
	let settled = $state(false);
	$effect(() => {
		if (group === undefined || settled) return;
		return afterReveal(() => {
			settled = true;
		});
	});
	const reveal = $derived(group !== undefined && !settled);

	async function more() {
		const from = count;
		asked = { key, n: steps + 1 };
		await tick();
		list?.querySelectorAll<HTMLElement>('a.rr')[from]?.focus();
	}
</script>

<div class="mp-pagepad adp" data-testid={TestIDs.kindPage}>
	<header class="mp-pagehead">
		<div class="hd-t">
			<a class="crumb" href={resolve(base)}>
				<ChevronLeft class="lc" aria-hidden="true" />{which === 'assets' ? 'Assets' : 'Debts'}
			</a>
			<h1 id="page-title" class="mp-large ttl">{known ? (group ? title : kindTitle(kind)) : 'Not found'}</h1>
			{#if group !== undefined || (known && !page.data && !page.isError)}
				<p class="mp-foot mp-ink2 pp">{group ? kindHead(group, grouped, order) : 'Reading the records'}</p>
			{/if}
		</div>
		<HeaderControls
			views={people.data?.views}
			rate={people.data?.rate}
			ask={which === 'assets' ? PAGE_ASKS.assets : PAGE_ASKS.debts}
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
	{:else if !known || (page.data && !group && !noMatch)}
		<div class="solo">
			<Msg
				icon="file-question-mark"
				title="Nothing of this kind is here"
				text="The link may be mistyped, or nothing of this kind is on record in this view. New records are added in the chat."
			>
				<a class="mp-btn mp-btn-tinted min-h-11" href={resolve(base)}>
					All {which === 'assets' ? 'assets' : 'debts'}
				</a>
			</Msg>
		</div>
	{:else if !page.data && page.isError}
		<div class="solo">
			<Msg
				icon="refresh-cw"
				bad
				alert
				title="This list could not be read"
				text="Nothing is lost: the records are as they were. Try again in a moment."
			>
				<button type="button" class="mp-btn mp-btn-tinted min-h-11" onclick={() => page.refetch()}>
					<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
				</button>
			</Msg>
		</div>
	{:else}
		<div class="l5-ovw">
			<div class="l5-colm">
				<div class="l5-tools" role="group" aria-label="Search, order and filter">
					<label class="l5-search" class:on={query !== ''}>
						<Search class="lc" aria-hidden="true" />
						<span class="sr-only">Search {group ? String(kindCount(group)) : ''} {noun.many}</span>
						<input
							type="search"
							class="l5-q mp-foot"
							placeholder="Search {group ? String(kindCount(group)) : ''} {noun.many}"
							autocomplete="off"
							data-testid={TestIDs.kindSearch}
							bind:value={query}
						/>
						{#if query !== ''}
							<button
								type="button"
								class="l5-x"
								aria-label="Clear the search"
								onclick={() => {
									query = '';
								}}
							>
								<X class="lc" aria-hidden="true" />
							</button>
						{/if}
					</label>
					<span data-testid={TestIDs.kindOrder}>
						<PillChoice
							value={order}
							rows={orders.map((o) => ({ id: o, title: ORDER_TITLE[o] }))}
							heading="Order"
							label="Order: {ORDER_TITLE[order]}. Change it"
							pillClass="vpill sm"
							compact={phone.current}
							onChoose={(o: string) => {
								picked = o as RowOrder;
							}}
						>
							{#snippet pill()}<ArrowUpDown class="lc ord" aria-hidden="true" /><span>
									{ORDER_TITLE[order]}
								</span>{/snippet}
						</PillChoice>
					</span>
					{#if countryMenu}
						{@const m = countryMenu}
						<PillChoice
							value={m.value}
							rows={m.options.map((o) => ({ id: o.id, title: o.title, sub: o.sub, code: String(o.count) }))}
							heading={m.heading}
							label="{m.label}: {m.valueLabel ?? 'all'}. Change it"
							pillClass="vpill sm fp{m.valueLabel !== undefined ? ' on' : ''}"
							compact={phone.current}
							footer={m.footer}
							onChoose={(c: string) => {
								assetsView.set({ country: c as typeof assetsView.filters.country });
							}}
						>
							{#snippet pill()}<span>{m.valueLabel ?? m.label}</span>{/snippet}
						</PillChoice>
					{/if}
				</div>
				<p class="sr-only" aria-live="polite">
					{query.trim() === '' ? '' : `${String(rows.length)} of ${String(group?.rows.length ?? 0)} match`}
				</p>

				{#if noMatch}
					<Msg icon="search-x" title="No record matches" text={noMatch.line}>
						<button
							type="button"
							class="mp-btn mp-btn-tinted min-h-11"
							onclick={() => {
								assetsView.clear();
							}}
						>
							Clear the filter
						</button>
					</Msg>
				{:else if !group}
					<div class="l5-card l5-grp" aria-hidden="true">
						<div class="l5-gh">
							<i class="mp-skel skl skl-sub w-32"></i>
							<i class="mp-skel skl skl-foot w-20"></i>
						</div>
						<RowsShape n={6} />
					</div>
					<p class="sr-only" aria-live="polite">Reading the {kindTitle(kind).toLowerCase()}…</p>
				{:else if rows.length === 0}
					<Msg
						icon="search-x"
						title="No {noun.one} matches “{query.trim()}”"
						text="The search reads each record’s name and the line under it. It changes the view only."
					>
						<button
							type="button"
							class="mp-btn mp-btn-tinted min-h-11"
							onclick={() => {
								query = '';
							}}
						>
							Clear the search
						</button>
					</Msg>
				{:else}
					<div class="l5-colm" class:mp-reveal={reveal} bind:this={list}>
						{#each sections as s (s.group?.id ?? 'all')}
							<section class="l5-card l5-grp" aria-label={s.group?.label ?? title}>
								{#if s.group}
									<div class="l5-gh">
										<h2 class="mp-sub mp-w6 m-0">{s.group.label}</h2>
										<span class="mp-foot mp-ink2 nowrap">
											{String(s.group.count)} · <Money fig={s.group.total} />
										</span>
									</div>
								{/if}
								{#each s.rows as r (r.id)}
									<RecordRow row={r} {base} chosen={undefined} />
								{/each}
							</section>
						{/each}
					</div>
					<NextRows
						left={rows.length - count}
						{noun}
						testid={TestIDs.kindNext}
						onMore={() => {
							void more();
						}}
					/>
				{/if}
			</div>

			<div class="l5-cols" class:mp-reveal={reveal}>
				{#if !group && !noMatch}
					<div class="l5-card" aria-hidden="true">
						<div class="l5-ch">
							<span class="mp-hl">{kindTitle(kind)}</span>
							<i class="mp-skel skl skl-foot w-12"></i>
						</div>
						<div class="l5-pad">
							<i class="mp-skel skl skl-big w-40"></i>
							<i class="mp-skel skl skl-foot w-3/4"></i>
							{#each ['w-3/5', 'w-2/5', 'w-1/4'] as w (w)}
								<div class="l5-pr">
									<i class="mp-skel skl skl-foot w-16"></i>
									<i class="mp-skel skl l5-bar thin {w}"></i>
									<i class="mp-skel skl skl-foot w-20"></i>
								</div>
							{/each}
						</div>
					</div>
				{:else if group}
					<section class="l5-card" aria-labelledby="kind-sum">
						<div class="l5-ch">
							<h2 id="kind-sum" class="mp-hl m-0">{title}</h2>
							<span class="mp-foot mp-ink2">all {String(kindCount(group))}</span>
						</div>
						<div class="l5-pad">
							<div class="l5-big"><Money fig={group.total} /></div>
							{#if group.shareText !== undefined || group.line !== undefined}
								<p class="mp-foot mp-ink2 pp">
									{[
										group.shareText ? `${group.shareText} of what ${which === 'assets' ? 'we own' : 'we owe'}` : '',
										group.line ?? ''
									]
										.filter(Boolean)
										.join(' · ')}
								</p>
							{/if}
							{#each periods as p (p.id)}
								<div class="l5-pr">
									<span class="mp-foot">{p.short}</span>
									<span class="mp-track l5-bar thin" aria-hidden="true">
										<span class="tone-{group.tone}" style:width="{Math.max(p.share * 100, 1)}%"></span>
									</span>
									<span class="mp-foot mp-w6 nowrap">{String(p.count)} · <Money fig={p.total} /></span>
								</div>
							{/each}
						</div>
					</section>
				{/if}
			</div>
		</div>
	{/if}
</div>
