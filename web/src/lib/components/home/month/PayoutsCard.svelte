<script lang="ts">
	// What pays out next (MA-481, the pick 1a "Calendar leaves", over MA-477's card): a tear-off leaf for each day money
	// arrives, shared by that day's payouts, the next one larger and in coral. As the month shown passes a day its leaf
	// tears off to a tick and Paid, and its money flies into the total. Bigger money is in bigger type and has more of
	// the strip; a viewer's copy has no shares, so it has one size and no strip. A row pressed opens that payout where it
	// stands, and only that one, its leaf turned over to the days left; a leaf opens its whole day (MA-483, the pick 1a
	// "Turn the leaf over"). When there are more than the listed ones the words say where, and never when: some of those
	// may have paid by this month too. `LeavesShow` holds what is moving with the month and `LeavesOpen` what is open;
	// everything drawn here is what is true at the month shown.
	import '#lib/styles/payout-story.css';
	import { untrack } from 'svelte';
	import { on } from 'svelte/events';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Payout, Payouts } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { isPaid, paidBy, totalAt } from './cards.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import DayLeaf from './DayLeaf.svelte';
	import FlyingCoin from './FlyingCoin.svelte';
	import { LeavesOpen } from './leaves-open.svelte.ts';
	import { LeavesShow } from './leaves-show.svelte.ts';
	import { isSame, openSaid, openedBy, type Opened } from './leaves-story.ts';
	import { ONE_PX, aboutOf, daysOf, isDayPaid, nextSaid, saysOnce, sizesOf, type PayDay } from './leaves.ts';
	import PayoutStory from './PayoutStory.svelte';

	let {
		choice,
		payouts,
		opening = new LeavesOpen()
	}: {
		choice: HomeChoice;
		payouts: Payouts;
		/** What is open; a test gives its own. */
		opening?: LeavesOpen;
	} = $props();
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
			// an open payout closes first: what moves with the month starts from where the rows are then
			opening.drop(now.at);
			show.turn(now);
		});
	});

	const open = $derived(opening.at(at));
	/** What the strip lights up for: what is open today. A month ahead it says what has paid, and a length gives an amount
	 * away, so with amounts hidden nothing does. */
	const lit = $derived(
		new Set(
			open && at === 0 && !privacy.on
				? rows.filter((p) => p.on === open.on && (open.id ?? p.id) === p.id).map((p) => p.id)
				: []
		)
	);
	const opens = (id: string | undefined): string => `${uid}-${id ?? 'day'}`;
	function press(day: PayDay, what: Opened, node: HTMLElement) {
		if (!card) return;
		// a leaf still in the air lands first
		show.rest();
		opening.toggle(card, what, at, node, openSaid(day, what.id, isDayPaid(day, at)));
	}
	function goTo(month: number) {
		if (card) opening.close(card, false);
		choice.pick(month);
	}
	$effect(() => {
		const from = card;
		if (!from) return;
		const off = on(window, 'keydown', (e) => {
			const at = document.activeElement;
			// Escape is this card's when the focus is in it, or nowhere
			if (e.key === 'Escape' && !e.defaultPrevented && (!at || at === document.body || from.contains(at)))
				opening.close(from);
		});
		return () => {
			off();
			opening.stop();
		};
	});
</script>

{#snippet quiet(p: Payout)}
	{@const about = aboutOf(p)}
	<span class="hm-s">
		{about}{about && p.whose ? ' · ' : ''}{#if p.whose}<span class="hm-by">{p.whose}</span>{/if}
	</span>
{/snippet}

{#snippet story(day: PayDay, id: string | undefined)}
	{@const what = { on: day.on, id }}
	{@const leaving = isSame(opening.leaving, what)}
	{#if leaving || isSame(open, what)}
		{@const to = day.atMonth === undefined || day.atMonth === at ? undefined : day.atMonth}
		<PayoutStory
			id={opens(id)}
			{day}
			only={id}
			together={payouts.together?.find((t) => t.on === day.on)}
			paid={isDayPaid(day, at)}
			month={to === undefined ? undefined : choice.page.months[to]?.label}
			onMonth={() => {
				if (to !== undefined) goTo(to);
			}}
			leavingAt={leaving ? opening.leaving?.top : undefined}
		/>
	{/if}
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
				<i style:--part={(sizes.get(p.id)?.part ?? 0) * 1000}>
					<u class:in={isPaid(p, at) || lit.has(p.id)} class:hm-lit={lit.has(p.id)}></u>
				</i>
			{/each}
		</div>
	{/if}
	<ul class="hm-days">
		{#each days as day (day.on)}
			{@const paid = isDayPaid(day, at)}
			{@const next = day === nextDay}
			{@const many = day.rows.length > 1}
			{@const once = saysOnce(day)}
			{@const whole = openedBy(day)}
			{@const here = open?.on === day.on}
			<li
				class="hm-day"
				class:hm-many={many}
				class:hm-next={next}
				class:hm-paid={paid}
				class:hm-opened={here}
				class:hm-turned={here && !paid}
			>
				<DayLeaf
					{day}
					{show}
					{paid}
					{next}
					by={choice.month.label}
					open={isSame(open, whole)}
					story={opens(whole.id)}
					turned={!paid && (here || opening.leaving?.on === day.on)}
					onpress={(leaf: HTMLElement) => {
						press(day, whole, leaf);
					}}
				/>
				<div class="hm-body" class:hm-cell={many}>
					{#each day.rows as p (p.id)}
						{@const size = sizes?.get(p.id)}
						{@const counting = show.gets?.[rows.indexOf(p)]}
						{@const what = { on: day.on, id: p.id }}
						{@const picked = isSame(open, what)}
						<div class="hm-cell" class:hm-picked={picked} data-testid={TestIDs.homePayout}>
							<button
								type="button"
								class="hm-row"
								class:hm-small={size?.small}
								title={p.name}
								aria-expanded={picked}
								aria-controls={picked ? opens(p.id) : undefined}
								onclick={(e) => {
									press(day, what, e.currentTarget);
								}}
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
							</button>
							{@render story(day, p.id)}
						</div>
					{/each}
					{#if many}
						<div class="hm-same">
							{#if once}{@render quiet(day.rows[0])}{:else}<span></span>{/if}
							<span class="hm-wait" data-room={day.wait}>{paid ? 'paid' : day.wait}</span>
						</div>
						{@render story(day, undefined)}
					{/if}
				</div>
			</li>
		{/each}
	</ul>
	{#each show.coins as coin (coin.payout.id)}
		<FlyingCoin {coin} px={sizes?.get(coin.payout.id)?.px ?? ONE_PX} {show} />
	{/each}
	<p class="sr-only" role="status">{opening.said}</p>
</section>
