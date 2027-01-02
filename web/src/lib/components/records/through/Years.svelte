<script lang="ts">
	// What each year of a deposit adds, or pays out (MA-501, 1b): the api's own sentences, a few here and the rest in the
	// pop-up. The ruler turns to a quarter or a payout; a year is more than one of them, so it is said here.
	import ShowAll from '#lib/components/lists/ShowAll.svelte';
	import Bits from '../Bits.svelte';
	import { fewOf, type SaidYear } from './press.ts';

	let { title, years, id }: { title: string; years: readonly SaidYear[]; id: string } = $props();
	const few = $derived(fewOf(years));
</script>

{#snippet all(rows: readonly SaidYear[])}
	<ul class="ap-rows said">
		{#each rows as y (y.id)}<li><p><Bits bits={y.text} /></p></li>{/each}
	</ul>
{/snippet}

<section class="ap-sec" aria-labelledby={id}>
	<header>
		<h3 {id}>{title}</h3>
		{#if years.length > few.length}
			<ShowAll
				label="All {String(years.length)}"
				{title}
				noun="years"
				groups={[{ id: 'all', rows: years }]}
				rows={all}
			/>
		{/if}
	</header>
	{@render all(few)}
</section>
