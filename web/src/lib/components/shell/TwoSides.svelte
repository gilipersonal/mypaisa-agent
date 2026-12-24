<script lang="ts">
	// A detail page's two sides (MA-473, board Web v5 · An open asset 1a): what it did, on the wide left side, and what it
	// is, at the right. Each side is a container of its own, so a part drawn in the narrow one lays itself out as it does
	// on a phone. The page draws it from 900 px (page-width.svelte.ts); under that its parts are one column.
	import type { Snippet } from 'svelte';
	import { TestIDs } from '#lib/test-ids.ts';

	let { left, right }: { left: Snippet; right: Snippet } = $props();
</script>

<div class="sides" data-testid={TestIDs.detailSides}>
	<div>{@render left()}</div>
	<div>{@render right()}</div>
</div>

<style>
	.sides {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 364px;
		border-top: 1px solid var(--mp-line);
	}
	.sides > div {
		min-width: 0;
		container: rec / inline-size;
	}
	.sides > div + div {
		border-left: 1px solid var(--mp-line);
	}
</style>
