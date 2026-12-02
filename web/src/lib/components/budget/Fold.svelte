<script lang="ts" generics="T">
	// A list on the Budget page that never runs on (MA-381, option a; Web v5 · Lists 1a, boards 4 and 5): eight rows
	// (five on a phone), then the rest as one line, "The other 4 lines · £97", and "Show all 12 lines". Show all adds the
	// rest in the page's own flow, never in a box with its own scrollbar; the same button folds them again, so focus
	// stays where it is.
	import type { Snippet } from 'svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import { foldList, sumFigs } from './tiles.ts';

	let {
		rows,
		limit,
		noun,
		key,
		amount,
		item
	}: {
		rows: readonly T[];
		/** Eight, or five under 600 px. */
		limit: number;
		/** What the rows are, in the plural: "lines", "loans", "months". */
		noun: string;
		key: (r: T) => string;
		/** The figure each row adds to the rest's sum; none, and the line gives the count alone. */
		amount?: ((r: T) => Fig) | undefined;
		item: Snippet<[T]>;
	} = $props();

	const uid = $props.id();
	let open = $state(false);
	const cut = $derived(foldList(rows, limit, open));
	const rest = $derived(foldList(rows, limit).rest);
	const sum = $derived(amount ? sumFigs(rest.map(amount)) : []);
</script>

<div id="{uid}-rows" class="frows">
	{#each cut.shown as r (key(r))}
		{@render item(r)}
	{/each}
</div>
{#if rest.length > 0}
	<div class="more">
		<span class="mp-foot mp-ink2">
			{#if open}
				All {rows.length}
				{noun}
			{:else}
				The other {rest.length}
				{noun}{#each sum as fig, n (fig.currency)}{n === 0 ? ' · ' : ' + '}<Amount {fig} />{/each}
			{/if}
		</span>
		<button
			type="button"
			class="mp-btn mp-btn-tinted mp-btn-small"
			aria-expanded={open}
			aria-controls="{uid}-rows"
			data-testid={TestIDs.budgetShowAll}
			onclick={() => {
				open = !open;
			}}
		>
			{open ? `Show the first ${String(limit)}` : `Show all ${String(rows.length)} ${noun}`}
		</button>
	</div>
{/if}
