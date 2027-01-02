<script lang="ts">
	// What is ready to spend, and what pays in next (MA-504, h1): three leaves of a calendar. Turned over, a leaf's money
	// goes up to the figure, which the api has worked out for that day, and a month ahead turns the leaves of the days
	// before it. A leaf names its year when that is another one, and says when its day has gone by or its sum is not the
	// plain one of a deposit. Under them are what is still to come, lit for the total will rise by it (MA-492), and what it all comes to
	// at maturity. The ready sum is the household's whoever's part is picked, and the card says so.
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { daysOf, isDayPaid, type PayDay } from '../month/leaves.ts';
	import { rolled } from '../month/rolled.svelte.ts';
	import { flyTo } from './fly.ts';
	import { dayName, guessedIn, payoutsIn, paysOn, readyAfter, saysOf, whoseOn } from './house.ts';
	import Short from './Short.svelte';

	let {
		choice,
		part,
		onall
	}: {
		choice: HomeChoice;
		/** Someone's part is picked, and this is still the household's. */
		part: boolean;
		onall: () => void;
	} = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const LEAVES = 3;

	const page = $derived(choice.page);
	const stat = (id: string) => page.total.stats.find((s) => s.id === id);
	const ready = $derived(stat('ready'));
	const rest = $derived([stat('to_come'), stat('maturity')].flatMap((s) => s ?? []));
	const days = $derived(daysOf(page.payouts?.items ?? []).slice(0, LEAVES));
	const count = $derived(payoutsIn(page));
	const dated = $derived(days.some((day) => day.leaf.year !== undefined));

	/** How many leaves are turned, from the first. */
	let turned = $derived(choice.ahead ? days.filter((day) => isDayPaid(day, choice.at)).length : 0);
	const day = $derived(turned > 0 ? days[turned - 1] : undefined);
	const guessed = $derived(guessedIn(days.slice(0, turned)));
	const sum = $derived(readyAfter(day) ?? ready?.fig);
	const figure = rolled(
		() => ({ currency: sum?.currency ?? 'GBP', figures: [sum?.amount ?? '0'] }),
		() => privacy.on
	);
	const shown = $derived(sum && { ...sum, amount: figure.figures[0] ?? sum.amount });

	let lead: HTMLElement | undefined = $state();
	function turn(i: number, from: HTMLElement) {
		const on = turned > i;
		turned = on ? i : i + 1;
		if (!on) flyTo(from.querySelector('.hh-leaf') ?? from, lead);
	}
	const gets = (of: PayDay): Fig | undefined => paysOn(page, of);
</script>

{#if ready && shown}
	<section class="hh-card hh-ready" aria-labelledby="{uid}-t">
		<div class="hh-h">
			<h3 id="{uid}-t">{ready.label}</h3>
			{#if days.length > 0}
				<button
					type="button"
					class="isl-link"
					aria-label="Every payout"
					aria-haspopup="dialog"
					data-testid={TestIDs.homeShowAll}
					onclick={onall}
				>
					{privacy.on ? 'All' : `All ${String(count)}`}<ChevronRight class="lc" aria-hidden="true" />
				</button>
			{/if}
		</div>
		<p class="hh-lead" data-testid={TestIDs.homeStat} data-stat="ready" aria-live="polite">
			<!-- the digits roll on their way; a screen reader is told the one they come to -->
			<b aria-hidden="true" bind:this={lead}><Amount fig={shown} /></b>
			<span class="sr-only"><Amount fig={sum ?? shown} /></span>
			<span>
				{#if day && !readyAfter(day)}and <Amount fig={day.rows[day.rows.length - 1]?.soFar ?? ready.fig} /> more by
					{dayName(day)}{:else if day}after {dayName(day)}{:else if part}the whole household{:else}{ready.note}{/if}{#if guessed},
					with {guessed} at today’s value{/if}
			</span>
		</p>
		{#if days.length > 0}
			<div class="hh-leaves" class:dated>
				{#each days as of, i (of.on)}
					{@const fig = gets(of)}
					<button
						type="button"
						class="hh-pay"
						class:in={turned > i}
						aria-pressed={turned > i}
						data-testid={TestIDs.homePayout}
						onclick={(e) => {
							turn(i, e.currentTarget);
						}}
					>
						<span class="hh-leaf" aria-hidden="true">
							<span class="hh-front">
								<i>{of.leaf.month}</i><b>{of.leaf.day}</b>{#if of.leaf.year}<small>{of.leaf.year}</small>{/if}
							</span>
							<span class="hh-back-of"><Check class="lc" /></span>
						</span>
						<span class="sr-only">{of.words},</span>
						<b>
							{#if fig}<Short {fig} most={8} />{:else}{of.rows.length} payouts{/if}
						</b>
						<span class="hh-by">
							<span class="hh-who">{whoseOn(of)}</span>
							{#each saysOf(of) as says (says)}
								<!-- the day's own words have said that it was due -->
								<span aria-hidden={says === 'was due' || undefined}>{says}</span>
							{/each}
						</span>
					</button>
				{/each}
			</div>
		{/if}
		{#if rest.length > 0}
			<dl class="hh-two">
				{#each rest as s (s.id)}
					<div data-testid={TestIDs.homeStat} data-stat={s.id}>
						<dt>{s.label}</dt>
						<dd>
							{#if s.change}{@const { words: _words, ...change } = s.change}<Lit {change} />{:else}<Amount
									fig={s.fig}
								/>{/if}
						</dd>
					</div>
				{/each}
			</dl>
		{/if}
	</section>
{/if}
