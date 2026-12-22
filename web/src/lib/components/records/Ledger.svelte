<script lang="ts">
	// An account's payments and balances (MA-459; board Investments 1a), newest first, one tab each. A run of equal
	// monthly payments is one row and the balances show six, so neither tab opens past eight rows; "Show all 43 payments"
	// opens every payment over the page (MA-464: History.svelte), and the balances' own button the rest: the curve as a
	// table. A row read from a file carries its mark (MA-463). An admin's
	// single row has two pencils, its amount and its date, each opening the one editor in the row's place; a run has none,
	// and is opened by date first.
	import { tick, type Snippet } from 'svelte';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { LedgerRow, LedgerSection, RecordEdit } from '#lib/wealth/records.ts';
	import { fieldsOf, firstOf, pencilNames, tabOf, wordsOf, type LedgerTab } from './accounts.ts';
	import Bits from './Bits.svelte';
	import History from './History.svelte';
	import Money from './Money.svelte';
	import ShowAll from './ShowAll.svelte';
	import SourceMark from './SourceMark.svelte';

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
		all = $bindable(false)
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
		/** The reader has asked to see every balance. */
		all?: boolean;
	} = $props();

	const at = $derived(tabOf(section, tab));
	const more = $derived(at === 'balances' ? section.balances.more : undefined);
	const full = $derived(all && more !== undefined);
	const rows = $derived(full ? section.balances.rows : firstOf(section, at));
	/** The whole history is open over the page: a figure is corrected there, and the rows under it have no pencil. */
	let history = $state(false);
	const stray = $derived(kept?.startsWith('event.') === true && !rows.some((r) => fieldsOf(r).includes(kept)));

	let list: HTMLElement | undefined = $state();

	/** Opens every balance, or folds them again. The rows join above the button, so the focus goes to the first that did. */
	async function toggle() {
		const shown = rows.length;
		all = !full;
		if (!all) return;
		await tick();
		list?.querySelectorAll<HTMLElement>('.iv-pr')[shown]?.focus();
	}
</script>

{#snippet words(row: LedgerRow, side: 'title' | 'note')}
	{@const isDay = (at === 'payments') === (side === 'note')}
	{#if row.edits && isDay && !history}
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
	{@const edit = !history && row.edits && [row.edits.amount, row.edits.day].find((e) => e.field === editing)}
	<li class="iv-pr" class:ed={edit} tabindex="-1">
		{#if edit}
			{@render editor(edit)}
		{:else}
			<div class="rt">
				<span class="mp-sub mp-w6">{@render words(row, 'title')}</span>
				<span class="mp-foot mp-ink2">
					{@render words(row, 'note')}{#if row.source}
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
				<span class="mp-sub mp-w6 nowrap">
					{#if row.edits && !history}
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
		{#if row.edits && !history}<div class="iv-after">{@render after(fieldsOf(row))}</div>{/if}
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
		<ul class="m-0 flex list-none flex-col p-0">
			{#each rows as r (r.id)}{@render line(r)}{/each}
		</ul>
	</div>
	{#if stray && kept && !history}{@render after([kept])}{/if}
	{#if at === 'payments' && section.payments?.history}
		<History history={section.payments.history} {uid} {editing} {onEdit} {editor} {after} bind:open={history} />
	{/if}
	{#if more}
		<ShowAll label={more} open={full} testid={TestIDs.ledgerMore} onToggle={() => void toggle()} />
	{/if}
</section>
