<script lang="ts">
	// Every record of a kind, over the page (MA-465, the pick 1a; it takes the place of MA-381's page of one kind): a
	// search, an order and, on Assets, the Country filter; under the periods they mature in while the order is Matures
	// soonest, each with how many and how much. They change the view only, and start afresh each time it opens. Nothing
	// is created here.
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

	let {
		group,
		base,
		chosen,
		onClose,
		onFollow
	}: {
		group: ListGroup;
		base: '/assets' | '/debts';
		chosen: string | undefined;
		onClose: () => void;
		onFollow: () => void;
	} = $props();

	const source = useWealth();
	const choice = useHeaderChoice();
	const phone = new MediaQuery(`(max-width: ${String(NARROW_UNDER - 1)}px)`, false);

	let country = $state<AssetFilters['country']>('all');
	let query = $state('');
	let picked = $state<RowOrder | undefined>();

	// Assets' own reading of the kind: its periods and its countries. The page's rows stand in where it cannot be read.
	const read = createQuery(() => ({
		...assetsQuery(source, choice.view, choice.currency, {
			kind: isAssetKind(group.id) ? group.id : 'all',
			country,
			matures: 'any'
		}),
		enabled: base === '/assets' && isAssetKind(group.id),
		placeholderData: keepPreviousData
	}));
	const held = $derived(read.data ? read.data.groups.find((g) => g.id === group.id) : group);
	const periods = $derived(read.data?.periods ?? []);
	const menu = $derived(read.data?.menus.find((m) => m.id === 'country'));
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
	const many = $derived(String(kindCount(group)));
</script>

<LongList title={kindName(group)} {groups} fresh="{query}|{order}|{country}" {onClose} {onFollow}>
	{#snippet sub()}
		{#if held}
			{String(kindCount(held))}
			{kindCount(held) === 1 ? noun.one : noun.many}&nbsp;· <Money fig={held.total} />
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
		{String(g.rows.length)}{#if p}&nbsp;· <Money fig={p.total} />{/if}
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
		{#each some as r (r.id)}<RecordRow row={r} {base} {chosen} />{/each}
	{/snippet}
</LongList>
