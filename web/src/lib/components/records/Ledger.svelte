<script lang="ts">
	// An account's payments and balances (MA-459; board Investments 1a), newest first, one tab each. A run of equal
	// monthly payments is one row and the balances show six, so neither tab opens past eight rows; "Show all 43 by date"
	// opens every payment under its tax year, and the balances' own button the rest: the curve as a table. An admin's
	// single row has two pencils, its amount and its date, each opening the one editor in the row's place; a run has none,
	// and is opened by date first.
	import { tick, type Snippet } from 'svelte';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Bit } from '#lib/wealth/curve.ts';
	import type { LedgerRow, LedgerSection, RecordEdit } from '#lib/wealth/records.ts';
	import { fieldsOf, firstOf, pencilNames, tabOf, type LedgerTab } from './accounts.ts';
	import Bits from './Bits.svelte';
	import Money from './Money.svelte';
	import ShowAll from './ShowAll.svelte';

	let {
		section,
		uid,
		index,
		editing,
		kept,
		onEdit,
		editor,
		after,
		tab = $bindable(),
		all = $bindable({ payments: false, balances: false })
	}: {
		section: LedgerSection;
		uid: string;
		index: number;
		editing: string | undefined;
		/** The field last saved: its line shows under its row, or under the list once the row has joined a run. */
		kept?: string | undefined;
		onEdit: (field: string) => void;
		editor: Snippet<[RecordEdit]>;
		after: Snippet<[readonly string[]]>;
		tab?: LedgerTab | undefined;
		/** The tabs the reader has asked to see in full. */
		all?: Record<LedgerTab, boolean>;
	} = $props();

	const at = $derived(tabOf(section, tab));
	const more = $derived(at === 'payments' ? section.payments?.more : section.balances.more);
	const full = $derived(all[at] && more !== undefined);
	const blocks = $derived.by((): { label?: string; said: Bit[]; rows: LedgerRow[] }[] => {
		if (!full) return [{ said: [], rows: firstOf(section, at) }];
		if (at === 'payments') return section.payments?.years ?? [];
		return [{ said: [], rows: section.balances.rows }];
	});
	const stray = $derived(
		kept?.startsWith('event.') === true && !blocks.some((b) => b.rows.some((r) => fieldsOf(r).includes(kept)))
	);

	let list: HTMLElement | undefined = $state();

	/** Opens the whole list, or folds it again. The rows join above the button, so the focus goes to the first that did. */
	async function toggle() {
		const opening = !full;
		const shown = blocks.reduce((n, b) => n + b.rows.length, 0);
		all = { ...all, [at]: opening };
		if (!opening) return;
		await tick();
		const rows = list?.querySelectorAll<HTMLElement>('.iv-pr') ?? [];
		rows[at === 'payments' ? 0 : shown]?.focus();
	}
</script>

{#snippet words(row: LedgerRow, side: 'title' | 'note')}
	{@const isDay = (at === 'payments') === (side === 'note')}
	{#if row.edits && isDay}
		{@const field = row.edits.day.field}
		<EditFigure
			id="{uid}-e-{field}"
			label={pencilNames(row, at).day}
			open={editing === field}
			onclick={() => {
				onEdit(field);
			}}
		>
			<Bits bits={row[side]} />
		</EditFigure>
	{:else}
		<Bits bits={row[side]} />
	{/if}
{/snippet}

{#snippet line(row: LedgerRow)}
	{@const edit = row.edits && [row.edits.amount, row.edits.day].find((e) => e.field === editing)}
	<li class="iv-pr" class:ed={edit !== undefined} tabindex="-1">
		{#if edit}
			{@render editor(edit)}
		{:else}
			<div class="rt">
				<span class="mp-sub" class:mp-w6={!full || at === 'balances'}>{@render words(row, 'title')}</span>
				<span class="mp-foot mp-ink2">{@render words(row, 'note')}</span>
			</div>
			<div class="rv">
				<span class="mp-sub mp-w6 nowrap">
					{#if row.edits}
						{@const field = row.edits.amount.field}
						<EditFigure
							id="{uid}-e-{field}"
							label={pencilNames(row, at).amount}
							open={false}
							onclick={() => {
								onEdit(field);
							}}
						>
							<Money fig={row.fig} />
						</EditFigure>
					{:else}
						<Money fig={row.fig} />
					{/if}
				</span>
				{#if row.alt}<span class="mp-foot mp-ink2 nowrap"><Money fig={row.alt} /></span>{/if}
				{#if row.gain}
					<span class="mp-foot nowrap" class:mp-up={row.gain.up === true} class:mp-dq={row.gain.up === false}>
						<span class="sr-only">{row.gain.word}</span>
						<Money fig={row.gain.fig} />
					</span>
				{/if}
			</div>
		{/if}
		{#if row.edits}<div class="iv-after">{@render after(fieldsOf(row))}</div>{/if}
	</li>
{/snippet}

<section class="sec" aria-labelledby="{uid}-s{index}">
	<div class="ctl">
		<h3 id="{uid}-s{index}" class="mp-hl m-0">{section.title}</h3>
		<span class="mp-foot mp-ink2">{section.aside}</span>
	</div>
	{#if section.payments}
		<div class="mp-seg iv-tabs" role="group" aria-label="Show">
			{#each [{ id: 'payments' as const, label: section.payments.label }, { id: 'balances' as const, label: section.balances.label }] as t (t.id)}
				<button
					type="button"
					class="mp-seg-i"
					class:on={at === t.id}
					aria-pressed={at === t.id}
					data-testid={TestIDs.ledgerTab}
					data-tab={t.id}
					onclick={() => {
						tab = t.id;
					}}
				>
					{t.label}
				</button>
			{/each}
		</div>
	{/if}
	<div class="iv-pane" bind:this={list}>
		{#each blocks as b (b.label ?? at)}
			{#if b.label}
				<h4 class="iv-yr">
					<span class="mp-over">{b.label}</span>
					<span class="mp-foot mp-ink2"><Bits bits={b.said} /></span>
				</h4>
			{/if}
			<ul class="m-0 flex list-none flex-col p-0">
				{#each b.rows as r (r.id)}{@render line(r)}{/each}
			</ul>
		{/each}
	</div>
	{#if stray && kept}{@render after([kept])}{/if}
	{#if more}
		<ShowAll label={more} open={full} testid={TestIDs.ledgerMore} onToggle={() => void toggle()} />
	{/if}
</section>
