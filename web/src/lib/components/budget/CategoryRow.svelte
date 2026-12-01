<script lang="ts">
	// One category of the spending (MA-96, boards 1, 4, 5, 19 to 22): its figure against its plan, a tap opening its
	// plan, what it rises with and the statement lines behind its figure. An admin corrects the plan in place (MA-201's
	// one editor, f1), and its
	// key from a menu of the household's keys (a popover from 600 px, a sheet under it), seeing before → after and
	// Save; a change the chat made shows its audit row, with Undo. A closed month keeps its own plan: a correction
	// there changes the open month onward.
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import PillChoice from '#lib/components/header/PillChoice.svelte';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import Editor from '#lib/components/correct/Editor.svelte';
	import { useCorrections } from '#lib/components/correct/queue.svelte.ts';
	import SavedLine from '#lib/components/correct/SavedLine.svelte';
	import Waiting from '#lib/components/correct/Waiting.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import type { BudgetAudit, BudgetCategory, KeyOption } from '#lib/wealth/budget.ts';
	import { fromSpec } from '#lib/wealth/edit.ts';
	import type { EditSpec } from '#lib/wealth/projection.ts';
	import BudgetSaid from './BudgetSaid.svelte';
	import Chip from './Chip.svelte';
	import { figId, figText } from './said.ts';

	let {
		row,
		keys,
		open,
		editing,
		error,
		busy = false,
		compact,
		month,
		onToggle,
		onEdit,
		onCancel,
		onSave,
		onKey,
		onReset,
		onUndo
	}: {
		row: BudgetCategory;
		/** The household's keys, for an admin; none for a member. */
		keys?: KeyOption[] | undefined;
		open: boolean;
		editing: EditSpec | undefined;
		error: string | undefined;
		busy?: boolean;
		compact: boolean;
		month: string;
		onToggle: () => void;
		onEdit: (spec: EditSpec) => void;
		onCancel: () => void;
		onSave: (spec: EditSpec, value: string) => void;
		onKey: (key: string) => Promise<boolean>;
		onReset: () => void;
		onUndo: (audit: BudgetAudit) => void;
	} = $props();

	const privacy = usePrivacy();
	const corrections = useCorrections();
	const mask = (t: string) => maskAmounts(t, privacy.on);
	const uid = $props.id();
	/** A key chosen from the menu, waiting for Save. */
	let pending = $state<KeyOption | undefined>();
	let saving = $state(false);
	const keyRows = $derived((keys ?? []).map((k) => ({ id: k.id, title: k.title, sub: k.sub })));
	const keyOf = (id: string) => keys?.find((k) => k.id === id);

	async function saveKey() {
		if (!pending || saving) return;
		saving = true;
		const ok = await onKey(pending.id);
		saving = false;
		if (ok) pending = undefined;
	}
</script>

