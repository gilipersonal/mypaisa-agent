<script lang="ts">
	// What makes a line of the ledger (MA-96, boards 1 to 6, 11, 12 and 19): the categories with their plan, key and
	// lines; each member's pay with its history and what is planned ahead; the loans; the fund; or the pot. An admin
	// corrects a plan, a key or a figure of income in place, one at a time, the one way every page does (MA-201, f1):
	// the figure's row opens into the editor, before → after shows, and Save keeps it with its audit line; saved offline,
	// it waits in this browser. The EMIs, the SIP and the pot are read-only here, each a way to its own record. A member
	// sees no pencil, and is told whose the budget is.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PathnameWithSearchOrHash as Pathname } from '$app/types';
	import { tick } from 'svelte';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lock from '@lucide/svelte/icons/lock';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import Editor from '#lib/components/correct/Editor.svelte';
	import { useCorrections } from '#lib/components/correct/queue.svelte.ts';
	import SavedLine from '#lib/components/correct/SavedLine.svelte';
	import Waiting from '#lib/components/correct/Waiting.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import type { BudgetAudit, BudgetCorrection, BudgetDetail } from '#lib/wealth/budget.ts';
	import { figureText, fromSpec } from '#lib/wealth/edit.ts';
	import type { EditSpec } from '#lib/wealth/projection.ts';
	import BudgetSaid from './BudgetSaid.svelte';
	import CategoryRow from './CategoryRow.svelte';
	import { figId, figText } from './said.ts';

	let {
		detail,
		admin,
		adminName,
		month,
		compact,
		error,
		onSave,
		busy = false,
		onReset,
		onUndo,
		onAsk
	}: {
		detail: BudgetDetail;
		admin: boolean;
		adminName: string;
		month: string;
		compact: boolean;
		error: string | undefined;
		/** Keeps a correction, or, given the words of its change, keeps it in this browser while offline. */
		onSave: (correction: BudgetCorrection, words?: string) => Promise<boolean>;
		/** A correction is on its way to the write service. */
		busy?: boolean;
		onReset: () => void;
		onUndo: (audit: BudgetAudit) => void;
		onAsk: () => void;
	} = $props();

	const corrections = useCorrections();
	const privacy = usePrivacy();
	/** The figure being corrected, by its correction's id; one at a time on the page. */
	let editing = $state<string | undefined>();
	/** The category opened, by its name. */
	let opened = $state<string | undefined>();

	function edit(spec: EditSpec) {
		onReset();
		corrections.forget(`budget:${spec.id}`);
		editing = editing === spec.id ? undefined : spec.id;
	}

	async function back(id: string) {
		await tick();
		document.getElementById(figId(id))?.focus();
	}

	function cancel() {
		const was = editing;
		editing = undefined;
		onReset();
		if (was) void back(was);
	}

	async function save(spec: EditSpec, value: string) {
		const f = fromSpec(spec);
		const correction: BudgetCorrection = {
			target: 'budget',
			id: spec.id,
			value,
			...(spec.current !== undefined ? { seen: spec.current } : {})
		};
		if (!(await onSave(correction, `${f.before} → ${figureText(f, value)}`))) return;
		editing = undefined;
		void back(spec.id);
	}

	const goForecast = () => void goto(resolve('/projection'));
</script>

<div class="flex flex-col gap-1">
	<span class="mp-over mp-ink2">What makes it</span>
	<h2 id="bud-detail-h" class="mp-hl pp" aria-live="polite"><BudgetSaid parts={detail.title} drop={false} /></h2>
</div>
<span class="mp-foot mp-ink2">{detail.note}</span>

