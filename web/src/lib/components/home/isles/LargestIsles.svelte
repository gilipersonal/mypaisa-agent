<script lang="ts">
	// The largest of what is owned, or of the part picked (MA-477), each with the small island it stands on (MA-497, 3a).
	// Three in the phone's sheet and seven on a wide page; the rest open over it, as every long list does (MA-465).
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import MiniIsle from '#lib/components/isles/MiniIsle.svelte';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomePick, OwnedRow } from '#lib/wealth/home.ts';
	import type { Isle } from '#lib/wealth/isles.ts';

	let { part, kinds, most }: { part: HomePick; kinds: readonly Isle[]; most: number } = $props();
	const uid = $props.id();
	const all = $derived(part.largest.rows);
	const isleOf = (row: OwnedRow) =>
		kinds.find((k) => k.things.some((t) => t.id === row.id)) ?? kinds.find((k) => k.tone === row.tone);
</script>

{#snippet rows(some: readonly OwnedRow[])}
	{#each some as row (row.id)}
		{@const isle = isleOf(row)}
		<a class="isl-row pic" href={resolve(row.href)} data-testid={TestIDs.homeLargest}>
			<span class="isl-mk" aria-hidden="true">
				{#if isle}<MiniIsle kind={isle.id} tone={isle.tone} size={40} />{/if}
			</span>
			<!-- a line never begins with the dot between a name and its place -->
			<span class="isl-nm">{row.name.replaceAll(' · ', '\u00a0· ')}</span>
			<span class="isl-am"><Amount fig={row.fig} /></span>
			<span class="isl-no">{row.note}</span>
			<span class="isl-al">{isle?.label ?? ''}</span>
		</a>
	{/each}
{/snippet}

<section class="hi-sec hi-large" aria-labelledby="{uid}-t">
	<div class="hi-hd">
		<h2 id="{uid}-t" class="mp-hl">{part.largest.title}</h2>
		<a class="isl-link" href={resolve('/assets')}>Assets<ChevronRight class="lc" aria-hidden="true" /></a>
	</div>
	<div>{@render rows(all.slice(0, most))}</div>
	{#if all.length > most}
		<ShowAll
			title={part.largest.title}
			noun="records"
			label="The {all.length} largest"
			groups={[{ id: 'all', rows: all }]}
			{rows}
		/>
	{/if}
</section>
