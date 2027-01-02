<script lang="ts">
	// Every payout, the soonest first, in the sheet over the page (MA-504, h1): the next ones and, under their years, all the
	// later ones, each the page's own, at the view's share and in its currency. One opens where it stands to what was put in
	// and earned (MA-483). Over them are the three sums and what each is made of.
	import '#lib/styles/payout-story.css';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import Pic from '#lib/pictures/Pic.svelte';
	import { countryFor, whatOf } from '#lib/pictures/tone.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Payout } from '#lib/wealth/home.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { daysOf, isDayPaid, type PayDay } from '../month/leaves.ts';
	import PayoutStory from '../month/PayoutStory.svelte';
	import { yearsOf } from './house.ts';

	let { choice, close }: { choice: HomeChoice; close: () => void } = $props();
	const uid = $props.id();

	const page = $derived(choice.page);
	const ORDER = ['ready', 'to_come', 'maturity'] as const;
	const stats = $derived(ORDER.flatMap((id) => page.total.stats.filter((s) => s.id === id)));
	const days = $derived(daysOf(page.payouts?.items ?? []));
	const years = $derived(yearsOf(page.payouts?.rest ?? []));
	/** The api has counted them and has not sent them: an older one sends none, and a viewer's copy leaves out those of a
	 * member who does not share their detail. */
	const unlisted = $derived((page.payouts?.more ?? 0) - (page.payouts?.rest?.length ?? 0));
	let opened = $state<string | undefined>();

	/** "Was due 12 Dec 2026" has said how soon it is. */
	const about = (p: Payout): string =>
		[p.day, p.days < 0 ? undefined : p.wait, p.term, p.note, p.whose].filter(Boolean).join(' · ');
</script>

{#snippet rows(day: PayDay)}
	{#each day.rows as p (p.id)}
		{@const on = opened === p.id}
		<button
			type="button"
			class="isl-row pic"
			aria-expanded={on}
			aria-controls="{uid}-{p.id}"
			data-testid={TestIDs.homePayout}
			onclick={() => {
				opened = on ? undefined : p.id;
			}}
		>
			<span class="isl-mk hh-tile isl-c5" aria-hidden="true">
				<Pic
					what={whatOf('deposits', p)}
					size={34}
					look={{ id: p.id, country: countryFor(p.where), form: p.form }}
					tone="c5"
					night={false}
				/>
			</span>
			<span class="isl-nm">
				{p.place}{p.digits ? ' ' : ''}{#if p.digits}<small class="hh-digits">{p.digits}</small>{/if}
			</span>
			<span class="isl-am"><Amount fig={p.gets} /></span>
			<span class="isl-no">{about(p)}</span>
			<span class="isl-al hh-fold" class:on><ChevronDown class="lc" aria-hidden="true" /></span>
		</button>
		{#if on}
			<div class="hh-more">
				<PayoutStory
					id="{uid}-{p.id}"
					{day}
					only={p.id}
					together={undefined}
					paid={isDayPaid(day, choice.at)}
					month={p.atMonth === undefined || choice.at === p.atMonth ? undefined : page.months[p.atMonth]?.label}
					onMonth={() => {
						if (p.atMonth !== undefined) choice.pick(p.atMonth);
						close();
					}}
					leavingAt={undefined}
				/>
			</div>
		{/if}
	{/each}
{/snippet}

<dl class="hh-sums">
	{#each stats as s (s.id)}
		<div>
			<dt>{s.label}<small>{s.note}{s.change?.words ? `, ${s.change.words}` : ''}</small></dt>
			<dd>
				{#if s.change}{@const { words: _words, ...change } = s.change}<Lit {change} />{:else}<Amount fig={s.fig} />{/if}
			</dd>
		</div>
	{/each}
</dl>

<h3 class="hh-year">Next</h3>
{#each days as day (day.on)}{@render rows(day)}{/each}
{#each years as [year, later] (year)}
	<h3 class="hh-year">{year}</h3>
	{#each later as day (day.on)}{@render rows(day)}{/each}
{/each}
{#if unlisted > 0}
	<p class="hh-small">
		{#if !page.payouts?.rest}
			{unlisted === 1 ? '1 later payout is' : `${String(unlisted)} later payouts are`} not listed here.
		{:else if unlisted === 1}
			There is 1 more. It belongs to a member who does not share their detail.
		{:else}
			There are {unlisted} more. They belong to members who do not share their detail.
		{/if}
	</p>
{/if}
