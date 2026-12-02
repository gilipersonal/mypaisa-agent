<script lang="ts">
	// The spending plan as tiles (MA-381, option a; Web v5 · Lists 1a, boards 4 and 5): largest plan first, eight at
	// most, the smallest folded into "Other N" (folded, not merged: opened, each small line is still its own). Each tile
	// says what was spent against its plan, as a figure, a bar and words (▲ over in amber, ▼ under), so colour is never
	// the only signal; with amounts hidden the bars and the words stay. A tile opens its detail in the page, under its row
	// of tiles, never in a box of its own; one at a time. The grid packs densely, so the opened detail sits across the
	// whole row under the tile that opened it at any width, and follows that tile for the keyboard and a screen reader.
	import type { EditSpec } from '#lib/wealth/projection.ts';
	import type { BudgetAudit, BudgetCategory, KeyOption } from '#lib/wealth/budget.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import BudgetSaid from './BudgetSaid.svelte';
	import CategoryDetail from './CategoryDetail.svelte';
	import Chip from './Chip.svelte';
	import Fold from './Fold.svelte';
	import { OTHER, otherTile, placeOpen, spendTiles, tileShare, tileTone } from './tiles.ts';

	let {
		rows,
		keys,
		editingId,
		error,
		busy = false,
		compact,
		limit,
		month,
		onToggle,
		onEdit,
		onCancel,
		onSave,
		onKey,
		onReset,
		onUndo
	}: {
		/** The categories, largest plan first. */
		rows: readonly BudgetCategory[];
		keys?: KeyOption[] | undefined;
		/** The correction open on the page, by its id. */
		editingId: string | undefined;
		error: string | undefined;
		busy?: boolean;
		compact: boolean;
		limit: number;
		month: string;
		/** A tile or a line opened or closed: any correction open closes with it. */
		onToggle: () => void;
		onEdit: (spec: EditSpec) => void;
		onCancel: () => void;
		onSave: (spec: EditSpec, value: string) => void;
		onKey: (row: BudgetCategory, key: string) => Promise<boolean>;
		onReset: () => void;
		onUndo: (audit: BudgetAudit) => void;
	} = $props();

	const uid = $props.id();
	/** The tile asked for: a category's name, or Other. */
	let opened = $state<string | undefined>();
	/** The line opened inside Other. */
	let inner = $state<string | undefined>();

	const fold = $derived(spendTiles(rows));
	const other = $derived(otherTile(fold.other));
	const place = $derived(placeOpen(opened, inner, fold.tiles, fold.other));
	const measured = $derived(fold.other.length > 0 && fold.other.every((r) => r.meter));
	const editingOf = (row: BudgetCategory) =>
		row.plan.edit && editingId === row.plan.edit.id ? row.plan.edit : undefined;

	function toggle(id: string) {
		opened = place.tile === id ? undefined : id;
		inner = undefined;
		onToggle();
	}

	function toggleInner(id: string) {
		inner = place.inner === id ? undefined : id;
		opened = OTHER;
		onToggle();
	}
</script>

