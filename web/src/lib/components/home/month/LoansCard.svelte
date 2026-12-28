<script lang="ts">
	// What is left on each loan at the month shown (MA-477, the pick 1a): its bar against what is owed on it today, "Paid
	// off" from the month it ends, and its end as a way to that month. At a month ahead how much of it is gone is lit
	// beside its payment (MA-492). At today every bar is full, so it is a thin line; a loan that never clears is striped,
	// so it is not read by colour alone. Past five loans the first three stay and the rest open over the page (MA-465).
	// Over them what is owed stands in one bar, a piece for each loan: a press sends the pieces down to the loans' own
	// bars, and another brings them home (MA-484). At a month ahead each piece has emptied as its loan's bar has, so it is
	// as true there as today.
	import '#lib/styles/home-pieces.css';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import { keptCount } from '#lib/components/lists/paging.ts';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeLoan } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { LoansTrip, outOf } from './cards-out.svelte.ts';
	import { leftAt, piecesOf, slid } from './cards.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import MonthPill from './MonthPill.svelte';

	let { choice }: { choice: HomeChoice } = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const out = $derived(outOf(choice));
	const loans = $derived(choice.page.loans);
	const first = $derived(loans.slice(0, keptCount(loans.length)));
	const pieces = $derived(piecesOf(loans, choice.at, privacy.on));
	/** Whether any month says how much of a loan is gone (MA-492): its place is then kept at every month. */
	const lit = $derived(loans.some((l) => l.cleared !== undefined || l.left.some((x) => x.change !== undefined)));

	const trip = new LoansTrip();
	let card: HTMLElement | undefined = $state();
	let bar: HTMLElement | undefined = $state();
	const to = $derived(pieces && out.what !== 'ours' ? out.what : undefined);
	$effect(() => {
		const [now, there, at] = [out, to, choice.at];
		untrack(() => {
			trip.turn(now, there, {
				bar,
				nodes: [...(card?.querySelectorAll<HTMLElement>(':scope > .hm-rows .hm-go') ?? [])],
				pieces: pieces ?? [],
				at,
				owedShare: choice.month.owedShare ?? 0
			});
		});
	});
	$effect(() => {
		const now = out;
		return () => {
			trip.stop(now);
		};
	});
</script>

{#snippet rows(some: readonly HomeLoan[])}
	<ul
		class="hm-rows"
		class:hm-direct={choice.reading !== undefined}
		class:hm-away={pieces && out.away}
		class:hm-owing={out.away === 'owed'}
	>
		{#each some as loan (loan.id)}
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
					{#if change}<Lit {change} lead="pct" still={choice.reading !== undefined} />{/if}
				</span>
				<span class="hm-e"><MonthPill {choice} words={loan.ends} month={loan.atMonth} /></span>
			</li>
		{/each}
	</ul>
{/snippet}

<section class="mp-card hm-c hm-loans" class:lit-on={lit} aria-labelledby="{uid}-t" bind:this={card}>
	<CardHead id="{uid}-t" title="What is left on each loan" href="/debts" link="Debts">
		{#snippet sub()}
			{#if choice.ahead}
				<Amount fig={choice.month.owed} /> left in {choice.month.label}, if every payment is made
			{:else}
				<Amount fig={choice.month.owed} />
				{choice.page.debt === 'falls' ? 'today. A bar empties as its loan is paid.' : 'owed today'}
			{/if}
		{/snippet}
	</CardHead>
	{#if pieces}
		<button
			type="button"
			class="hm-owe"
			class:hm-direct={choice.reading !== undefined}
			aria-label="What is owed in one bar: send each piece to its loan"
			aria-pressed={out.what === 'loans'}
			data-testid={TestIDs.homeOwe}
			onclick={() => {
				out.press('loans');
			}}
		>
			<span bind:this={bar}>
				{#each pieces as p, i (p.id)}
					<i style:--part={p.part * 1000} class:hm-hollow={out.away === 'loans' && i < first.length}>
						<u style:transform={slid(p.left)}></u>
					</i>
				{/each}
			</span>
		</button>
	{/if}
	{@render rows(first)}
	{#if first.length < loans.length}
		<ShowAll title="What is left on each loan" noun="loans" groups={[{ id: 'all', rows: loans }]} {rows}>
			{#snippet total()}
				{#if choice.ahead}<Amount fig={choice.month.owed} /> left in {choice.month.label}{:else}<Amount
						fig={choice.month.owed}
					/>{/if}
			{/snippet}
		</ShowAll>
	{/if}
</section>
