<script lang="ts">
	// By kind (MA-381, board Web v5 · Lists 1a, 1 and 3): the page opens on its kinds, never its rows. Each kind is one
	// line, its count, its total, its share in words and as a bar, and one plain line of what needs a look first; with
	// amounts hidden the shares and bars stay. One kind open at a time, in the page's own flow: its eight largest (five
	// under 600 px), an order that only reorders them, then one line for the rest and "Show all", its page of its own;
	// with a record chosen past them, the line its row's document says is left (MA-217 S14). Nothing here scrolls on its
	// own. Keys: the arrows move between the kinds and the records, Escape goes back to the
	// summary.
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { firstRows, shownCount } from '#lib/components/lists/paging.ts';
	import RestLine from '#lib/components/lists/RestLine.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { ListGroup } from '#lib/wealth/records.ts';
	import { KEY_STOPS, stepTo } from './keys.ts';
	import { ORDER_TITLE, groupOf, inOrder, ordersFor, restOf, type RowOrder } from './kinds.ts';
	import Money from './Money.svelte';
	import OverviewRow from './OverviewRow.svelte';
	import RecordRow from './RecordRow.svelte';
	import Words from './Words.svelte';

	let {
		groups,
		chosen,
		overview = false,
		base,
		label,
		narrow,
		view,
		of = 'of all'
	}: {
		groups: readonly ListGroup[];
		chosen: string | undefined;
		/** Every investment together is the page open beside the list (MA-459): its kind opens, as a record's does. */
		overview?: boolean;
		base: '/assets' | '/debts';
		label: string;
		/** Under 600 px: five rows before the rest. */
		narrow: boolean;
		/** The kind open and its order, kept for the visit. */
		view: { open: string | undefined; order: RowOrder; toggle: (kind: string) => void };
		/** After a share: "of all". */
		of?: string;
	} = $props();

	let pane: HTMLElement | undefined = $state();

	// A record opened from elsewhere (Needs a look, a link) opens its kind once, so it is marked in the list beside it;
	// closing that kind afterwards keeps it closed.
	let seen: string | undefined;
	/** No record's id, so opening every investment together and then a record each count as an opening. */
	const OVERVIEW = 'every/investment';
	$effect(() => {
		const holder = overview ? groups.find((g) => g.overview)?.id : groupOf(groups, chosen);
		const now = overview ? OVERVIEW : chosen;
		if (now === seen || holder === undefined) return;
		seen = now;
		untrack(() => {
			if (view.open !== holder) view.toggle(holder);
		});
	});

	/** The open kind's rows: its first ones, largest first, then put in the order chosen; and the chosen record. */
	function rowsOf(g: ListGroup) {
		const first = g.rows.slice(0, shownCount(narrow));
		return firstRows([...inOrder(first, view.order), ...g.rows.slice(first.length)], first.length, chosen);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			void goto(resolve(base));
			return;
		}
		const stops = [...(pane?.querySelectorAll<HTMLElement>(KEY_STOPS) ?? [])];
		const at = stops.indexOf(document.activeElement as HTMLElement);
		const to = at === -1 ? undefined : stepTo(event.key, at, stops.length);
		if (to === undefined) return;
		event.preventDefault();
		stops[to]?.focus();
	}

	function onSegKey(event: KeyboardEvent, orders: readonly RowOrder[]) {
		const at = orders.indexOf(view.order);
		const to =
			event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : undefined;
		if (to === undefined) return;
		event.preventDefault();
		event.stopPropagation();
		const next = orders[(to + orders.length) % orders.length];
		if (next) view.order = next;
		(event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-order="${next ?? ''}"]`)?.focus();
	}
</script>

<section class="l5-card l5-kinds" aria-labelledby="kinds-h" data-testid={TestIDs.listKinds}>
	<div class="l5-ch">
		<h2 id="kinds-h" class="mp-hl m-0">By kind</h2>
		<span class="mp-foot mp-ink2">one open at a time</span>
	</div>
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<nav aria-label={label} bind:this={pane} {onkeydown}>
		{#each groups as g (g.id)}
			{@const open = view.open === g.id}
			<div class="l5-kt" class:open>
				<h3 class="m-0">
					<button
						type="button"
						class="l5-kth"
						aria-expanded={open}
						aria-controls={open ? `kb-${g.id}` : undefined}
						data-testid={TestIDs.listKind}
						onclick={() => {
							view.toggle(g.id);
						}}
					>
						<span class="sw tone-{g.tone}" aria-hidden="true"></span>
						<span class="l5-ktn">
							<span class="mp-sub mp-w6">{g.label}</span>
							{#if g.line}<span class="mp-foot mp-ink2"><Words text={g.line} /></span>{/if}
						</span>
						<span class="l5-ktv">
							<span class="mp-hl nowrap"><Money fig={g.total} /></span>
							{#if g.shareText}<span class="mp-foot mp-ink2 nowrap">{g.shareText} {of}</span>{/if}
						</span>
						<ChevronDown class="lc chv" aria-hidden="true" />
					</button>
				</h3>
				{#if g.share !== undefined}
					<span class="mp-track l5-bar thin" aria-hidden="true">
						<span class="tone-{g.tone}" style:width="{Math.max(g.share * 100, 1)}%"></span>
					</span>
				{/if}
			</div>
			{#if open}
				{@const orders = ordersFor(g.rows.slice(0, shownCount(narrow)))}
				{@const rest = restOf(g, narrow, chosen)}
				<div class="l5-kbody" id="kb-{g.id}">
					{#if orders.includes('soonest')}
						<div class="l5-ktools">
							<div
								class="mp-seg"
								role="radiogroup"
								aria-label="Order of the {String(shownCount(narrow))} largest"
								tabindex="-1"
								onkeydown={(e) => {
									onSegKey(e, ['largest', 'soonest']);
								}}
							>
								{#each ['largest', 'soonest'] as const as o (o)}
									<button
										type="button"
										class="mp-seg-i"
										class:on={view.order === o}
										role="radio"
										aria-checked={view.order === o}
										tabindex={view.order === o ? 0 : -1}
										data-order={o}
										onclick={() => {
											view.order = o;
										}}
									>
										{ORDER_TITLE[o]}
									</button>
								{/each}
							</div>
						</div>
					{/if}
					{#if g.overview}<OverviewRow row={g.overview} on={overview} />{/if}
					{#each rowsOf(g) as r, i (r.id)}
						<RecordRow row={r} {base} {chosen} style="--i: {String(Math.min(i, 7))}" />
					{/each}
					{#if rest && g.all}
						<RestLine
							text={rest.label}
							href={resolve(`${base}/kind/[kind]`, { kind: g.id })}
							label={g.all.label}
							testid={TestIDs.listShowAll}
							rest={TestIDs.listRest}
						>
							{#snippet figure()}<Money fig={rest.total} />{/snippet}
						</RestLine>
					{/if}
				</div>
			{/if}
		{/each}
	</nav>
</section>
