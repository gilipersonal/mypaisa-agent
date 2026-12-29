<script lang="ts">
	// The details a debt has none of yet (MA-496), over the page: an admin adds each in the one editor; what a document
	// brings is named and not asked for.
	import Pencil from '@lucide/svelte/icons/pencil';
	import { pencilOf } from '#lib/components/records/key-details.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { KeyDetail } from '#lib/wealth/records.ts';

	let {
		rows,
		foot,
		onedit
	}: {
		rows: readonly KeyDetail[];
		foot?: string | undefined;
		onedit: (field: string, from: HTMLElement) => void;
	} = $props();
</script>

{#if foot}<p class="dl-lab dl-miss-f">{foot}</p>{/if}
<ul class="dl-miss">
	{#each rows as r (r.id)}
		{@const edit = pencilOf(r, false)}
		<li>
			{#if edit}
				<button
					type="button"
					class="dl-d go"
					aria-haspopup="dialog"
					data-testid={TestIDs.keyDetailEdit}
					onclick={(e) => {
						onedit(edit.field, e.currentTarget);
					}}
				>
					<b><span class="sr-only">Add </span>{r.label}</b>
					<span class="dl-lab">not on record</span>
					<span class="dl-d-a"><Pencil class="lc" aria-hidden="true" /></span>
				</button>
			{:else}
				<div class="dl-d"><b>{r.label}</b><span class="dl-lab">comes from a document</span></div>
			{/if}
		</li>
	{/each}
</ul>
