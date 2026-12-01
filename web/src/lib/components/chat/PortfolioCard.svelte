<script lang="ts">
	// The Portfolio card (MA-36; board Web v4 · Portfolio and Confirm cards, e1): one card, the total and the day's move
	// on one line, the whose-view tabs under it, then one 56 px row per holding, four then More. The tabs are the head's
	// whose-view pill: the card opens on the pill's choice, and a tab chosen here moves the pill, so the page behind and
	// the card never disagree. Every figure is the engine's, read through the wealth source; Hide amounts masks each one.
	// Nothing on it writes, so every member sees it; Open Assets · Investments opens Assets filtered to that kind (MA-80).
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CirclePlus from '@lucide/svelte/icons/circle-plus';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import Clock from '@lucide/svelte/icons/clock';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { overviewQuery, portfolioQuery, ratesQuery } from '#lib/api/queries.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { assetsView } from '#lib/components/records/filters.svelte.ts';
	import Money from '#lib/components/records/Money.svelte';
	import { useAdminFlag } from '#lib/components/shell/role.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { arrow, closeDay, moreLabel, plainOf, rowsShown, tabOn, waitingTabs } from './portfolio.ts';
	import '#lib/styles/portfolio.css';

	let { privacy = false, onTap }: { privacy?: boolean; onTap: (action: CardAction) => void } = $props();

	const uid = $props.id();
	const choice = useHeaderChoice();
	const source = useWealth();
	const admin = useAdminFlag();
	const read = createQuery(() => ({
		...portfolioQuery(source, choice.view, choice.currency),
		placeholderData: keepPreviousData
	}));
	// While the holdings are first read, the tabs are the pill's own views; the rates say which close they are valued at.
	const views = createQuery(() => overviewQuery(source, choice.view, choice.currency));
	const rates = createQuery(() => ratesQuery(source));
	const p = $derived(read.data);
	const tabs = $derived(p?.tabs ?? waitingTabs(views.data?.views, admin));
	const on = $derived(tabOn(tabs, choice.view));
	let open = $state(false);
	let tech = $state(false);
	const more = $derived(p ? moreLabel(p, open) : undefined);
	const plain = $derived(p ? plainOf(p, privacy) : '');
	const skeleton = ['52%', '40%', '34%', '46%'];

	function openAssets() {
		assetsView.set({ kind: 'investments', country: 'all', matures: 'any' });
		onTap('go.assets');
	}
</script>

