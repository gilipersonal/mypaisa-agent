<script lang="ts">
	// Every record of a kind, over the page (MA-465, the pick 1a; it takes the place of MA-381's page of one kind): a
	// search, an order and, on Assets, the Country filter; under the periods they mature in while the order is Matures
	// soonest, each with how many and how much. They change the view only, and start afresh each time it opens. Nothing
	// is created here. MA-491 (2a): while the page is kept to a word it holds that word's records alone, and says so.
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { MediaQuery } from 'svelte/reactivity';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { assetsQuery } from '#lib/api/queries.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import PillChoice from '#lib/components/header/PillChoice.svelte';
	import LongList from '#lib/components/lists/LongList.svelte';
	import { NARROW_UNDER, matching, underGroups, type LongGroup } from '#lib/components/lists/paging.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { AssetFilters, ListGroup, ListRow } from '#lib/wealth/records.ts';
	import {
		ORDER_TITLE,
		inOrder,
		isAssetKind,
		kindCount,
		kindName,
		kindNoun,
		ordersFor,
		rowText,
		type RowOrder
	} from './kinds.ts';
	import Money from './Money.svelte';
	import RecordRow from './RecordRow.svelte';
	import RowsShape from './RowsShape.svelte';
	import { holds, keptIn, nameOf } from './tags/keep.ts';
	import { tagsIfAny } from './tags/view.svelte.ts';

	let {
		group,
		base,
		onClose,
		onFollow
	}: {
		group: ListGroup;
		base: '/assets' | '/debts';
		onClose: () => void;
		onFollow: () => void;
	} = $props();

	const source = useWealth();
	const choice = useHeaderChoice();
	const tags = tagsIfAny();
	const word = $derived(base === '/assets' ? tags?.chosen : undefined);
	const phone = new MediaQuery(`(max-width: ${String(NARROW_UNDER - 1)}px)`, false);

	let country = $state<AssetFilters['country']>('all');
	let query = $state('');
	let picked = $state<RowOrder | undefined>();

	/** A kind Assets can be asked for: not one of Debts, nor a kind's records with a word in the smallest household's list. */
	const own = $derived(base === '/assets' && isAssetKind(group.id));
	// Assets' own reading of the kind: its periods and its countries. The page's rows stand in where it cannot be read.
	const read = createQuery(() => ({
		...assetsQuery(source, choice.view, choice.currency, {
			kind: isAssetKind(group.id) ? group.id : 'all',
			country,
			matures: 'any'
		}),
		enabled: own,
		placeholderData: keepPreviousData
	}));
	/** Never what is kept of the whole page, which a query that is not asked still answers with. */
	const page = $derived(own ? read.data : undefined);
	const whole = $derived(page ? page.groups.find((g) => g.id === group.id) : group);
	/** What is listed: the kind, or its records that carry the word, and what they come to. */
	const held = $derived.by(() => {
		if (!whole) return undefined;
		const kept = word && keptIn(whole, word);
		if (!kept) return { rows: whole.rows, count: kindCount(whole), figs: [whole.total] };
		return kept.rows.length > 0 ? { rows: kept.rows, count: kept.rows.length, figs: kept.figs } : undefined;
	});
	const periods = $derived(page?.periods ?? []);
	const menu = $derived(page?.menus.find((m) => m.id === 'country'));
	const orders = $derived(ordersFor(group.rows));
	const order = $derived<RowOrder>(picked ?? (orders.includes('soonest') ? 'soonest' : 'largest'));
	/** The periods are still being read: the rows wait for them, so none moves once it is drawn. */
	const waiting = $derived(read.isLoading && orders.includes('soonest'));

	const found = $derived(held && !waiting ? inOrder(matching(held.rows, query, rowText), order) : []);
	const groups = $derived<LongGroup<ListRow>[]>(
		order === 'soonest' && query.trim() === '' && periods.length > 0
			? underGroups(found, periods, (r) => r.period).map((s) => ({
					id: s.group?.id ?? 'none',
					label: s.group?.label,
					short: s.group?.short,
					rows: s.rows
				}))
			: [{ id: 'all', rows: found }]
	);
	const noun = $derived(kindNoun(group));
	const many = $derived(String(word ? group.rows.filter((r) => holds(r, word)).length : kindCount(group)));
</script>

<LongList title={kindName(group)} {groups} fresh="{query}|{order}|{country}" {onClose} {onFollow}>
	{#snippet sub()}
		{#if held && whole}
			{@const of = kindCount(whole)}
			{word ? `${nameOf(word)} · ` : ''}{String(held.count)}
			{held.count < of ? `of ${String(of)} ` : ''}{of === 1 ? noun.one : noun.many}{#each held.figs as fig, i (i)}{i ===
				0
					? '\u00a0· '
					: ' + '}<Money {fig} />{/each}
		{:else}
			None in this country
		{/if}
	{/snippet}
	{#snippet tools()}
		<div class="l5-tools" role="group" aria-label="Search, order and filter">
			<label class="l5-search" class:on={query !== ''}>
				<Search class="lc" aria-hidden="true" />
				<span class="sr-only">Search {many} {noun.many}</span>
				<input
					type="search"
					class="l5-q mp-foot"
					placeholder="Search {many} {noun.many}"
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
					{#snippet pill()}<ArrowUpDown class="lc ord" aria-hidden="true" /><span>{ORDER_TITLE[order]}</span>{/snippet}
				</PillChoice>
			</span>
			{#if menu}
				{@const m = menu}
				<PillChoice
					value={m.value}
					rows={m.options.map((o) => ({ id: o.id, title: o.title, sub: o.sub, code: String(o.count) }))}
					heading={m.heading}
					label="{m.label}: {m.valueLabel ?? 'all'}. Change it"
					pillClass="vpill sm fp{m.valueLabel !== undefined ? ' on' : ''}"
					compact={phone.current}
					footer={m.footer}
					onChoose={(c: string) => {
						country = c as AssetFilters['country'];
					}}
				>
					{#snippet pill()}<span>{m.valueLabel ?? m.label}</span>{/snippet}
				</PillChoice>
			{/if}
		</div>
		<p class="sr-only" aria-live="polite">
			{query.trim() === '' ? '' : `${String(found.length)} of ${String(held?.rows.length ?? 0)} match`}
		</p>
	{/snippet}
	{#snippet said(g: LongGroup<ListRow>)}
		{@const p = periods.find((x) => x.id === g.id)}
		{String(g.rows.length)}{#if p?.count === g.rows.length}&nbsp;· <Money fig={p.total} />{/if}
	{/snippet}
	{#snippet none()}
		{#if waiting}
			<RowsShape n={6} />
			<p class="sr-only" aria-live="polite">Reading the {noun.many}…</p>
		{:else}
			<p class="mp-sub mp-w6 m-0">
				{query.trim() === '' ? 'No record matches' : `No ${noun.one} matches “${query.trim()}”`}
			</p>
			<p class="mp-foot mp-ink2 m-0">The search reads each record’s name and the line under it.</p>
			<button
				type="button"
				class="mp-btn mp-btn-tinted min-h-11"
				onclick={() => {
					query = '';
					country = 'all';
				}}
			>
				Show all {many}
			</button>
		{/if}
	{/snippet}
	{#snippet rows(some: readonly ListRow[])}
		{#each some as r (r.id)}<RecordRow row={r} {base} />{/each}
	{/snippet}
</LongList>