{#snippet head()}
	<button
		type="button"
		class="drow"
		class:open
		aria-expanded={open}
		aria-controls="{uid}-open"
		onclick={() => {
			pending = undefined;
			onToggle();
		}}
	>
		<span class="grow1">
			<span class="ltl">
				<span class="mp-sub mp-w6">{row.id}</span>{#if row.chip}<Chip chip={row.chip} />{/if}
			</span>
			{#if row.meter}
				<span class="mp-track cmeter has-tick" role="img" aria-label={row.meter.aria}>
					<span class="mp-track-clip"><span style:width="{row.meter.fill}%"></span></span>
					<i class="ptick" style:left="{row.meter.tick}%"></i>
				</span>
			{:else}
				<span class="mp-foot mp-ink2">{row.key}</span>
			{/if}
		</span>
		<span class="rv">
			<span class="fig"><Amount fig={row.fig} /></span>
			<span class="mp-foot mp-ink2 nowrap"><BudgetSaid parts={row.right} /></span>
		</span>
		{#if open}<ChevronUp class="lc chv" aria-hidden="true" />{:else}<ChevronDown
				class="lc chv"
				aria-hidden="true"
			/>{/if}
	</button>
{/snippet}

{#snippet saved()}
	{#if row.plan.edit}<Waiting key="budget:{row.plan.edit.id}" />{/if}
	{#if row.saved && !editing}<SavedLine
			saved={row.saved}
			head={row.plan.edit ? corrections.head(`budget:${row.plan.edit.id}`) : 'Saved'}
		/>{/if}
{/snippet}

{#if open}
	<div class="dopen" id="{uid}-open">
		{@render head()}
		<div class="kt">
			<span class="mp-sub">Plan, a month</span>
			{#if row.plan.edit}
				{@const spec = row.plan.edit}
				<span class="fig">
					<EditFigure
						id={figId(spec.id)}
						label="Correct {row.id}’s plan, a month: {figText(row.plan.fig, privacy.on)}"
						open={editing !== undefined}
						onclick={() => {
							pending = undefined;
							onEdit(spec);
						}}
					>
						<Amount fig={row.plan.fig} />
					</EditFigure>
				</span>
			{:else}
				<span class="fig"><Amount fig={row.plan.fig} /></span>
			{/if}
		</div>
		{#if editing}
			{@const spec = editing}
			<Editor
				edit={fromSpec(spec)}
				{error}
				{busy}
				onSave={(value: string) => {
					onSave(spec, value);
				}}
				{onCancel}
			/>
		{/if}
		{#if row.audit}
			{@const audit = row.audit}
			<div class="pk-aud inrow">
				<span>{mask(audit.text)}</span>
				{#if audit.undo}
					<button
						type="button"
						class="mp-btn mp-btn-plain mp-btn-small"
						aria-label="Undo: {mask(audit.text.replace(/^Audit · /, ''))}"
						onclick={() => {
							onUndo(audit);
						}}
					>
						Undo
					</button>
				{/if}
			</div>
		{/if}
		<div class="kt">
			<span class="mp-sub">Rises with</span>
			<span class="keyw">
				{#if keys && keys.length > 0}
					<PillChoice
						value={pending?.id ?? row.rises.key}
						rows={keyRows}
						heading="Rises with"
						label="{row.id} rises with {row.rises.label}. Change it"
						pillClass="keyb"
						footer="Each rate is one of the Projection’s assumptions. A key that is not here is made in the chat."
						align="end"
						{compact}
						onChoose={(id: string) => {
							onReset();
							pending = id === row.rises.key ? undefined : keyOf(id);
						}}
					>
						{#snippet pill()}<span>{row.rises.label}</span>{/snippet}
					</PillChoice>
				{:else}
					<span class="mp-foot mp-ink2">{row.rises.label}</span>
				{/if}
				{#if row.rises.by}<span class="mp-foot mp-ink2"><BudgetSaid parts={row.rises.by} /></span>{/if}
			</span>
		</div>
		{#if pending}
			<div class="edrow" role="group" aria-labelledby="{uid}-kt">
				<span id="{uid}-kt" class="mp-sub mp-w6">{row.id}</span>
				<span class="mp-foot mp-ink2">Rises with</span>
				<div class="ba" aria-live="polite">
					<span class="sr-only">From</span>
					<span class="old">{row.rises.label}</span>
					<ArrowRight class="lc lc-s mp-ink2" aria-hidden="true" />
					<span class="sr-only">to</span>
					<b>{pending.title} {pending.sub}</b>
				</div>
				<span class="mp-foot mp-ink2">
					From {month === '2026-11' ? 'November' : 'November, the open month; October keeps its own'}. The Budget
					forecast runs again when you save.
				</span>
				{#if error}<span class="mp-foot c-alert" role="alert">Not saved: {error}</span>{/if}
				<div class="flex gap-2">
					<button
						type="button"
						class="mp-btn mp-btn-primary mp-btn-small"
						aria-disabled={saving}
						onclick={() => void saveKey()}
					>
						Save
					</button>
					<button
						type="button"
						class="mp-btn mp-btn-tinted mp-btn-small cancel"
						onclick={() => {
							pending = undefined;
							onReset();
						}}
					>
						Cancel
					</button>
				</div>
			</div>
		{/if}
		{#if row.lines}
			<div class="mhead">
				<span class="mp-over mp-ink2">{row.lines.title}</span>
				<span class="mp-foot mp-ink2">{row.lines.note}</span>
			</div>
			{#each row.lines.rows as line, n (n)}
				<div class="trl">
					<span class="grow1">
						<span class="mp-sub">{line.name}</span>
						<span class="mp-foot mp-ink2">{line.sub}</span>
					</span>
					<span class="fig"><Amount fig={line.fig} /></span>
				</div>
			{/each}
			{#if row.lines.empty}<p class="mp-foot mp-ink2 pp">{row.lines.empty}</p>{/if}
		{/if}
		{@render saved()}
	</div>
{:else}
	{@render head()}
	{@render saved()}
{/if}
