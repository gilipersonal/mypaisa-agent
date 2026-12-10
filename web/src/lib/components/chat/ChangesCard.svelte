<script lang="ts">
	// The What changed card (MA-40; board Web v4 · What changed this week, d1): one card. Its head is the summary, how
	// many changes, the seven days and who made them; under it every change, newest first, under Audit's own day
	// headings, each row as Audit draws it (the time, what changed, before → after, who and how). Over six changes it
	// folds to the four newest. A row opens its record's page, or its own row in Audit when it has none; the foot opens
	// Audit on the same seven days. The rows are read here, through the audit source, as the member signed in may see
	// them (ARCHITECTURE §4.6): a member who is not an admin sees the same card with fewer rows, and nothing says there
	// are more. Nothing on it writes. Hide amounts masks every figure (Audit's Fig). A quiet week points to the last
	// change and opens Audit on all time; a read that failed keeps the question and offers Try again and Audit.
	import { createQuery } from '@tanstack/svelte-query';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import ClipboardList from '@lucide/svelte/icons/clipboard-list';
	import Eye from '@lucide/svelte/icons/eye';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Pencil from '@lucide/svelte/icons/pencil';
	import RotateCcwClock from '@lucide/svelte/icons/rotate-ccw-clock';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { changesQuery, type AuditFilters, type RowItem } from '#lib/api/audit.ts';
	import type { ChangesCard } from '#lib/cards/changes.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import BeforeAfter from '#lib/components/audit/BeforeAfter.svelte';
	import { useAudit } from '#lib/components/audit/context.ts';
	import { useAdminFlag } from '#lib/components/shell/role.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import {
		AUDIT_ALL,
		AUDIT_WEEK,
		HOME,
		daysShown,
		foldLabel,
		howWords,
		lastChange,
		rowAction,
		rowHint,
		weekOf,
		whoWords
	} from './changes.ts';
	import '#lib/styles/audit.css';
	import './changes.css';

	let { card, onTap }: { card: ChangesCard; onTap: (action: CardAction) => void } = $props();

	const WEEK: AuditFilters = { who: null, record: null, range: { kind: 'week' } };
	const ALL: AuditFilters = { who: null, record: null, range: { kind: 'all' } };
	const ICON = {
		opened: Eye,
		in_place: Pencil,
		chat: MessageCircle,
		file: Paperclip,
		check_in: CircleCheck,
		schedule: CalendarClock
	} as const;

	const uid = $props.id();
	const source = useAudit();
	const admin = useAdminFlag();
	// Every member reads the household's rows they may see, whatever the head's whose-view pill says: the week is theirs.
	const read = createQuery(() => changesQuery(source, 'household', WEEK));
	const week = $derived(read.data ? weekOf(read.data, admin) : undefined);
	const quiet = $derived(week?.changes.length === 0);
	// A quiet week points to the last change there ever was, read only when the week has none.
	const ever = createQuery(() => ({ ...changesQuery(source, 'household', ALL), enabled: quiet }));
	let open = $state(false);
	let tech = $state(false);
	const days = $derived(week ? daysShown(week, open) : []);
	const fold = $derived(week ? foldLabel(week, open) : undefined);
	const subParts = $derived(week?.sub.split(' · ') ?? []);
	/** The row's place in the rise: 45 ms apart, at most eight (motion.css). */
	const order = $derived(new Map(days.flatMap((d) => d.rows).map((r, i) => [r.id, Math.min(i, 7)])));
</script>