{#snippet tabBar()}
	<div class="mp-seg po-seg" role="group" aria-label="Whose holdings">
		{#each tabs as t (t.id)}
			<button
				type="button"
				class="mp-seg-i"
				class:on={t.id === on}
				aria-pressed={t.id === on}
				data-testid={TestIDs.chatPortfolioTab}
				onclick={() => {
					// The card's tab is the pill: choosing one here moves the head's choice too.
					choice.setView(t.id);
				}}
			>
				{t.label}
			</button>
		{/each}
	</div>
{/snippet}

{#if read.isError && !p}
	<div class="cc po" role="group" aria-label="Portfolio, not loaded" data-testid={TestIDs.chatPortfolio}>
		<div class="cc-h">
			<span class="mp-over mp-ink2">Portfolio · not loaded</span>
			<span class="mp-hl">The holdings didn’t load</span>
		</div>
		<div class="cc-b">
			<p class="po-err" role="alert">
				<CircleAlert class="lc" aria-hidden="true" /><span>
					MyPaisa couldn’t reach the server, so there is nothing to show yet. Your records are as they were.
				</span>
			</p>
		</div>
		<div class="cc-a">
			<!-- never disabled while it reads again, so the focus stays on it -->
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				data-testid={TestIDs.chatPortfolioRetry}
				onclick={() => void read.refetch()}
			>
				<RotateCcw class="lc" aria-hidden="true" />Try again
			</button>
		</div>
	</div>
{:else if p?.empty}
	<div class="cc po" role="group" aria-label="Portfolio, no holdings yet" data-testid={TestIDs.chatPortfolio}>
		<div class="cc-h">
			<span class="mp-over mp-ink2">Portfolio</span>
			<span class="mp-hl">No holdings yet</span>
			<p class="po-text">
				Funds, shares and ETFs show here once they are registered, each with its value, the day’s move and its XIRR.
				Tell MyPaisa about one in your own words, as you would say it.
			</p>
		</div>
		{#if admin}
			<div class="cc-a">
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onTap('chat.add');
					}}
				>
					<CirclePlus class="lc" aria-hidden="true" />Add anything
				</button>
			</div>
		{/if}
		<div class="cc-f"><span>Nothing to value yet</span></div>
	</div>
{:else}
	<div
		class="cc po"
		role="group"
		aria-label={p ? 'Portfolio' : 'Portfolio, loading'}
		aria-busy={!p}
		aria-describedby={p ? `${uid}-plain` : undefined}
		data-testid={TestIDs.chatPortfolio}
	>
		<div class="cc-h">
			{#if p}
				<span class="mp-over mp-ink2">{p.over}</span>
				<span class="po-head">
					<span class="po-tot"><Money fig={p.total} /></span>
					<span class="po-day">
						<span class:po-dn={p.day.tone === 'down'} class:po-up={p.day.tone === 'up'}>
							{arrow(p.day)}{#if p.day.fig}<Money fig={p.day.fig} />{/if}
						</span>
						{p.dayWord}
					</span>
				</span>
				<span class="po-sub">{p.count}</span>
			{:else}
				<span class="mp-over mp-ink2">Portfolio</span>
				<span class="mp-skel po-sk-big" aria-hidden="true"></span>
			{/if}
		</div>
		{@render tabBar()}
		{#if p}
			{#if p.behindNote}
				<p class="po-note"><Clock class="lc" aria-hidden="true" /><span>{p.behindNote}</span></p>
			{/if}
			<div class="po-rows">
				{#each rowsShown(p, open) as row (row.id)}
					<div class="po-row">
						<span class="po-n">
							<span class="po-nm">{row.name}</span>
							<span class="po-sub">{row.note}</span>
							{#if row.chip}
								<span class="mp-chip chip-s mp-pause">
									<CircleQuestionMark class="lc" aria-hidden="true" />{row.chip.text}
								</span>
							{/if}
						</span>
						<span class="po-v">
							<span class="po-vv"><Money fig={row.fig} /></span>
							{#if row.own}<span class="po-sub"><Money fig={row.own} /></span>{/if}
							{#if row.behind}
								<span class="mp-chip chip-s mp-pause"><Clock class="lc" aria-hidden="true" />{row.behind}</span>
							{:else if row.move}
								<span class="po-mv" class:po-dn={row.move.tone === 'down'} class:po-up={row.move.tone === 'up'}>
									{arrow(row.move)}{row.move.pct}
								</span>
							{:else}
								<span class="po-mv po-ink2" role="img" aria-label="no move in these figures">—</span>
							{/if}
						</span>
					</div>
				{/each}
			</div>
			{#if more}
				<button
					type="button"
					class="po-more"
					aria-expanded={open}
					data-testid={TestIDs.chatPortfolioMore}
					onclick={() => {
						open = !open;
					}}
				>
					{#if open}<ChevronUp class="lc" aria-hidden="true" />{:else}<ChevronDown
							class="lc"
							aria-hidden="true"
						/>{/if}{more}
				</button>
			{/if}
			<button type="button" class="po-open" data-testid={TestIDs.chatPortfolioOpen} onclick={openAssets}>
				Open Assets · Investments<ChevronRight class="lc" aria-hidden="true" />
			</button>
			<button
				type="button"
				class="po-fold"
				aria-expanded={tech}
				onclick={() => {
					tech = !tech;
				}}
			>
				Technical{#if tech}<ChevronUp class="lc" aria-hidden="true" />{:else}<ChevronDown
						class="lc"
						aria-hidden="true"
					/>{/if}
			</button>
			{#if tech}
				<div class="po-tech">
					{#each p.tech as row (row.label)}
						<div class="kvr"><span>{row.label}</span><span>{maskAmounts(row.value, privacy)}</span></div>
					{/each}
				</div>
			{/if}
			<p class="sr-only" id="{uid}-plain">{plain}</p>
		{:else}
			<div class="po-rows" aria-hidden="true">
				{#each skeleton as width (width)}
					<div class="po-row">
						<span class="mp-skel po-sk-n" style:width></span><span class="mp-skel po-sk-v"></span>
					</div>
				{/each}
			</div>
			<div class="cc-f">
				<span class="po-wait">
					<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>Valuing the holdings at {closeDay(
						rates.data?.day
					)}’s close…
				</span>
			</div>
		{/if}
	</div>
{/if}
