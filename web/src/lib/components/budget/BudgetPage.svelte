<script lang="ts">
	// The Budget page's open month (MA-263; board Web v4 · Plans in the chat 2a states, the pot in the November budget):
	// the planned surplus and how it splits, each member's income, and November's plan line by line. A line a
	// rearrangement put in comes first, marked with the time it was added, and its change's audit row carries Undo for
	// an admin, as on the chat's card. Nothing is created here. The head's four pills (MA-358) set the currency and Hide
	// amounts, as on every page; the rest of the Budget page (October closed, plan against actual) is MA-96's.
	import { createMutation, createQuery, keepPreviousData, useQueryClient } from '@tanstack/svelte-query';
	import { budgetMonthQuery, overviewQuery, undoWayMutation, wealthKeys } from '#lib/api/queries.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import type { BudgetLine } from '#lib/wealth/budget.ts';
	import type { Overview } from '#lib/wealth/overview.ts';
	import BudgetIcon from './BudgetIcon.svelte';

	const source = useWealth();
	const choice = useHeaderChoice();
	const privacy = usePrivacy();
	const queries = useQueryClient();
	const mask = (t: string) => maskAmounts(t, privacy.on);

	let shown = $state('november');
	const month = createQuery(() => ({
		...budgetMonthQuery(source, choice.currency),
		placeholderData: keepPreviousData
	}));
	const people = createQuery(() => ({
		...overviewQuery(source, choice.view, choice.currency),
		placeholderData: keepPreviousData,
		select: (o: Overview) => ({ views: o.views, rate: o.hero.rate })
	}));
	const undo = createMutation(() => ({
		...undoWayMutation(source),
		onSuccess: () => queries.invalidateQueries({ queryKey: wealthKeys.all })
	}));
	const data = $derived(month.data);
</script>

{#snippet line(l: BudgetLine)}
	<div class="lrow">
		<span class="mp-icontile mp-neutral"><BudgetIcon name={l.icon} /></span>
		<div class="rtx flex flex-col">
			<span class="mp-sub mp-w6">{l.name}</span>
			<span class="mp-foot mp-ink2">{mask(l.sub)}</span>
		</div>
		<div class="lrv">
			<span class="mp-sub mp-w6 tnum"><Amount fig={l.fig} /></span>
			{#if l.added}<span class="mp-chip mp-add">{l.added}</span>{/if}
		</div>
	</div>
{/snippet}

<div class="mp-pagepad bud">
	<header class="mp-pagehead">
		<div class="flex min-w-0 flex-col gap-1">
			<h1 class="mp-large">Budget</h1>
			<p class="mp-foot mp-ink2">{data?.head ?? 'This month’s plan, take-home'}</p>
		</div>
		<HeaderControls views={people.data?.views} rate={people.data?.rate} />
	</header>

	{#if data?.empty}
		<div class="mp-card cpad">
			<h2 class="mp-hl">No budget yet</h2>
			<p class="mp-foot mp-ink2 pp">
				The budget is planned once the household has records and income. Tell MyPaisa what comes in and goes out in the
				chat.
			</p>
		</div>
	{:else if month.isError}
		<div class="mp-card cpad" role="alert">
			<h2 class="mp-hl">The budget could not be read</h2>
			<p class="mp-foot mp-ink2 pp">Nothing is lost: the plan is as it was. Try again in a moment.</p>
			<button type="button" class="mp-btn mp-btn-tinted mp-btn-small self-start" onclick={() => month.refetch()}>
				Try again
			</button>
		</div>
	{:else if !data}
		<div class="mp-skel h-96" aria-hidden="true"></div>
		<p class="sr-only" aria-live="polite">Reading the budget…</p>
	{:else}
		<div class="mp-seg bud-seg" role="group" aria-label="Month">
			{#each data.months as m (m.id)}
				<button
					type="button"
					class="mp-seg-i"
					class:on={shown === m.id}
					aria-pressed={shown === m.id}
					onclick={() => (shown = m.id)}
				>
					{m.label}
				</button>
			{/each}
		</div>

		{#if shown !== 'november'}
			<div class="mp-card cpad">
				<h2 class="mp-hl">October is closed</h2>
				<p class="mp-foot mp-ink2 pp">
					October’s closed budget, plan against actual, is not built yet. It arrives with the Budget page in the plan;
					November’s plan is here.
				</p>
			</div>
		{:else}
			<div class="bud-cols">
				<div>
					<section class="mp-hero bud-hero" aria-label="Planned surplus, November">
						<span class="mp-sub mp-hero-2">{data.hero.over}</span>
						<span class="mp-num-hero tnum"><Amount fig={data.hero.fig} /></span>
						<span class="mp-sub mp-hero-2">
							{#each data.hero.note as part, i (i)}{#if part.fig}<Amount fig={part.fig} />{:else}{part.text}{/if}{/each}
						</span>
						<div class="bud-split">
							{#each data.hero.split as s (s.label)}
								<div>
									<span class="mp-foot mp-hero-2">{s.label}</span>
									<span class="mp-t3 tnum"><Amount fig={s.fig} /></span>
								</div>
							{/each}
						</div>
					</section>
					<section class="mp-card cpad bud-card" aria-labelledby="bud-income">
						<div class="bud-hd">
							<h2 class="mp-hl" id="bud-income">{data.income.title}</h2>
							<span class="mp-hl tnum"><Amount fig={data.income.total} /></span>
						</div>
						<div class="lrows">
							{#each data.income.lines as l (l.id)}{@render line(l)}{/each}
						</div>
					</section>
				</div>
				<div>
					<section class="mp-card cpad bud-card" aria-labelledby="bud-plan">
						<div class="bud-hd">
							<h2 class="mp-hl" id="bud-plan">{data.plan.title}</h2>
							<span class="mp-foot mp-ink2">{data.plan.note}</span>
						</div>
						<div class="lrows" aria-live="polite">
							{#each data.plan.added as l (l.id)}{@render line(l)}{/each}
							{#each data.plan.changes as c (c.text)}
								<div class="bud-aud">
									<span>{mask(c.text)}</span>
									{#if c.undo}
										{@const way = c.undo}
										<button
											type="button"
											class="mp-btn mp-btn-plain mp-btn-small"
											aria-label="Undo: {mask(c.text.replace(/^Audit · /, ''))}"
											onclick={() => {
												undo.mutate(way);
											}}
										>
											Undo
										</button>
									{/if}
								</div>
							{/each}
							{#if undo.error}<p class="mp-foot bud-err" role="alert">{undo.error.message}</p>{/if}
							{#each data.plan.lines as l (l.id)}{@render line(l)}{/each}
							{@render line(data.plan.total)}
						</div>
					</section>
				</div>
			</div>
		{/if}
	{/if}
</div>
