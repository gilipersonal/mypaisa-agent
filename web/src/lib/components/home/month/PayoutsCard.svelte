<script lang="ts">
	// What pays out next (MA-481, the pick 1a "Calendar leaves", over MA-477's card): a tear-off leaf for each day money
	// arrives, shared by that day's payouts, the next one larger and in coral. As the month shown passes a day its leaf
	// tears off to a tick and Paid, and its money flies into the total. Bigger money is in bigger type and has more of
	// the strip; a viewer's copy has no shares, so it has one size and no strip. A leaf takes the page to its month, and
	// the rest of a row opens the payout's record. When there are more than the listed ones the words say where, and
	// never when: some of those may have paid by this month too. `LeavesShow` holds what is moving; everything drawn here
	// is what is true at the month shown.
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Payout, Payouts } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { isPaid, paidBy, totalAt } from './cards.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import DayLeaf from './DayLeaf.svelte';
	import FlyingCoin from './FlyingCoin.svelte';
	import { LeavesShow } from './leaves-show.svelte.ts';
	import { ONE_PX, aboutOf, daysOf, isDayPaid, nextSaid, saysOnce, sizesOf } from './leaves.ts';

	let { choice, payouts }: { choice: HomeChoice; payouts: Payouts } = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const n = $derived(payouts.items.length);
	const at = $derived(choice.at);
	const by = $derived(paidBy(payouts, at));
	const total = $derived(totalAt(payouts, at));
	const days = $derived(daysOf(payouts.items));
	const nextDay = $derived(days.find((d) => !isDayPaid(d, at)));
	/** The payouts in the order they are drawn, each with its place among them. */
	const rows = $derived(days.flatMap((d) => d.rows));
	const sizes = $derived(sizesOf(payouts.items));
	/** A policy's sum assured is no deposit. */
	const noun = $derived(payouts.items.some((p) => p.note !== undefined) ? 'payout' : 'deposit');

	const show = new LeavesShow();
	let card: HTMLElement | undefined = $state();
	$effect(() => {
		const on = card;
		if (on) return untrack(() => show.open(on, { payouts, days, at, hidden: privacy.on }));
	});
	$effect(() => {
		const now = { payouts, days, at, hidden: privacy.on };
		untrack(() => {
			show.turn(now);
		});
	});
</script>

{#snippet quiet(p: Payout)}
	{@const about = aboutOf(p)}
	<span class="hm-s">
		{about}{about && p.whose ? ' · ' : ''}{#if p.whose}<span class="hm-by">{p.whose}</span>{/if}
	</span>
{/snippet}

<section class="mp-card hm-c hm-pay" class:hm-hold={show.held} aria-labelledby="{uid}-t" bind:this={card}>
	<CardHead
		id="{uid}-t"
		title={choice.ahead ? `Paying out by ${choice.month.label}` : 'Paying out next'}
		href="/assets/kind/deposits"
		link="Deposits"
	/>
	<div class="hm-sum">
		<span class="hm-fig" aria-hidden={show.total !== undefined && !privacy.on}>
			<Amount fig={{ ...total, amount: show.total ?? total.amount }} />
		</span>
		<p class="hm-say" class:one={!choice.ahead}>
			{#if !choice.ahead}
				from the next {n === 1 ? noun : `${String(n)} ${noun}s`}
			{:else if !by.last}
				<b>paid so far</b> {by.next ? `The first ${nextSaid(by.next)}` : ''}
			{:else if by.next}
				<b>{by.count} paid</b> Next {nextSaid(by.next)}
			{:else}
				<b>{n === 1 ? 'Paid' : `${payouts.more > 0 ? 'These' : 'All'} ${String(n)} paid`}</b>
				{payouts.more > 0 ? `${String(payouts.more)} more in Assets` : 'No others listed yet'}
			{/if}
		</p>
	</div>
	{#if sizes}
		<div class="hm-strip" aria-hidden="true">
			{#each rows as p (p.id)}
				<i style:--part={(sizes.get(p.id)?.part ?? 0) * 1000}><u class:in={isPaid(p, at)}></u></i>
			{/each}
		</div>
	{/if}
	<ul class="hm-days">
		{#each days as day (day.on)}
			{@const paid = isDayPaid(day, at)}
			{@const next = day === nextDay}
			{@const many = day.rows.length > 1}
			{@const once = saysOnce(day)}
			<li class="hm-day" class:hm-many={many} class:hm-next={next} class:hm-paid={paid}>
				<DayLeaf {choice} {day} {show} {paid} {next} />
				<div class="hm-body">
					{#each day.rows as p (p.id)}
						{@const size = sizes?.get(p.id)}
						{@const counting = show.gets?.[rows.indexOf(p)]}
						<div data-testid={TestIDs.homePayout}>
							<a
								class="hm-row"
								class:hm-small={size?.small}
								href={resolve(p.href)}
								title={p.name}
								data-testid={TestIDs.homeRecord}
							>
								<span class="hm-place">
									{p.place}{p.digits ? ' ' : ''}{#if p.digits}<small>{p.digits}</small>{/if}
								</span>
								<span
									class="hm-gets"
									style:--fs="{size?.px ?? ONE_PX}px"
									aria-hidden={counting !== undefined && !privacy.on}
								>
									<Amount fig={{ ...p.gets, amount: counting ?? p.gets.amount }} />
								</span>
								{#if !once}{@render quiet(p)}{/if}
								{#if !many}
									<span class="hm-wait" data-room={day.wait}>
										{paid ? 'paid ' : day.wait}{#if paid}<span class="sr-only">out</span>{/if}
									</span>
								{:else if paid}<span class="sr-only">, paid out</span>{/if}
							</a>
						</div>
					{/each}
					{#if many}
						<div class="hm-same">
							{#if once}{@render quiet(day.rows[0])}{:else}<span></span>{/if}
							<span class="hm-wait" data-room={day.wait}>{paid ? 'paid' : day.wait}</span>
						</div>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
	{#each show.coins as coin (coin.payout.id)}
		<FlyingCoin {coin} px={sizes?.get(coin.payout.id)?.px ?? ONE_PX} {show} />
	{/each}
</section>
