<script lang="ts">
	// "Show the next 20" on a page of its own (MA-381, board Web v5 · Lists 1a, 2): the next rows join the page where the
	// button was, so the page does not jump and nothing scrolls inside a card. The caller moves focus to the first row
	// that joined. Shared by every list page.
	import { nextLabel, nextNote } from './paging.ts';

	let {
		left,
		noun,
		onMore,
		testid
	}: {
		/** How many rows are still to come. */
		left: number;
		noun: { one: string; many: string };
		onMore: () => void;
		testid?: string | undefined;
	} = $props();
</script>

{#if left > 0}
	<div class="l5-next">
		<button type="button" class="mp-btn mp-btn-tinted min-h-11" data-testid={testid} onclick={onMore}>
			{nextLabel(left)}
		</button>
		<span class="mp-foot mp-ink2">{nextNote(left, noun)}</span>
	</div>
{/if}
