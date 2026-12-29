<script lang="ts">
	// A total and what it is made of (MA-496): one bar on one scale, and each part's figure by its own swatch.
	import type { Fig } from '#lib/wealth/overview.ts';
	import Money from '#lib/components/records/Money.svelte';
	import type { SplitPart } from './split.ts';

	let {
		label,
		total,
		parts,
		bar = true
	}: {
		label: string;
		total: Fig;
		parts: readonly SplitPart[];
		/** Never while amounts are hidden: two lengths of one bar give an amount away. */
		bar?: boolean;
	} = $props();
	const lengths = $derived(bar && parts.length > 0 && parts.every((p) => p.y !== undefined));
</script>

<div class="dl-split">
	<p class="dl-tot"><span class="dl-lab">{label}</span><b><Money fig={total} /></b></p>
	{#if lengths}
		<div class="dl-bar" aria-hidden="true">
			{#each parts as p (p.bed)}<i class="dl-bed {p.bed}" style:width="{(p.y ?? 0) * 100}%"></i>{/each}
		</div>
	{/if}
	{#if parts.length > 0}
		<ul class="dl-parts">
			{#each parts as p (p.bed)}
				<li>
					<i class="dl-bed {p.bed}" aria-hidden="true"></i><b><Money fig={p.fig} /></b><span class="dl-lab">
						{p.say}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>