{#snippet over()}
	<div class="wk-top">
		<span class="mp-over mp-ink2"><RotateCcwClock class="lc" aria-hidden="true" />What changed · last 7 days</span>
	</div>
{/snippet}

{#snippet moved()}
	<div class="wk-mv">
		<TrendingUp class="lc" aria-hidden="true" />
		<span>
			Prices and the pound moved too: they change what records are worth, not the records. <button
				type="button"
				class="wk-a"
				onclick={() => {
					onTap(HOME);
				}}
			>
				What moved net worth
			</button>, on Home, says what they did.
		</span>
	</div>
{/snippet}

{#snippet row(r: RowItem)}
	{@const Icon = ICON[r.how]}
	<button
		type="button"
		class="wk-row"
		style:--i={order.get(r.id) ?? 0}
		title={rowHint(r)}
		data-testid={TestIDs.chatChangesRow}
		onclick={() => {
			onTap(rowAction(r));
		}}
	>
		<span class="wk-tm">{r.time}</span>
		<span class="wk-mn">
			<span class="wk-t">{r.title}</span>
			{#if r.change}
				<span class="wk-l wk-ba">
					{#if r.change.label}<span class="au-ba-b">{r.change.label}</span>{/if}<BeforeAfter
						before={r.change.before}
						after={r.change.after}
					/>
				</span>
			{:else if r.line}
				<span class="wk-l">{r.line}</span>
			{/if}
			<span class="wk-w"><Icon class="lc wk-hi" aria-hidden="true" />{whoWords(r)} · {howWords(r)}</span>
			<span class="sr-only">. {rowHint(r)}</span>
		</span>
		<ChevronRight class="lc wk-ch" aria-hidden="true" />
	</button>
{/snippet}

{#if read.isError && !read.data}
	<div class="cc wk" role="group" aria-label="The audit log could not be read" data-testid={TestIDs.chatChanges}>
		<div class="cc-h">
			{@render over()}
			<span class="mp-hl" role="alert">The audit log could not be read just now</span>
			<span class="mp-foot mp-ink2">
				So this answer has no list. Nothing is lost: every row is kept, and a row is never edited or deleted.
			</span>
		</div>
		<div class="cc-a wk-act">
			<!-- never disabled while it reads again, so the focus stays on it -->
			<button
				type="button"
				class="mp-btn mp-btn-primary mp-btn-small"
				data-testid={TestIDs.chatChangesRetry}
				onclick={() => void read.refetch()}
			>
				<RotateCw class="lc" aria-hidden="true" />Try again
			</button>
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				data-testid={TestIDs.chatChangesOpen}
				onclick={() => {
					onTap(AUDIT_WEEK);
				}}
			>
				Open Audit
			</button>
		</div>
	</div>
	<span class="aimeta wk-src">
		<TriangleAlert class="lc" aria-hidden="true" /> get_audit did not answer · {card.body.at}
	</span>
{:else if !week}
	<!-- MA-390 1c (t5): the card's own shape while get_audit answers, its head and rows breathing, and the chat's reading
	     line in its foot; the card comes in whole -->
	<div class="cc wk" role="group" aria-label="What changed, loading" aria-busy="true" data-testid={TestIDs.chatChanges}>
		<div class="cc-h">
			{@render over()}
			<span class="mp-skel wk-sk wk-sk-h" aria-hidden="true"></span>
			<span class="mp-skel wk-sk wk-sk-s" aria-hidden="true"></span>
		</div>
		<div class="wk-list" aria-hidden="true">
			<div class="wk-day"><span class="mp-skel wk-sk wk-sk-d"></span></div>
			{#each [62, 48, 70] as width (width)}
				<div class="wk-row wk-skrow">
					<span class="mp-skel wk-sk wk-sk-tm"></span>
					<span class="wk-mn">
						<span class="mp-skel wk-sk" style:width="{width}%"></span>
						<span class="mp-skel wk-sk wk-sk-l" style:width="{width + 16}%"></span>
					</span>
				</div>
			{/each}
		</div>
		<div class="reading wk-reading" role="status">
			<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span><span>Reading the audit log…</span>
		</div>
	</div>
{:else}
	<div
		class="cc wk"
		role="group"
		aria-label="What changed this week"
		aria-describedby="{uid}-plain"
		data-testid={TestIDs.chatChanges}
	>
		<div class="cc-h">
			{@render over()}
			<span class="mp-hl">{week.head}</span>
			<span class="mp-foot mp-ink2">
				{#each subParts as part, i (i)}{i > 0 ? ' · ' : ''}<span class:wk-nw={!quiet}>{part}</span>{/each}
			</span>
		</div>
		{#if quiet}
			<div class="cc-b">
				<div class="lk">
					<RotateCcwClock class="lc" aria-hidden="true" />
					<span aria-live="polite">{ever.data ? lastChange(ever.data) : 'Finding the last change…'}</span>
				</div>
			</div>
			{@render moved()}
			<button
				type="button"
				class="wk-open"
				data-testid={TestIDs.chatChangesOpen}
				onclick={() => {
					onTap(AUDIT_ALL);
				}}
			>
				<span>Open Audit, all time</span><ChevronRight class="lc" aria-hidden="true" />
			</button>
		{:else}
			<div class="wk-list" id="{uid}-list">
				{#each days as day (day.label)}
					<div class="wk-day"><span>{day.label}</span><span>{day.count}</span></div>
					{#each day.rows as r (r.id)}{@render row(r)}{/each}
				{/each}
			</div>
			{#if fold}
				<button
					type="button"
					class="wk-fold"
					aria-expanded={open}
					aria-controls="{uid}-list"
					data-testid={TestIDs.chatChangesMore}
					onclick={() => {
						open = !open;
					}}
				>
					<span>{fold}</span>{#if open}<ChevronUp class="lc" aria-hidden="true" />{:else}<ChevronDown
							class="lc"
							aria-hidden="true"
						/>{/if}
				</button>
			{/if}
			{@render moved()}
			<button
				type="button"
				class="wk-open"
				data-testid={TestIDs.chatChangesOpen}
				onclick={() => {
					onTap(AUDIT_WEEK);
				}}
			>
				<span class="wk-open-w">
					<span>Open Audit, last 7 days</span><span class="wk-l">{week.foot}</span>
				</span><ChevronRight class="lc" aria-hidden="true" />
			</button>
			<button
				type="button"
				class="wk-fold"
				aria-expanded={tech}
				aria-controls="{uid}-tech"
				data-testid={TestIDs.chatChangesTech}
				onclick={() => {
					tech = !tech;
				}}
			>
				<span>Technical</span>{#if tech}<ChevronUp class="lc" aria-hidden="true" />{:else}<ChevronDown
						class="lc"
						aria-hidden="true"
					/>{/if}
			</button>
			{#if tech}
				<div class="wk-tech" id="{uid}-tech">
					{#each week.tech as t (t.label)}
						<div class="kvr"><span>{t.label}</span><span>{t.value}</span></div>
					{/each}
				</div>
			{/if}
		{/if}
		<p class="sr-only" id="{uid}-plain">{week.plain}</p>
	</div>
	<span class="aimeta wk-src"><ClipboardList class="lc" aria-hidden="true" /> {week.source}</span>
{/if}
