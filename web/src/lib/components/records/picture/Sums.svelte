<script lang="ts">
	// The sum under an asset's picture (MA-489, 1a): what went in, what it added, what it is worth, each lighting its part.
	// While a What if is tried, a figure it changes stands in the record's place.
	import { TestIDs } from '#lib/test-ids.ts';
	import type { PicSum } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';
	import type { PicState } from './pic.svelte.ts';

	let { sums, pic }: { sums: readonly PicSum[]; pic: PicState } = $props();
	const tried = $derived(pic.stop?.outs ?? []);
</script>

{#if sums.length > 0}
	<div class="pg-sums">
		{#each sums as s (s.key)}
			{@const out = tried.find((o) => o.key === s.key)}
			<button
				type="button"
				class="pg-sum"
				class:is-lit={pic.is(s.key)}
				aria-pressed={pic.is(s.key)}
				data-testid={TestIDs.pictureSum}
				onclick={(e) => {
					pic.press(s.key, e.currentTarget);
				}}
			>
				<b>
					{#if out?.text !== undefined}{out.text}{:else}<Money fig={out?.fig ?? s.fig} />{/if}
				</b>
				<span class="mp-foot mp-ink2">{s.label}</span>
			</button>
			{#if s.sign}<span class="pg-sign" aria-hidden="true">{s.sign}</span>{/if}
		{/each}
	</div>
{/if}
