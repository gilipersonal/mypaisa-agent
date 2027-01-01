<script lang="ts">
	// Whose it is, and where (MA-504, h1): a line for each member and each country. A press lights that part of the house and
	// makes the total, the storeys and the largest theirs alone. A reader who may not open a member's part has plain words.
	// With amounts hidden there is no bar: a length would give the amount away, so its part is said in per cent.
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Bar, HomePick } from '#lib/wealth/home.ts';
	import type { HomeChoice } from '../month/choice.svelte.ts';
	import Short from './Short.svelte';

	let { choice, whole, even }: { choice: HomeChoice; whole: HomePick; even: boolean } = $props();
	const uid = $props.id();
	const columns = $derived(
		[
			{ id: 'whose', title: 'Whose', bars: whole.whose.members },
			{ id: 'where', title: 'Where', bars: whole.whose.countries }
		].filter(({ bars }) => bars.length > 1)
	);
	const nameOf = (bar: Bar) => (bar.id === 'country:GB' ? 'UK' : bar.label);
</script>

{#snippet line(bar: Bar)}
	<span class="hh-nm">{nameOf(bar)}</span>
	{#if even}<span class="hh-pc">{bar.pct}</span>{/if}
	<b><Short fig={bar.fig} most={10} /></b>
	{#if !even}
		<span class="hh-bar" aria-hidden="true"><i style:transform="scaleX({bar.share})"></i></span>
		<span class="sr-only">{bar.pct}</span>
	{/if}
{/snippet}

{#if columns.length > 0}
	<section class="hh-card hh-whose" aria-label="Whose it is, and where">
		{#each columns as { id, title, bars } (id)}
			<div>
				<h3 id="{uid}-{id}">{title}</h3>
				<div role="group" aria-labelledby="{uid}-{id}">
					{#each bars as bar (bar.id)}
						{#if choice.has(bar.id)}
							{@const on = choice.part?.id === bar.id}
							<button
								type="button"
								class="hh-of"
								class:on
								aria-pressed={on}
								data-testid={TestIDs.homeWhose}
								onclick={() => {
									choice.choose(bar.id);
								}}
							>
								{@render line(bar)}
							</button>
						{:else}
							<div class="hh-of" data-testid={TestIDs.homeWhose}>{@render line(bar)}</div>
						{/if}
					{/each}
				</div>
			</div>
		{/each}
	</section>
{/if}
