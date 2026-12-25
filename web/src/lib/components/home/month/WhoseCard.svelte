<script lang="ts">
	// Whose it is, and where (MA-477, the pick 1a): a bar for each member, in the household's view, and each country. A bar
	// picks that part for the three cards about what is owned; its own group keeps the whole's figures and dims the rest. The
	// api sends a part for a member only to a reader who may open that member's view (ARCHITECTURE §4.5), so without one the
	// bar is a plain row; and it says who has what of a kind or a country only to one who may open them all.
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Bar, HomePick } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { beside, slid } from './cards.ts';
	import { ALL, type HomeChoice } from './choice.svelte.ts';

	let { choice, whole, part }: { choice: HomeChoice; whole: HomePick; part: HomePick } = $props();
	const uid = $props.id();
</script>

{#snippet bar(b: { of: Bar; now: Bar | undefined })}
	<span class="hm-n">{b.of.label}</span>
	<span class="hm-v">
		{#if b.now}<Amount fig={b.now.fig} />{:else}None{/if}
	</span>
	<span class="hm-bar" aria-hidden="true">
		<i style:transform={slid(b.now?.share ?? 0)}></i>
	</span>
	<span class="hm-pc">{b.now?.pct ?? ''}</span>
{/snippet}

{#snippet group(title: string, all: readonly Bar[], now: readonly Bar[])}
	{@const mine = all.some((b) => b.id === part.id)}
	<h3 class="hm-g">{title}</h3>
	{#each beside(all, now) as b (b.of.id)}
		{@const on = b.of.id === part.id}
		{#if choice.has(b.of.id)}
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
				{@render bar(b)}
			</button>
		{:else}
			<div class="hm-wr" class:dim={mine} data-testid={TestIDs.homeWhose}>{@render bar(b)}</div>
		{/if}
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
		{#if part.whose.members.length > 0}
			{@render group('By member', whole.whose.members, part.whose.members)}
		{/if}
		{#if whole.whose.countries.length > 0}
			{@render group('By country', whole.whose.countries, part.whose.countries)}
		{/if}
	</div>
</section>
