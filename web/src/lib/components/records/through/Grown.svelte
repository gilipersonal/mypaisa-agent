<script lang="ts">
	// How a pension or an account grew (MA-501, 1b): its graph, which those two have (MA-471, MA-459), and what each year
	// added. Every value on record is in the pop-up; with no graph to read them on, the newest of them stand here too.
	import type { Snippet } from 'svelte';
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import { headed } from '#lib/components/lists/paging.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { GraphYear } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';
	import { fewOf, yearOf, type GrownRow } from './press.ts';

	let {
		title,
		values,
		years,
		graph,
		id
	}: {
		title: string;
		/** None where the page has its own list of them. */
		values: readonly GrownRow[];
		years: readonly GraphYear[];
		graph?: Snippet | undefined;
		id: string;
	} = $props();

	const privacy = usePrivacy();
	const shown = $derived(graph ? [] : fewOf(values));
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
		{#if values.length > shown.length}
			<ShowAll
				label="All {String(values.length)}"
				title="Every value"
				noun="values"
				groups={headed(values, (p) => yearOf(p.label))}
				rows={allValues}
			/>
		{/if}
	</header>
	{@render graph?.()}
	{#if shown.length > 0}{@render allValues(shown)}{/if}
	{#if years.length > 0}
		<header>
			<h4>What each year added</h4>
			{#if years.length > fewOf(years).length}
				<ShowAll
					label="All {String(years.length)}"
					title="What each year added"
					noun="years"
					groups={[{ id: 'all', rows: years }]}
					rows={allYears}
				/>
			{/if}
		</header>
		{@render allYears(fewOf(years))}
	{/if}
</section>
