<script lang="ts">
	// What is owed, over the sky (MA-496, 1d): today's with its three facts, or what is left at the month walked to, how much
	// less that is than today, how many have ended by then and which ends next. Every figure is the api's.
	import CountUp from '#lib/components/loading/CountUp.svelte';
	import { moved } from '#lib/components/loading/moved.ts';
	import Money from '#lib/components/records/Money.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { goneBy, sumAt } from '../facts.ts';
	import { namesFirst, sayMonth } from './months.ts';
	import type { Walk } from './walk.svelte.ts';

	let { walk, id }: { walk: Walk; id: string } = $props();
	const privacy = usePrivacy();
	const hero = $derived(walk.page.summary.hero);
	const now = $derived(sumAt(walk.page, walk.n));
	const less = $derived(walk.n > 0 ? walk.page.drawn.months?.[walk.n - 1]?.less : undefined);
	const free = $derived(hero.parts.find((p) => p.id === 'free'));
	const next = $derived(walk.next);

	/** It is counted up once, as the page arrives; back at today it stands. */
	let walked = $state(false);
	$effect(() => {
		if (walk.n > 0) walked = true;
	});
	/** A loan that ends gives the figure a small nudge. */
	let sum: HTMLElement | undefined = $state();
	let gone = 0;
	$effect(() => {
		const by = goneBy(walk.page.drawn, walk.n);
		if (by > gone && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
			sum?.animate(
				[{ transform: 'none' }, { transform: 'translateY(4px) scale(0.975)', offset: 0.35 }, { transform: 'none' }],
				{ duration: 320 }
			);
		gone = by;
	});
</script>

<div class="dr-big">
	<div class="dr-lab">
		<h2 {id}>
			{walk.n > 0 ? `Left after ${now.label ?? sayMonth(walk.month)}` : hero.over.split(' · ')[0]}
		</h2>
		<span class="dr-alt">
			{#if less}<Money fig={less} /> less than today{:else if walk.n === 0 && hero.alt}<Money fig={hero.alt} />{/if}
		</span>
	</div>
	<p class="dr-sum" bind:this={sum} use:moved={hero.total.amount}>
		{#if walk.n > 0}<Money fig={now.fig} />{:else}<CountUp fig={hero.total} count={!walked} hold="start">
				<Money fig={hero.total} />
			</CountUp>{/if}
	</p>
</div>
{#if hero.parts.length > 0}
	<div class="dr-three" class:even={privacy.on && walk.n === 0}>
		{#if walk.n > 0}
			<div>
				<span>Paid off by then</span><b>{String(goneBy(walk.page.drawn, walk.n))} of {String(walk.page.drawn.loans)}</b>
			</div>
			<div>
				<span>Next to end</span><b>{next ? sayMonth(next.t) : 'None'}</b>
				<span class="sr-only">{next ? namesFirst(next.who) : ''}</span>
			</div>
			{#if free}<div><span>{free.label}</span><b>{free.text ?? ''}</b></div>{/if}
		{:else if privacy.on}
			<p>Heights are even while amounts are hidden; only the dates are true.</p>
			{#if free}<div><span>{free.label}</span><b>{free.text ?? ''}</b></div>{/if}
		{:else}
			{#each hero.parts.slice(0, 3) as part (part.id)}
				<div>
					<span>{part.label}</span>
					<b>
						{#if part.fig}<Money fig={part.fig} />{:else}{part.text ?? ''}{/if}
					</b>
				</div>
			{/each}
		{/if}
	</div>
{/if}
