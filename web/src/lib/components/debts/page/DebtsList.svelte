<script lang="ts">
	// Every debt over the page (MA-496; MA-465's list, on the islands): a search, an order, and each with its own figure, the
	// other currency, its part of the whole and how much is repaid. A row opens the debt's own page. The kind the address
	// names is listed alone.
	import { resolve } from '$app/paths';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { matching } from '#lib/components/lists/paging.ts';
	import Money from '#lib/components/records/Money.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { DebtOnPage } from '#lib/wealth/debt-drawn.ts';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import { saidOf } from '../card/credit.ts';
	import { inOrder, rowOf } from '../facts.ts';
	import Isle from '../isle/Isle.svelte';
	import { looksOf } from '../isle/look.ts';
	import { fullName } from './months.ts';
	import { orderBy, ordersOf, untilOf, type ListOrder } from './order.ts';
	import Terms from './Terms.svelte';
	import { tint } from '../bits/tint.ts';
	import type { Walk } from './walk.svelte.ts';

	let { walk, kind }: { walk: Walk; kind?: string | undefined } = $props();
	const privacy = usePrivacy();
	let query = $state('');
	let chosen = $state<ListOrder>('largest');
	const order = $derived(ordersOf(chosen, privacy.on));

	const looks = $derived(looksOf(walk.page.drawn.debts));
	const text = (d: DebtOnPage) => `${fullName(d)} ${d.who} ${d.end.label ?? ''} ${rowOf(walk.page, d.id)?.note ?? ''}`;
	const groups = $derived(walk.page.groups.filter((g) => kind === undefined || g.id === kind));
	const held = (g: ListGroup) => {
		const ids = new Set(g.rows.map((r) => r.id));
		return walk.page.drawn.debts.filter((d) => ids.has(d.id));
	};
	const lists = $derived(
		groups.map((group) => ({
			group,
			debts: orderBy(matching(inOrder(held(group), privacy.on), query, text), order.now)
		}))
	);
	const found = $derived(lists.reduce((n, l) => n + l.debts.length, 0));
	const all = $derived(groups.reduce((n, g) => n + g.rows.length, 0));
</script>

{#if all > 3}
	<div class="dr-tools" role="group" aria-label="Search and order">
		<label class="dr-search">
			<Search class="lc" aria-hidden="true" />
			<span class="sr-only">Search {String(all)} debts</span>
			<input
				type="search"
				placeholder="Search {String(all)} debts"
				autocomplete="off"
				data-testid={TestIDs.kindSearch}
				bind:value={query}
			/>
			{#if query !== ''}
				<button
					type="button"
					aria-label="Clear the search"
					onclick={() => {
						query = '';
					}}
				>
					<X class="lc" aria-hidden="true" />
				</button>
			{/if}
		</label>
		<div class="dr-orders" role="radiogroup" aria-label="Order" data-testid={TestIDs.kindOrder}>
			{#each order.all as { id, title } (id)}
				<label>
					<input
						type="radio"
						name="dr-order"
						value={id}
						checked={id === order.now}
						onchange={() => {
							chosen = id;
						}}
					/><span>{title}</span>
				</label>
			{/each}
		</div>
	</div>
	<p class="sr-only" aria-live="polite">
		{query.trim() === '' ? '' : `${String(found)} of ${String(all)} match`}
	</p>
{/if}

{#if found === 0}
	<p class="dr-none">
		No debt matches “{query.trim()}”. The search reads each one’s name, whose it is and when it ends.
	</p>
{/if}
{#each lists as { group, debts } (group.id)}
	{#if debts.length > 0}
		<section aria-label={group.label}>
			<h3 class="dr-gh">
				<span>
					{#if debts.length === group.rows.length}
						{group.label}{#if group.line}<small>{group.line}</small>{/if}
					{:else}{group.name ?? group.label}<small>
							{`${String(debts.length)} of ${String(group.rows.length)}`}
						</small>{/if}
				</span>
				<!-- the api's total is of all of them: it is not said over some -->
				{#if debts.length === group.rows.length}<Money fig={group.total} />{/if}
			</h3>
			<ul class="dr-rows">
				{#each debts as d (d.id)}
					{@const look = looks.get(d.id)}
					{@const row = rowOf(walk.page, d.id)}
					{@const now = saidOf(d.now, '')}
					<li>
						<a class="dr-row {look ? tint(look) : ''}" href={resolve('/debts/[id]', { id: d.id })}>
							<span class="ic">
								{#if look}<Isle {...look} size={52} />{/if}
							</span>
							<span class="tx">
								<b>{fullName(d)}</b>
								<span><Terms debt={d} until={untilOf(d)} more={privacy.on ? undefined : row?.repaid?.text} /></span>
							</span>
							<span class="am">
								<b><Money fig={now.fig} /></b>
								{#if row?.alt}<span><Money fig={saidOf(row.fig).fig} /></span>{/if}
								{#if now.credit}<span>{now.note}</span>{/if}
								{#if d.pct}<span>{d.pct}</span>{/if}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/each}
