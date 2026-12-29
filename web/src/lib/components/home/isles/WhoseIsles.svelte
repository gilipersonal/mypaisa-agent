<script lang="ts">
	// Whose it is, and where (MA-497, 3a): a line for each member and each country, split into the islands' own colours. A
	// press draws that part of every island, as a press on a bar picked that part (MA-477). A reader who may not open a
	// member's view has no such part, so the line is plain words. With amounts hidden there is no bar: a length would give
	// the amount away.
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Isles, IslesOf } from '#lib/wealth/isles.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';

	let { choice, isles }: { choice: HomeChoice; isles: Isles } = $props();
	const uid = $props.id();
	const privacy = usePrivacy();
	const same = $derived(privacy.on || isles.even === true);
	const toneOf = (id: string) => isles.kinds.find((k) => k.id === id)?.tone ?? 'stone';
</script>

{#snippet line(of: IslesOf)}
	<span class="hi-nm">{of.label}</span>
	<b><Amount fig={of.fig} /></b>
	<span class="hi-pc">{of.pct}</span>
	{#if !same}
		<span class="hi-bar" aria-hidden="true">
			<span style:width="{of.share * 100}%">
				{#each of.kinds as k (k.id)}
					{#if k.share > 0}<i class="isl-{toneOf(k.id)}" style:flex="{k.share * 1000} 0 0"></i>{/if}
				{/each}
			</span>
		</span>
	{/if}
{/snippet}

{#snippet group(title: string, prefix: string, all: readonly IslesOf[])}
	{#if all.length > 1}
		<h3 id="{uid}-{prefix}">{title}</h3>
		<div role="group" aria-labelledby="{uid}-{prefix}">
			{#each all as of (of.id)}
				{@const id = `${prefix}:${of.id}`}
				{@const on = choice.part?.id === id}
				{#if choice.has(id)}
					<button
						type="button"
						class="hi-who"
						class:on
						aria-pressed={on}
						data-testid={TestIDs.homeWhose}
						onclick={() => {
							choice.choose(id);
						}}
					>
						{@render line(of)}
					</button>
				{:else}
					<div class="hi-who" data-testid={TestIDs.homeWhose}>{@render line(of)}</div>
				{/if}
			{/each}
		</div>
	{/if}
{/snippet}

{#if isles.members.length > 1 || isles.places.length > 1}
	<section class="hi-sec hi-whose" aria-label="Whose it is, and where">
		{@render group('Whose', 'member', isles.members)}
		{@render group('Where', 'country', isles.places)}
	</section>
{/if}
