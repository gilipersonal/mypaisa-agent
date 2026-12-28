<script lang="ts">
	// An account's payments and balances (MA-459; board Investments 1a), newest first, one tab each. A run of equal
	// monthly payments is one row, and a tab past five rows shows three (MA-465); "Show all 43 payments" opens every payment
	// over the page (MA-464: History.svelte), and the balances' own button every balance under its year. A row read from a file carries its mark (MA-463). An admin's
	// single row has two pencils, its amount and its date, each opening the one editor in the row's place; a run has none,
	// and is opened by date first. While a list is open over the page its rows have the pencils and the page's have none.
	// Where a page shows a few rows of its own (MA-489: the strip beside an account's graph), it is one button, `opens`, and
	// that opens every row of `tab` over the page at once.
	import type { Snippet } from 'svelte';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed } from '#lib/components/lists/paging.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { LedgerRow, LedgerSection, RecordEdit } from '#lib/wealth/records.ts';
	import { fieldsOf, firstOf, pencilNames, tabOf, wordsOf, type LedgerTab } from './accounts.ts';
	import Bits from './Bits.svelte';
	import History from './History.svelte';
	import Money from './Money.svelte';
	import SourceMark from './SourceMark.svelte';
	import WayMark from './WayMark.svelte';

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
		opens,
		open = $bindable(false)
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
		/** The words of the one button drawn in place of the section. */
		opens?: string | undefined;
		/** What that button opens is open. */
		open?: boolean;
	} = $props();

	const at = $derived(tabOf(section, tab));
	const more = $derived(at === 'balances' ? section.balances.more : undefined);
	const rows = $derived(firstOf(section, at));
	/** Every payment, or every balance, is open over the page: a figure is corrected there. */
	let history = $state(false);
	let balances = $state(false);
	const over = $derived(history || balances);
	const stray = $derived(kept?.startsWith('event.') === true && !rows.some((r) => fieldsOf(r).includes(kept)));
</script>

{#snippet words(row: LedgerRow, side: 'title' | 'note', live: boolean)}
	{@const isDay = (at === 'payments') === (side === 'note')}
	{#if row.edits && isDay && live}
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

{#snippet line(row: LedgerRow, live: boolean)}
	{@const edit = live && row.edits && [row.edits.amount, row.edits.day].find((e) => e.field === editing)}
	<li class="iv-pr" class:ed={edit} class:wayed={row.way}>
		{#if edit}
			{@render editor(edit)}
		{:else}
			{#if row.way}<WayMark way={row.way} />{/if}
			<div class="rt">
				<span class="mp-sub mp-w6">{@render words(row, 'title', live)}</span>
				<span class="mp-foot mp-ink2">
					{@render words(row, 'note', live)}{#if row.source}
						<SourceMark
							source={row.source}
							day={wordsOf(at === 'payments' ? row.note : row.title)}
							figure={row.id}
							small
						/>
					{/if}
				</span>
			</div>
			<div class="rv">
				<span class="mp-sub mp-w6 nowrap{row.way ? ` way way-${row.way}` : ''}">
					{#if row.edits && live}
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
		{#if row.edits && live}<div class="iv-after">{@render after(fieldsOf(row))}</div>{/if}
	</li>
{/snippet}

{#snippet every(some: readonly LedgerRow[])}
	<ul class="m-0 flex list-none flex-col p-0">
		{#each some as r (r.id)}{@render line(r, true)}{/each}
	</ul>
{/snippet}

{#if opens !== undefined && at === 'payments' && section.payments?.history}
	<History
		history={section.payments.history}
		{uid}
		{editing}
		{onEdit}
		{editor}
		{after}
		label={opens}
		testid={TestIDs.longListOpen}
		bind:open
	/>
{:else if opens !== undefined}
	<ShowAll
		title={at === 'payments' ? 'Payments' : 'Balances'}
		noun={at}
		label={opens}
		groups={at === 'payments' ? [{ id: 'all', rows }] : headed(section.balances.rows, (r) => r.under)}
		rows={every}
		bind:open
	/>
{:else}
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
		<div class="iv-pane">
			<ul class="m-0 flex list-none flex-col p-0">
				{#each rows as r (r.id)}{@render line(r, !over)}{/each}
			</ul>
		</div>
		{#if stray && kept && !over}{@render after([kept])}{/if}
		{#if at === 'payments' && section.payments?.history}
			<History history={section.payments.history} {uid} {editing} {onEdit} {editor} {after} bind:open={history} />
		{/if}
		{#if more}
			<ShowAll
				title="Balances"
				noun="balances"
				label={more}
				groups={headed(section.balances.rows, (r) => r.under)}
				rows={every}
				testid={TestIDs.ledgerMore}
				bind:open={balances}
			/>
		{/if}
	</section>
{/if}
