<script lang="ts">
	// The line under an opened group that holds more than it shows (MA-381, option a): how many more, and "Show all N",
	// which adds the rest in the page's own flow, never in a box of its own; once they show, "Show fewer" folds them
	// again. Audit, Activity, Plans and the Admin center draw it, each with its own stylesheet's class.
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		words,
		all,
		expanded,
		of,
		cls,
		onToggle
	}: {
		/** "3 more rows · 24 rows in all". */
		words: string;
		/** "Show all 24 rows". */
		all: string;
		expanded: boolean;
		/** What the button opens, for a screen reader: "Sun 25 Oct". */
		of: string;
		/** The wrapper's class in the page's own stylesheet. */
		cls: string;
		onToggle: () => void;
	} = $props();
</script>

<div class={cls}>
	{#if !expanded}<span class="mp-foot mp-ink2">{words}</span>{/if}
	<button
		type="button"
		class="mp-btn mp-btn-plain mp-btn-small"
		aria-expanded={expanded}
		data-testid={TestIDs.foldShowAll}
		onclick={onToggle}
	>
		{#if expanded}
			<ChevronUp class="lc" aria-hidden="true" />Show fewer<span class="sr-only">, {of}</span>
		{:else}
			<ChevronDown class="lc" aria-hidden="true" />{all}<span class="sr-only">, {of}</span>
		{/if}
	</button>
</div>