{#snippet sums(figs: readonly { amount: string; currency: BudgetCategory['fig']['currency'] }[])}
	{#each figs as fig, n (fig.currency)}{n > 0 ? ' + ' : ''}<Amount {fig} />{/each}
{/snippet}

{#snippet bar(share: number | undefined, over: boolean)}
	{#if share !== undefined}
		<span class="mp-track ctbar" role="presentation"><span class:over style:width="{share}%"></span></span>
	{/if}
{/snippet}

{#snippet body(row: BudgetCategory, inOther: boolean)}
	<CategoryDetail
		{row}
		{keys}
		editing={editingOf(row)}
		{error}
		{busy}
		{compact}
		{limit}
		{month}
		inner={inOther}
		{onEdit}
		{onCancel}
		{onSave}
		onKey={(key: string) => onKey(row, key)}
		{onReset}
		{onUndo}
	/>
{/snippet}

<div class="ctiles" data-testid={TestIDs.budgetTiles}>
	{#each fold.tiles as row, i (row.id)}
		{@const tone = tileTone(row)}
		<button
			type="button"
			class="ct {tone}"
			class:sel={place.tile === row.id}
			style:--i={i}
			aria-expanded={place.tile === row.id}
			aria-controls={place.tile === row.id ? `${uid}-det` : undefined}
			data-testid={TestIDs.budgetTile}
			onclick={() => {
				toggle(row.id);
			}}
		>
			<span class="cth">
				<span class="ltl">
					<span class="mp-sub mp-w6">{row.id}</span>{#if row.chip}<Chip chip={row.chip} />{/if}
				</span>
				<span class="mp-foot mp-ink2">
					{#if row.meter}plan <Amount fig={row.plan.fig} />{:else}plan, a month{/if}
				</span>
			</span>
			<span class="ctv"><Amount fig={row.fig} /></span>
			{@render bar(tileShare(row.meter), tone === 'over')}
			{#if row.meter}
				<span class="mp-foot cts {tone}"><BudgetSaid parts={row.right} drop={false} /></span>
			{/if}
		</button>
		{#if place.tile === row.id}
			<div id="{uid}-det" class="cdet" data-testid={TestIDs.budgetTileDetail}>
				{@render body(row, false)}
			</div>
		{/if}
	{/each}
	{#if fold.other.length > 0}
		<button
			type="button"
			class="ct other"
			class:sel={place.tile === OTHER}
			style:--i={fold.tiles.length}
			aria-expanded={place.tile === OTHER}
			aria-controls={place.tile === OTHER ? `${uid}-det` : undefined}
			data-testid={TestIDs.budgetTile}
			onclick={() => {
				toggle(OTHER);
			}}
		>
			<span class="cth">
				<span class="mp-sub mp-w6">{other.title}</span>
				<span class="mp-foot mp-ink2">
					{#if measured}plan {@render sums(other.plan)}{:else}plan, a month{/if}
				</span>
			</span>
			<span class="ctv">{@render sums(other.fig)}</span>
			{@render bar(other.share, false)}
			<span class="mp-foot mp-ink2 cts">{other.names}</span>
		</button>
		{#if place.tile === OTHER}
			<div id="{uid}-det" class="cdet" data-testid={TestIDs.budgetTileDetail}>
				<div class="cdh">
					<h3 class="mp-hl pp">
						{other.title} ·
						{#if measured}{@render sums(other.fig)} of {@render sums(other.plan)} plan{:else}{@render sums(other.plan)} a
							month{/if}
					</h3>
					<span class="mp-foot mp-ink2">the {fold.other.length} smallest plans, each still its own</span>
				</div>
				<Fold rows={fold.other} {limit} noun="plans" key={(r: BudgetCategory) => r.id}>
					{#snippet item(row: BudgetCategory)}
						{@const tone = tileTone(row)}
						<button
							type="button"
							class="crow"
							class:open={place.inner === row.id}
							aria-expanded={place.inner === row.id}
							aria-controls={place.inner === row.id ? `${uid}-in` : undefined}
							onclick={() => {
								toggleInner(row.id);
							}}
						>
							<span class="grow1">
								<span class="ltl">
									<span class="mp-sub mp-w6">{row.id}</span>{#if row.chip}<Chip chip={row.chip} />{/if}
								</span>
								<span class="mp-foot mp-ink2">rises with {row.rises.label}</span>
							</span>
							{#if row.meter}
								<span class="mp-track ctbar mini" role="presentation">
									<span class:over={tone === 'over'} style:width="{tileShare(row.meter)}%"></span>
								</span>
							{/if}
							<span class="rv">
								<span class="mp-sub mp-w6 nowrap">
									<Amount fig={row.fig} />
									{#if row.meter}<span class="mp-foot mp-ink2">of <Amount fig={row.plan.fig} /></span>{/if}
								</span>
								<span class="mp-foot cts {tone} nowrap"><BudgetSaid parts={row.right} drop={false} /></span>
							</span>
						</button>
						{#if place.inner === row.id}
							<div id="{uid}-in" class="cin">{@render body(row, true)}</div>
						{/if}
					{/snippet}
				</Fold>
			</div>
		{/if}
	{/if}
</div>
