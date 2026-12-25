<script lang="ts">
	// Whose it is, and where (MA-477, the pick 1a): a bar for each member, in the household's view, and each country. A bar
	// picks that part for the three cards about what is owned; its own group keeps the whole's figures and dims the rest.
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Bar, HomePick } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { beside, slid } from './cards.ts';
	import { ALL, type HomeChoice } from './choice.svelte.ts';

	let { choice, whole, part }: { choice: HomeChoice; whole: HomePick; part: HomePick } = $props();
	const uid = $props.id();
</script>

{#snippet group(title: string, all: readonly Bar[], now: readonly Bar[])}
	{@const mine = all.some((b) => b.id === part.id)}
	<h3 class="hm-g">{title}</h3>
	{#each beside(all, now) as b (b.of.id)}
		{@const on = b.of.id === part.id}
		<button
			type="button"
			class="hm-wr"
			class:on
			class:dim={mine && !on}
			aria-pressed={on}
			data-testid={TestIDs.homeWhose}
			onclick={() => {
				choice.choose(b.of.id);
			}}
		>
			<span class="hm-n">{b.of.label}</span>
			<span class="hm-v">
				{#if b.now}<Amount fig={b.now.fig} />{:else}None{/if}
			</span>
			<span class="hm-bar" aria-hidden="true">
				<i style:transform={slid(b.now?.share ?? 0)}></i>
			</span>
			<span class="hm-pc">{b.now?.pct ?? ''}</span>
		</button>
	{/each}
{/snippet}

<section class="mp-card hm-c hm-who" class:solo={whole.whose.members.length === 0} aria-labelledby="{uid}-t">
	<CardHead
		id="{uid}-t"
		title={whole.whose.members.length > 0 ? 'Whose it is' : 'Where it is'}
		href="/assets"
		link="Assets"
		onWhole={part.id === ALL
			? undefined
			: () => {
					choice.whole();
				}}
	>
		{#snippet sub()}{part.whose.sub}{#if part.whose.subFig}, <Amount fig={part.whose.subFig} />{/if}{/snippet}
	</CardHead>
	<div class="hm-list">
		{#if whole.whose.members.length > 0}
			{@render group('By member', whole.whose.members, part.whose.members)}
		{/if}
		{#if whole.whose.countries.length > 0}
			{@render group('By country', whole.whose.countries, part.whose.countries)}
		{/if}
	</div>
</section>