{#if detail.kind === 'spending'}
	<div>
		{#each detail.rows as row (row.id)}
			<CategoryRow
				{row}
				keys={detail.keys}
				open={opened === row.id}
				editing={row.plan.edit && editing === row.plan.edit.id ? row.plan.edit : undefined}
				{error}
				{busy}
				{compact}
				{month}
				onToggle={() => {
					opened = opened === row.id ? undefined : row.id;
					editing = undefined;
					onReset();
				}}
				onEdit={edit}
				onCancel={cancel}
				onSave={(spec: EditSpec, value: string) => void save(spec, value)}
				onKey={(key: string) => onSave({ target: 'budget', id: `key:${row.id}`, value: key })}
				{onReset}
				{onUndo}
			/>
		{/each}
	</div>
	{#if detail.source}<p class="mp-foot mp-ink2 pp">{detail.source}</p>{/if}
	<div class="note">
		{#if admin}
			<MessageCircle class="lc" aria-hidden="true" />
			<span class="mp-foot grow1">
				<b class="mp-w6">New categories are made in the chat,</b> never on this page: say “plan £60 a month for …” and confirm
				its card.
			</span>
		{:else}
			<Lock class="lc" aria-hidden="true" />
			<span class="mp-foot grow1">
				<b class="mp-w6">Only an admin changes the budget;</b>
				{adminName} is one. You can ask about any figure in the chat.
			</span>
		{/if}
		<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" onclick={onAsk}>
			<MessageCircle class="lc lc-s" aria-hidden="true" />Ask in the chat
		</button>
	</div>
{:else if detail.kind === 'income'}
	{#each detail.groups as group (group.name)}
		<div class="hgrp">
			<div class="ghead">
				<h3 class="mp-hl pp">{group.name}</h3>
				{#if group.growth}<span class="mp-chip chip-s mp-add">{group.growth}</span>{/if}
			</div>
			{#each group.rows as row (row.id)}
				<div class="hrow">
					<span class="grow1">
						<span class="mp-sub mp-w6">{row.title}</span>
						<span class="mp-foot mp-ink2">{row.sub}</span>
					</span>
					<span class="rv">
						{#if row.edit}
							{@const spec = row.edit}
							<span class="fig">
								<EditFigure
									id={figId(spec.id)}
									label="Correct {spec.title}, {spec.field}: {figText(row.fig, privacy.on)}"
									open={editing === spec.id}
									onclick={() => {
										edit(spec);
									}}
								>
									<Amount fig={row.fig} />
								</EditFigure>
							</span>
						{:else}
							<span class="fig"><Amount fig={row.fig} /></span>
						{/if}
						{#if row.plan}<span class="mp-chip chip-s mp-neutral">Plan item</span>{/if}
						{#if row.inr}<span class="mp-foot mp-ink2"><Amount fig={row.inr} /></span>{/if}
					</span>
				</div>
				{#if row.edit && editing === row.edit.id}
					{@const spec = row.edit}
					<Editor
						edit={fromSpec(spec)}
						{error}
						{busy}
						onSave={(value: string) => void save(spec, value)}
						onCancel={cancel}
					/>
				{/if}
				{#if row.edit}<Waiting key="budget:{row.edit.id}" />{/if}
				{#if row.saved && !(row.edit && editing === row.edit.id)}<SavedLine
						saved={row.saved}
						head={row.edit ? corrections.head(`budget:${row.edit.id}`) : 'Saved'}
					/>{/if}
			{/each}
		</div>
	{/each}
	<p class="mp-foot mp-ink2 pp">{detail.foot}</p>
{:else if detail.kind === 'records'}
	<div>
		{#each detail.rows as row (row.id)}
			<a class="hrow" href={resolve(row.href as Pathname)}>
				<span class="grow1">
					<span class="mp-sub mp-w6">{row.title}</span>
					<span class="mp-foot mp-ink2">{row.sub}</span>
				</span>
				<span class="rv">
					<span class="fig"><Amount fig={row.fig} /></span>
					{#if row.second}<span class="mp-foot mp-ink2"><Amount fig={row.second} /></span>{/if}
				</span>
				<ChevronRight class="lc chv" aria-hidden="true" />
			</a>
		{/each}
	</div>
	<div class="note">
		<Lock class="lc" aria-hidden="true" />
		<span class="mp-foot grow1"><b class="mp-w6">Not corrected here.</b> {detail.lock}</span>
	</div>
{:else}
	<div class="kvs">
		{#each detail.rows as row (row.title)}
			<div class="kt">
				<span class="grow1 flex flex-col">
					<span class="mp-sub mp-w6">{row.title}</span>
					<span class="mp-foot mp-ink2"><BudgetSaid parts={row.sub} /></span>
				</span>
				<span class="rv">
					<span class="fig"><Amount fig={row.fig} /></span>
					{#if row.plan}<span class="mp-chip chip-s mp-neutral">Plan item</span>{/if}
				</span>
			</div>
		{/each}
	</div>
	<div class="btnrow">
		<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" onclick={goForecast}>
			<TrendingUp class="lc lc-s" aria-hidden="true" />Year by year, on the Budget forecast
		</button>
		<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" onclick={goForecast}>
			<CalendarDays class="lc lc-s" aria-hidden="true" />Open it on Plans
		</button>
	</div>
	<div class="note">
		<Lock class="lc" aria-hidden="true" />
		<span class="mp-foot grow1"><b class="mp-w6">Not corrected here.</b> {detail.lock}</span>
	</div>
{/if}
