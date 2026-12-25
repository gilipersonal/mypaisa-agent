<script lang="ts">
	// The largest of what is owned, or of the part picked (MA-477, the pick 1a): seven on a wide page, five on a phone
	// (home-cards.css hides the last two), each a link to its record.
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick } from '#lib/wealth/home.ts';
	import CardHead from './CardHead.svelte';
	import { ALL, type HomeChoice } from './choice.svelte.ts';

	let { choice, part }: { choice: HomeChoice; part: HomePick } = $props();
	const uid = $props.id();
</script>

<section class="mp-card hm-c hm-top" aria-labelledby="{uid}-t">
	<CardHead
		id="{uid}-t"
		title={part.largest.title}
		href="/assets"
		link="Assets"
		onWhole={part.id === ALL
			? undefined
			: () => {
					choice.whole();
				}}
	>
		{#snippet sub()}At today’s values{/snippet}
	</CardHead>
	<div class="hm-list">
		{#each part.largest.rows as r (r.id)}
			<a class="hm-rec" href={resolve(r.href)} title={r.name} data-testid={TestIDs.homeLargest}>
				<i class="hm-sw hm-{r.tone}"></i>
				<span class="hm-n">
					<span>{r.name}</span>{#if r.note}<small>{r.note}</small>{/if}
				</span>
				<span class="hm-v"><Amount fig={r.fig} /></span>
				<ChevronRight class="lc" aria-hidden="true" />
			</a>
		{/each}
	</div>
</section>
