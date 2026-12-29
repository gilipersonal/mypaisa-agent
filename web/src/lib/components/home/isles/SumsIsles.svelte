<script lang="ts">
	// The three sums under the total (MA-477): what is ready to spend, what is still to come, lit for the total will rise by
	// it (MA-492), and what it comes to once every deposit has paid out.
	import Lit from '#lib/components/records/change/Lit.svelte';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Stat } from '#lib/wealth/home.ts';

	let { stats }: { stats: readonly Stat[] } = $props();
	const ORDER = ['ready', 'to_come', 'maturity'] as const;
	const shown = $derived(ORDER.flatMap((id) => stats.filter((s) => s.id === id)));
</script>

<section class="hi-sec" aria-label="Ready to spend, still to come, at maturity">
	<dl class="hi-sums">
		{#each shown as s (s.id)}
			<div data-testid={TestIDs.homeStat} data-stat={s.id}>
				<dt>{s.label}<small>{s.note}{s.change?.words ? `, ${s.change.words}` : ''}</small></dt>
				<dd>
					{#if s.change}{@const { words: _words, ...change } = s.change}<Lit {change} />{:else}<Amount
							fig={s.fig}
						/>{/if}
				</dd>
			</div>
		{/each}
	</dl>
</section>
