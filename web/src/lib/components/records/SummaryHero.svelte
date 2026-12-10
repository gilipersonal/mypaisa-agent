<script lang="ts">
	// The navy total beside the list (MA-217, MA-214; boards Assets and Debts, 1a): what we own or owe in the view, or
	// what the filters match, its three parts, and on Debts the line of how it runs off. Its total is the page's headline:
	// it counts up once as the page reveals, and a refetch that moves it puts the coral wash on it (MA-390 1c).
	import { untrack } from 'svelte';
	import { countUp } from '#lib/components/home/count.ts';
	import { moved } from '#lib/components/loading/moved.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { Decimal } from '#lib/formatting/money.ts';
	import type { RunoffChart, SummaryHero } from '#lib/wealth/records.ts';
	import LineChart from './LineChart.svelte';
	import Money from './Money.svelte';
	import Words from './Words.svelte';

	let { hero, chart }: { hero: SummaryHero; chart?: RunoffChart | undefined } = $props();

	const privacy = usePrivacy();
	let counting = $state<Decimal | undefined>();
	const total = $derived(counting === undefined ? hero.total : { ...hero.total, amount: counting });
	$effect(() =>
		untrack(() =>
			countUp(
				hero.total.amount,
				(figure) => {
					counting = figure;
				},
				privacy.on
			)
		)
	);
</script>

<section class="mp-hero hero" aria-label={hero.over}>
	<div class="ctl">
		<span class="mp-over mp-hero-2">{hero.over}</span>
		{#if hero.aside}<span class="mp-foot mp-hero-2">{hero.aside}</span>{/if}
	</div>
	{#if hero.under}<span class="mp-foot mp-hero-2 -mt-2">{hero.under}</span>{/if}
	<div class="bigr">
		<span class="mp-num-hero nowrap" aria-hidden={counting !== undefined && !privacy.on} use:moved={hero.total.amount}>
			<Money fig={total} />
		</span>
		{#if hero.alt}<span class="mp-hl mp-hero-2 nowrap"><Money fig={hero.alt} /></span>{/if}
	</div>
	<p class="mp-foot mp-hero-2 pp"><Words text={hero.line} /></p>
	<div class="hsp">
		{#each hero.parts as p (p.id)}
			<div>
				<span class="mp-foot mp-hero-2">{p.label}</span>
				<span class="mp-hl nowrap">
					{#if p.fig}<Money fig={p.fig} />{:else}{p.text}{/if}
				</span>
				<span class="mp-cap mp-hero-2">{p.note}</span>
			</div>
		{/each}
	</div>
	{#if chart}<div class="mt-2"><LineChart {chart} onHero /></div>{/if}
</section>
