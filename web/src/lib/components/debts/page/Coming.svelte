<script lang="ts">
	// Coming up (MA-496, 1d): each payment on a leaf of the calendar, its month in the debt's own colour. Three on the page and
	// the rest under their months in the pop-up that scrolls. The day is the one the api sends with the debt; a row that has
	// none keeps the icon and the words it came with.
	import { headed } from '#lib/components/lists/paging.ts';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import Money from '#lib/components/records/Money.svelte';
	import RecIcon from '#lib/components/records/RecIcon.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { DatedRow } from '#lib/wealth/records.ts';
	import { looksOf } from '../isle/look.ts';
	import { leafOf } from './months.ts';
	import { tint } from '../bits/tint.ts';
	import type { Walk } from './walk.svelte.ts';

	let { walk, phone }: { walk: Walk; phone: boolean } = $props();
	const uid = $props.id();
	const coming = $derived(walk.page.comingUp);
	const looks = $derived(looksOf(walk.page.drawn.debts));
	const debt = (r: DatedRow) => walk.page.drawn.debts.find((d) => d.id === r.id);
	const KEPT = 3;
</script>

{#snippet leaf(r: DatedRow)}
	{@const next = debt(r)?.next}
	{@const look = looks.get(r.id)}
	<li class="dr-cr">
		{#if next}
			{@const day = leafOf(next.day)}
			<span class="dr-leaf {look ? tint(look) : ''}">
				<i>{day.month}</i><b>{day.day}</b><small>{day.weekday}</small>
			</span>
		{:else}
			<span class="dr-leaf none"><RecIcon name={r.icon} /></span>
		{/if}
		<span class="tx">
			<b><Words text={next?.what ?? r.title} /></b>
			{#if r.note}<span><Words text={r.note} /></span>{/if}
		</span>
		{#if r.fig}<b class="fg"><Money fig={r.fig} /></b>{:else if r.text}<b class="fg">{r.text}</b>{/if}
	</li>
{/snippet}

{#if coming.length > 0}
	<section class="dr-sec dr-paper" aria-labelledby="{uid}-t" data-testid={TestIDs.debtsComing}>
		<div class="dr-sh">
			<h2 id="{uid}-t">Coming up</h2>
			{#if phone || coming.length <= KEPT}<span>payments and check-ins</span>{/if}
		</div>
		<ul class="dr-crs">
			{#each coming.slice(0, KEPT) as r, i (`${r.id} ${String(i)}`)}{@render leaf(r)}{/each}
		</ul>
		{#if coming.length > KEPT}
			<ShowAll
				title="Coming up"
				noun="payments and check-ins"
				label="Show all {String(coming.length)}"
				groups={headed(coming, (r) => r.under)}
			>
				{#snippet rows(some: readonly DatedRow[])}
					<ul class="dr-crs">
						{#each some as r, i (`${r.id} ${String(i)}`)}{@render leaf(r)}{/each}
					</ul>
				{/snippet}
			</ShowAll>
		{/if}
	</section>
{/if}
