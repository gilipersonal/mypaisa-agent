<script lang="ts">
	// Every loan, in the sheet over the page (MA-497, 3a): what is left of each at the month shown, its payment and its end,
	// which is a way to that month. The rows are those of today's card (MA-477), and what is owed still stands over them in
	// one bar, whose pieces go down to the loans' own bars at a press and come home at another (MA-484).
	import '#lib/styles/home-pieces.css';
	import '#lib/styles/home-house.css';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import { LoansTrip, outOf } from '../month/cards-out.svelte.ts';
	import { leftAt, piecesOf, slid } from '../month/cards.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import MonthPill from '../month/MonthPill.svelte';
	import { bySoonest } from './sky.ts';

	let { choice }: { choice: HomeChoice } = $props();
	const privacy = usePrivacy();
	const out = $derived(outOf(choice));
	const hidden = $derived(privacy.on || choice.page.house?.even === true);
	const loans = $derived(hidden ? bySoonest(choice.page.loans) : choice.page.loans);
	const pieces = $derived(piecesOf(loans, choice.at, privacy.on));
	const lit = $derived(loans.some((l) => l.cleared !== undefined || l.left.some((x) => x.change !== undefined)));

	const trip = new LoansTrip();
	let list: HTMLElement | undefined = $state();
	let bar: HTMLElement | undefined = $state();
	const to = $derived(pieces && out.what === 'loans' ? out.what : undefined);
	$effect(() => {
		const [now, at, hidden] = [out, choice.at, privacy.on];
		untrack(() => {
			now.moved(at, hidden);
		});
	});
	$effect(() => {
		const [now, there, at] = [out, to, choice.at];
		untrack(() => {
			trip.turn(now, there, {
				bar,
				nodes: [...(list?.querySelectorAll<HTMLElement>('.hm-go') ?? [])],
				pieces: pieces ?? [],
				at,
				owedShare: choice.month.owedShare ?? 0
			});
		});
	});
	$effect(() => {
		const now = out;
		return () => {
			// the sheet has gone: every piece is home for the next time
			trip.stop(now);
			now.back();
		};
	});
</script>

<div class="hm-cards">
	<div class="hm-loans" class:lit-on={lit}>
		<p class="hh-big"><Amount fig={choice.month.owed} /></p>
		<p class="hh-sub">
			{choice.ahead ? `left in ${choice.month.label}, if every payment is made` : 'left to pay today'}
		</p>
		{#if pieces}
			<button
				type="button"
				class="hm-owe"
				aria-label="What is owed in one bar: send each piece to its loan"
				aria-pressed={out.what === 'loans'}
				data-testid={TestIDs.homeOwe}
				onclick={() => {
					out.press('loans');
				}}
			>
				<span bind:this={bar}>
					{#each pieces as p (p.id)}
						<i style:--part={p.part * 1000} class:hm-hollow={out.away === 'loans'}>
							<u style:transform={slid(p.left)}></u>
						</i>
					{/each}
				</span>
			</button>
		{/if}
		<ul class="hm-rows" class:hm-away={pieces && out.away} bind:this={list}>
			{#each loans as loan (loan.id)}
				{@const left = leftAt(loan, choice.at)}
				{@const change = left ? left.change : loan.cleared}
				<li class="hm-loan" class:done={!left} data-testid={TestIDs.homeLoan}>
					<a class="hm-n hm-open" href={resolve(loan.href)} title={loan.name} data-testid={TestIDs.homeRecord}>
						<span>{loan.name}</span>
					</a>
					<span class="hm-v">
						{#if left}<Amount fig={left.fig} />{:else}<Check class="lc" aria-hidden="true" />Paid off{/if}
					</span>
					<span class="hm-bar" class:thin={!choice.ahead} class:stays={loan.atMonth === undefined} aria-hidden="true">
						<i style:transform={slid(left?.share ?? 0)}></i>
					</span>
					{#if pieces}
						<span
							class="hm-go"
							class:thin={!choice.ahead}
							class:stays={loan.atMonth === undefined}
							style:width="{(left?.share ?? 0) * 100}%"
							aria-hidden="true"
						></span>
					{/if}
					<span class="hm-s">
						<span>
							{#if loan.payment}<Amount fig={loan.payment} />{:else}{loan.stays ?? ''}{/if}
						</span>
						{#if change}<Lit {change} lead="pct" />{/if}
					</span>
					<span class="hm-e"><MonthPill {choice} words={loan.ends} month={loan.atMonth} /></span>
				</li>
			{/each}
		</ul>
	</div>
	<div class="hh-goes">
		<a class="isl-more" href={resolve('/debts')}>Open Debts<ChevronRight class="lc" aria-hidden="true" /></a>
	</div>
</div>
