<script lang="ts">
	// A card's facts, key left and value right, each with its note under it (one column under 900 px of page).
	import type { KeyValue } from '#lib/api/admin.ts';
	import Words from './Words.svelte';

	let { rows }: { rows: readonly KeyValue[] } = $props();
</script>

<dl class="ad-kvs">
	{#each rows as r (r.key)}
		<div>
			<dt class="k">{r.key}</dt>
			<dd class="v">
				{#if r.mono}<span class="ad-qn"><Words words={r.value} /></span>{:else}<Words words={r.value} />{/if}
				{#if r.note}<span class="mp-foot mp-ink2"><Words words={r.note} /></span>{/if}
			</dd>
		</div>
	{/each}
</dl>
