<script lang="ts">
	// How to read the picture, and how the figures over it are worked out (MA-496): behind the i button, so that the page
	// itself stays short.
	import Money from '#lib/components/records/Money.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { yearOf } from './months.ts';
	import type { Walk } from './walk.svelte.ts';

	let { walk, bend }: { walk: Walk; bend: number | undefined } = $props();
	const privacy = usePrivacy();
	const hero = $derived(walk.page.summary.hero);
	const lines = $derived([
		{
			id: 'ground',
			title: 'The paper',
			text: `Its height is what is owed after each month, from nothing, on one scale. Each loan is one sheet of it${bend === undefined ? '' : `. The years to ${String(yearOf(bend))} are drawn wider, and the later ones closer`}.`
		},
		{
			id: 'isles',
			title: 'The islands',
			text: 'Each is what a loan is for, held by a chain to the month it ends. They are all one size, so they never say how much.'
		},
		{
			id: 'walker',
			title: 'The walker',
			text: 'Drag along the paper to go through the months. When a loan ends, its chain lets go.'
		}
	]);
</script>

<ul class="dr-read">
	{#each lines as l (l.id)}<li><b>{l.title}</b><span>{l.text}</span></li>{/each}
	{#if walk.cards.length > 0}
		<li><b>The raft</b><span>A credit card has no end, so it lies in the sea and is no part of the paper.</span></li>
	{/if}
</ul>
{#if hero.parts.length > 0}
	<dl class="dr-facts">
		{#each hero.parts as p (p.id)}
			<div>
				<dt>{p.label}</dt>
				<dd>
					<b>
						{#if p.fig}<Money fig={p.fig} />{:else}{p.text ?? ''}{/if}
					</b><span>{p.note}</span>
				</dd>
			</div>
		{/each}
	</dl>
{/if}
{#if walk.page.drawn.rateNote}<p class="dr-say">{walk.page.drawn.rateNote}</p>{/if}
{#if hero.line}<p class="dr-foot"><Words text={hero.line} /></p>{/if}
{#if privacy.on}<p class="dr-foot">
		While amounts are hidden every sheet is drawn alike; only the dates are true.
	</p>{/if}
