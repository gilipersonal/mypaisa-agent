<script lang="ts">
	// An account's returns, or every account's together (MA-459; board Investments 1a): put in, withdrawn, the gain or the
	// loss and the XIRR with the info icon that opens its working (MA-462), then the first and the last payment, and a line for what the
	// figures leave out. What is not on record reads so in quiet ink, never as a zero. An admin corrects a total given
	// with no dates in the one editor, which the sheet draws (`editor`).
	import type { Snippet } from 'svelte';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import type { PaymentWay } from '#lib/wealth/curve.ts';
	import type { RecordEdit, ReturnCell, ReturnsSection } from '#lib/wealth/records.ts';
	import { notKnown } from './accounts.ts';
	import Bits from './Bits.svelte';
	import Money from './Money.svelte';
	import WayMark from './WayMark.svelte';
	import XirrChip from './XirrChip.svelte';

	let {
		section,
		uid,
		editing,
		onEdit,
		editor,
		after
	}: {
		section: ReturnsSection;
		/** The sheet's id prefix: a pencil is `<uid>-e-<field>`, so the sheet puts the focus back on it. */
		uid: string;
		/** The field open in the editor, if one is. */
		editing?: string | undefined;
		onEdit?: (field: string) => void;
		editor?: Snippet<[RecordEdit]>;
		/** What follows a corrected figure: it waits to be sent, or its saved line. */
		after?: Snippet<[readonly string[]]>;
	} = $props();

	/** The cells that are a kind of payment take its mark. */
	const WAYS: Partial<Record<ReturnCell['id'], PaymentWay>> = { put_in: 'in', taken_out: 'out' };
	const days = $derived(section.cells.filter((c) => c.id === 'first' || c.id === 'last'));
	const figures = $derived(section.cells.filter((c) => !days.includes(c)));
	const edits = $derived(section.cells.flatMap((c) => (c.edit ? [c.edit] : [])));
	const open = $derived(edits.find((e) => e.field === editing));
</script>

{#snippet value(c: ReturnCell)}
	{#if c.fig}
		<span class="nowrap" class:mp-up={c.up === true} class:mp-dq={c.up === false}><Money fig={c.fig} /></span>
	{:else}
		<span class:iv-na={notKnown(c.text)} class:mp-up={c.up === true} class:mp-dq={c.up === false}>{c.text ?? ''}</span>
	{/if}
{/snippet}

{#snippet grid(cells: readonly ReturnCell[], cols: 2 | 4)}
	<div class="kvg c{cols} iv-kv">
		{#each cells as c (c.id)}
			{@const way = c.fig ? WAYS[c.id] : undefined}
			<div>
				<span class="mp-foot mp-ink2">
					{#if way}<WayMark {way} small />{/if}{c.label}
				</span>
				<span class="mp-hl kvv">
					{#if c.edit && onEdit}
						{@const field = c.edit.field}
						<EditFigure
							id="{uid}-e-{field}"
							label="Correct {c.label}"
							open={editing === field}
							onclick={() => {
								onEdit(field);
							}}
						>
							{@render value(c)}
						</EditFigure>
					{:else}
						{@render value(c)}
					{/if}
					{#if c.chip}<XirrChip chip={c.chip} beside={c.text ?? ''} />{/if}
				</span>
				{#if c.chip?.tone === 'pause' && c.chip.text !== c.text}
					<span class="mp-chip chip-s mp-pause iv-how">{c.chip.text}</span>
				{/if}
				{#if c.edit && editing === c.edit.field}
					<span class="mp-foot mp-ink2">being corrected</span>
				{:else if c.pct !== undefined || c.note.length > 0}
					<span class="mp-foot mp-ink2">
						{#if c.pct}<b class="iv-pc" class:mp-up={c.up === true} class:mp-dq={c.up === false}>{c.pct}</b>{/if}
						<Bits bits={c.note} />
					</span>
				{/if}
			</div>
		{/each}
	</div>
{/snippet}

<section class="sec" aria-label="Returns">
	{@render grid(figures, 4)}
	{#if open}{@render editor?.(open)}{/if}
	{@render after?.(edits.map((e) => e.field))}
	{#if days.length > 0}{@render grid(days, 2)}{/if}
	{#each section.foot ?? [] as line, i (i)}
		<p class="mp-foot mp-ink2 pp"><Bits bits={line} /></p>
	{/each}
</section>
