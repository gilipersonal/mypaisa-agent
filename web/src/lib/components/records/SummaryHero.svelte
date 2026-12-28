<script lang="ts">
	// The navy total beside the list (MA-217, MA-214; boards Assets and Debts, 1a): what we own or owe in the view, or
	// what the filters match, its three parts, and on Debts the line of how it runs off. Its total is the page's headline:
	// it counts up once as the page reveals, and a refetch that moves it puts the coral wash on it (MA-390 1c).
	// MA-491 (2a): on Assets each of its three figures carries the drawings of the words it is the sum of, and a press on
	// it keeps the list to them. MA-492 (3a): beside the total, what the records that say what went in rose or fell by.
	import CountUp from '#lib/components/loading/CountUp.svelte';
	import { moved } from '#lib/components/loading/moved.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Change } from '#lib/wealth/change.ts';
	import type { RunoffChart, Stat, SummaryHero } from '#lib/wealth/records.ts';
	import Lit from './change/Lit.svelte';
	import LineChart from './LineChart.svelte';
	import Money from './Money.svelte';
	import { partOf, totalOf, wordsOf, type Choice } from './tags/keep.ts';
	import { moveTags, settles } from './tags/move.ts';
	import TagArt from './tags/TagArt.svelte';
	import { tagsIfAny } from './tags/view.svelte.ts';
	import Words from './Words.svelte';

	let { hero, chart, change }: { hero: SummaryHero; chart?: RunoffChart | undefined; change?: Change | undefined } =
		$props();

	const view = tagsIfAny();
	/** What a figure is the sum of, when there are records behind it to show. */
	const sumOf = (p: Stat): Choice | undefined => {
		const sum = totalOf(p);
		return view && sum && view.count(sum) > 0 ? sum : undefined;
	};
</script>

{#snippet figure(p: Stat)}
	<span class="mp-foot mp-hero-2">{p.label}</span>
	<span class="mp-hl nowrap">
		{#if p.fig}<Money fig={p.fig} />{:else}{p.text}{/if}
	</span>
	<span class="mp-cap mp-hero-2">{p.note}</span>
{/snippet}

<section class="mp-hero hero" aria-label={hero.over}>
	<div class="ctl">
		<span class="mp-over mp-hero-2">{hero.over}</span>
		{#if hero.aside}<span class="mp-foot mp-hero-2">{hero.aside}</span>{/if}
	</div>
	{#if hero.under}<span class="mp-foot mp-hero-2 -mt-2">{hero.under}</span>{/if}
	<div class="bigr">
		<span class="mp-num-hero nowrap" use:moved={hero.total.amount}>
			<CountUp fig={hero.total}><Money fig={hero.total} /></CountUp>
		</span>
		{#if change}<Lit {change} />{/if}
		{#if hero.alt}<span class="mp-hl mp-hero-2 nowrap"><Money fig={hero.alt} /></span>{/if}
	</div>
	<p class="mp-foot mp-hero-2 pp"><Words text={hero.line} /></p>
	<div class="hsp">
		{#each hero.parts as p (p.id)}
			{@const sum = sumOf(p)}
			<div>
				{#if view && sum}
					{@const chosen = view.chosen}
					<button
						type="button"
						class="lt-sum"
						class:holds={chosen !== undefined && chosen !== sum && partOf(chosen) === sum}
						aria-pressed={chosen === sum}
						data-testid={TestIDs.tagFilter}
						{@attach settles(120)}
						onclick={(e) => {
							moveTags(e.currentTarget, { step: 90, hard: true });
							view.pick(sum, 'card');
						}}
					>
						<span class="lt-art">
							{#each wordsOf(sum) as id (id)}<TagArt {id} />{/each}
						</span>
						{@render figure(p)}
						<span class="sr-only">. Show only these</span>
					</button>
				{:else}{@render figure(p)}{/if}
			</div>
		{/each}
	</div>
	{#if chart}<div class="mt-2"><LineChart {chart} onHero /></div>{/if}
</section>
