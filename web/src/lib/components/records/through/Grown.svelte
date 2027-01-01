<script lang="ts">
	// How a pension or an account grew, in figures (MA-501, 1b): what each stretch of time came to, every value on record,
	// the newest first, and what each year added. The page has no graph. A few rows, and the rest in the pop-up.
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed } from '#lib/components/lists/paging.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { GraphRead, GraphYear } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';
	import Periods from './Periods.svelte';
	import { yearOf, type GrownRow } from './press.ts';

	let {
		title,
		values,
		years,
		periods,
		id
	}: {
		title: string;
		/** None where the page has its own list of them. */
		values: readonly GrownRow[];
		years: readonly GraphYear[];
		periods?: {
			ranges: readonly { id: string; label: string; off?: string }[];
			start: string;
			reads: readonly GraphRead[];
		};
		id: string;
	} = $props();

	const privacy = usePrivacy();
	const FEW = 3;
	const some = <T,>(all: readonly T[]) => all.slice(0, all.length > FEW + 2 ? FEW : all.length);
</script>

{#snippet allValues(rows: readonly GrownRow[])}
	<ul class="ap-rows">
		{#each rows as p (p.day)}
			<li>
				<span>
					{p.label}{#if p.note}<small>{p.note}</small>{/if}
				</span>
				<b><Money fig={p.fig} /></b>
			</li>
		{/each}
	</ul>
{/snippet}
{#snippet allYears(rows: readonly GraphYear[])}
	<ul class="ap-rows yrs">
		{#each rows as y (y.label)}
			<li>
				<span>{y.label}</span>
				{#if !privacy.on}<i aria-hidden="true"><u style:width="{y.y * 100}%"></u></i>{/if}
				<b><Money fig={{ ...y.change.fig, pre: y.change.way === 'down' ? '−' : '+' }} /></b>
			</li>
		{/each}
	</ul>
{/snippet}

<section class="ap-sec" aria-labelledby={id}>
	<header>
		<h3 {id}>{title}</h3>
		{#if values.length > some(values).length}
			<ShowAll
				label="All {String(values.length)}"
				title="Every value"
				noun="values"
				groups={headed(values, (p) => yearOf(p.label))}
				rows={allValues}
			/>
		{/if}
	</header>
	{#if periods}<Periods {...periods} />{/if}
	{#if values.length > 0}{@render allValues(some(values))}{/if}
	{#if years.length > 0}
		<header>
			<h4>What each year added</h4>
			{#if years.length > some(years).length}
				<ShowAll
					label="All {String(years.length)}"
					title="What each year added"
					noun="years"
					groups={[{ id: 'all', rows: years }]}
					rows={allYears}
				/>
			{/if}
		</header>
		{@render allYears(some(years))}
	{/if}
</section>
