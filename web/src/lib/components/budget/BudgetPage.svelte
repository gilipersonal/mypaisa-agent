<script lang="ts">
	// The Budget page (MA-96; board Web v4 · Budget 1a, one ledger that adds up; picked Tue 1 Dec 2026). The month is a
	// short ledger whose lines (income, spending, the EMIs, the SIP, a pot) add up to its surplus; a tap on a line opens
	// what makes it beside it (under it in one column): the pay with its history and what is planned ahead, the
	// categories with their plan, inflation key and statement lines, the loans, the fund or the pot. The months so far
	// sit under the ledger, and the month is stepped through or chosen from its menu. An admin corrects a plan, a key or
	// a figure of income in place; a member sees no pencil and no Undo; nothing is created here, new things come through
	// the chat. The head's four pills (MA-358) set whose view, the currency and Hide amounts, as on every page. MA-263's
	// School fees pot keeps its line and its Undo.
	import { createMutation, createQuery, keepPreviousData, useQueryClient } from '@tanstack/svelte-query';
	import { tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import FileUp from '@lucide/svelte/icons/file-up';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import {
		budgetQuery,
		correctBudgetMutation,
		overviewQuery,
		undoBudgetMutation,
		undoWayMutation,
		wealthKeys
	} from '#lib/api/queries.ts';
	import { useCorrections } from '#lib/components/correct/queue.svelte.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { PAGE_ASKS, monthAsk } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import type { BudgetAudit, BudgetCorrection, LedgerLineId } from '#lib/wealth/budget.ts';
	import type { Overview } from '#lib/wealth/overview.ts';
	import Detail from './Detail.svelte';
	import EmptyBudget from './EmptyBudget.svelte';
	import Ledger from './Ledger.svelte';
	import Loading from './Loading.svelte';
	import MonthsSoFar from './MonthsSoFar.svelte';
	import MonthStep from './MonthStep.svelte';

	const source = useWealth();
	const choice = useHeaderChoice();
	const shell = useShell();
	const queries = useQueryClient();
	const corrections = useCorrections();
	const phone = new MediaQuery('(max-width: 599px)', false);

	/** The month asked for; the open month until one is. */
	let month = $state<string | undefined>();
	/** The line whose detail is open; Spending until another is tapped (or Income, where there is no Spending). */
	let picked = $state<LedgerLineId | undefined>();
	let detailCard: HTMLElement | undefined = $state();

	const budget = createQuery(() => ({
		...budgetQuery(source, { month, view: choice.view, currency: choice.currency }),
		placeholderData: keepPreviousData
	}));
	const people = createQuery(() => ({
		...overviewQuery(source, choice.view, choice.currency),
		placeholderData: keepPreviousData,
		select: (o: Overview) => ({ views: o.views, rate: o.hero.rate })
	}));
	// As a records.changed frame does (MA-208): every wealth page reads again. The correction row closes once the change
	// is kept, not once the read is back, so a slow read shows its banner over the last figures.
	const refresh = () => {
		void queries.invalidateQueries({ queryKey: wealthKeys.all });
	};
	const correct = createMutation(() => ({ ...correctBudgetMutation(source), onSuccess: refresh }));
	const undoChange = createMutation(() => ({ ...undoBudgetMutation(source), onSuccess: refresh }));
	const undoWay = createMutation(() => ({ ...undoWayMutation(source), onSuccess: refresh }));

	const data = $derived(budget.data);
	const running = $derived(Boolean(data) && budget.isFetching && !budget.isPlaceholderData && !budget.isError);
	const failed = $derived(Boolean(data) && budget.isError);
	const lines = $derived(data?.ledger.lines.map((l) => l.id) ?? []);
	const selected = $derived<LedgerLineId>(
		picked && lines.includes(picked) ? picked : lines.includes('spending') ? 'spending' : 'income'
	);
	const detail = $derived(data?.details.find((d) => d.line === selected));
	const undoError = $derived(undoChange.error?.message ?? undoWay.error?.message);

	async function pick(id: LedgerLineId) {
		picked = id;
		await tick();
		// In one column what makes it is under the ledger: bring its head into view when it is out of sight.
		if (detailCard && detailCard.getBoundingClientRect().top > window.innerHeight - 80)
			detailCard.scrollIntoView({ block: 'start' });
	}

	function undo(audit: BudgetAudit) {
		if (!audit.undo) return;
		if (audit.undo.kind === 'way') undoWay.mutate(audit.undo.id);
		else undoChange.mutate(audit.undo.id);
	}

	async function save(c: BudgetCorrection, words?: string): Promise<boolean> {
		if (words !== undefined && !corrections.online) {
			// Offline: kept in this browser and sent once when the connection is back (MA-201).
			corrections.queue(
				`budget:${c.id}`,
				{ to: 'budget', correction: c },
				words,
				c.id.startsWith('plan:') ? 'the plan' : 'the figure'
			);
			return true;
		}
		try {
			await correct.mutateAsync(c);
			return true;
		} catch {
			return false; // the row stays open and says why
		}
	}
</script>

<div class="mp-pagepad bud">
	<header class="mp-pagehead">
		<div class="flex min-w-0 flex-col gap-1">
			<h1 class="mp-large">Budget</h1>
			<p class="mp-foot mp-ink2 pp">
				{data ? data.head : budget.isError ? 'Could not be read · Illustrative' : 'Reading the budget · Illustrative'}
			</p>
		</div>
		<HeaderControls
			views={people.data?.views}
			rate={people.data?.rate}
			ask={data && !data.empty ? monthAsk(data.month.label, data.month.open) : PAGE_ASKS.budget}
		/>
	</header>
	<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
	<PauseBanner />

	{#if data?.empty}
		<EmptyBudget empty={data.empty} adminName={data.adminName} />
	{:else if data}
		<MonthStep
			month={data.month}
			months={data.months}
			note={data.menuNote}
			compact={phone.current}
			onPick={(id: string) => (month = id)}
		/>

		{#if running}
			<div class="banner" role="status">
				<LoaderCircle class="lc" aria-hidden="true" />
				<div class="grow1">
					<span class="mp-sub mp-w6">Bringing the budget up to date</span>
					<span class="mp-foot mp-ink2">
						The figures below were read on {data.read}. New ones land in a few seconds.
					</span>
					<div class="pbar" aria-hidden="true"><span></span></div>
				</div>
			</div>
		{:else if failed}
			<div class="banner err" role="alert">
				<CircleAlert class="lc" aria-hidden="true" />
				<div class="grow1">
					<span class="mp-sub mp-w6">The budget could not be brought up to date</span>
					<span class="mp-foot mp-ink2">
						The figures below were read on {data.read}. Nothing is lost. Try again, or ask in the chat.
					</span>
					<div class="btnrow">
						<button type="button" class="mp-btn mp-btn-primary mp-btn-small" onclick={() => budget.refetch()}>
							<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
						</button>
						<button
							type="button"
							class="mp-btn mp-btn-tinted mp-btn-small"
							onclick={() => {
								shell.openChat();
							}}
						>
							<MessageCircle class="lc lc-s" aria-hidden="true" />Ask in the chat
						</button>
					</div>
				</div>
			</div>
		{/if}

		{#if data.banner}
			<div class="banner">
				<FileUp class="lc" aria-hidden="true" />
				<div class="grow1">
					<span class="mp-sub mp-w6">{data.banner.title}</span>
					<span class="mp-foot mp-ink2">{data.banner.text}</span>
					{#if data.admin}
						<div class="btnrow">
							<button
								type="button"
								class="mp-btn mp-btn-primary mp-btn-small"
								onclick={() => {
									shell.openChat();
								}}
							>
								<MessageCircle class="lc lc-s" aria-hidden="true" />Open the review in the chat
							</button>
						</div>
					{/if}
				</div>
			</div>
		{/if}

		<div class="mp-cols" class:stale={running}>
			<div class="mp-col">
				<Ledger
					ledger={data.ledger}
					{selected}
					open={data.month.open}
					onPick={(id: LedgerLineId) => void pick(id)}
					{undoError}
					onUndo={undo}
				/>
				<MonthsSoFar
					months={data.months}
					current={data.month.id}
					note={data.historyNote}
					compact={phone.current}
					onPick={(id: string) => (month = id)}
				/>
			</div>
			<div class="mp-col">
				{#if detail}
					<section class="mp-card cpad bud-detail" aria-labelledby="bud-detail-h" bind:this={detailCard}>
						<Detail
							{detail}
							admin={data.admin}
							adminName={data.adminName}
							compact={phone.current}
							error={correct.error?.message}
							busy={correct.isPending}
							onSave={save}
							onReset={() => {
								correct.reset();
							}}
							onUndo={undo}
						/>
					</section>
				{/if}
			</div>
		</div>
	{:else if budget.isError}
		<div class="mp-card cpad" role="alert">
			<h2 class="mp-hl">Budget could not be read</h2>
			<p class="mp-foot mp-ink2 pp">Nothing is lost: the budget is saved as it was. Try again in a moment.</p>
			<div class="btnrow">
				<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" onclick={() => budget.refetch()}>
					<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
				</button>
				<button
					type="button"
					class="mp-btn mp-btn-plain mp-btn-small"
					onclick={() => {
						shell.openChat();
					}}
				>
					<MessageCircle class="lc lc-s" aria-hidden="true" />Ask in the chat
				</button>
			</div>
		</div>
	{:else}
		<Loading />
	{/if}
</div>
