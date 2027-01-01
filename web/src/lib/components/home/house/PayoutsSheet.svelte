<script lang="ts">
	// Every payout, the soonest first, in the sheet over the page (MA-504, h1): the next few are the page's own, each opening
	// where it stands to what was put in and earned (MA-483), and the rest are read from Assets when the sheet opens, under
	// their years. Over them are the three sums and what each is made of.
	import '#lib/styles/payout-story.css';
	import { createQuery } from '@tanstack/svelte-query';
	import { resolve } from '$app/paths';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { assetsQuery } from '#lib/api/queries.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import Lit from '#lib/components/records/change/Lit.svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import Pic from '#lib/pictures/Pic.svelte';
	import { countryFor } from '#lib/pictures/tone.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { NO_FILTERS } from '#lib/wealth/records.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import { daysOf, isDayPaid } from '../month/leaves.ts';
	import PayoutStory from '../month/PayoutStory.svelte';
	import { yearsOf } from './house.ts';

	let { choice, close }: { choice: HomeChoice; close: () => void } = $props();
	const uid = $props.id();
	const source = useWealth();
	const header = useHeaderChoice();
	const assets = createQuery(() => assetsQuery(source, header.view, header.currency, NO_FILTERS));

	const page = $derived(choice.page);
	const ORDER = ['ready', 'to_come', 'maturity'] as const;
	const stats = $derived(ORDER.flatMap((id) => page.total.stats.filter((s) => s.id === id)));
	const days = $derived(daysOf(page.payouts?.items ?? []));
	const mine = $derived(new Set(page.payouts?.items.map((p) => p.id)));
	const maturing = $derived(assets.data?.summary.maturing);
	const years = $derived(yearsOf(maturing?.rows ?? [], mine));
	let opened = $state<string | undefined>();
</script>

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
{#each days as day (day.on)}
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
					what={p.what ?? 'fixed_deposit'}
					size={34}
					look={{ id: p.id, country: countryFor(p.where), form: p.form }}
					tone="c5"
					night={false}
				/>
			</span>
			<span class="isl-nm">{p.place}</span>
			<span class="isl-am"><Amount fig={p.gets} /></span>
			<span class="isl-no">{[p.day, p.term, p.note, p.whose].filter(Boolean).join(' · ')}</span>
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
{/each}
{#each years as [year, rows] (year)}
	<h3 class="hh-year">{year}</h3>
	{#each rows as row (row.id)}
		{@const fig = row.sub ?? row.fig}
		<a class="isl-row" href={resolve('/assets/[id]', { id: row.id })} data-testid={TestIDs.homeRecord}>
			<span class="isl-nm">{row.title}</span>
			<span class="isl-am">
				{#if fig}<Amount {fig} />{:else}{row.text ?? ''}{/if}
			</span>
			<span class="isl-no">{row.note}</span>
			<span class="isl-al">
				{#if row.subText}{row.subText}{:else if row.sub && row.fig}<Amount fig={row.fig} />{/if}
			</span>
		</a>
	{/each}
{/each}
{#if maturing}
	<p class="hh-small">{maturing.foot}</p>
{:else if assets.isError}
	<p class="hh-small" role="alert">
		The rest could not be read. <button type="button" class="isl-link" onclick={() => void assets.refetch()}>
			Try again
		</button>
	</p>
{:else if page.payouts?.more}
	<p class="hh-small" role="status">Reading the other {page.payouts.more}…</p>
{/if}
