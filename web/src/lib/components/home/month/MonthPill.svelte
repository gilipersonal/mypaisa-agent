<script lang="ts">
	// A date that takes the page to its month (MA-477): a loan's end, a deposit's day. One with no month on the line is
	// plain words.
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeChoice } from './choice.svelte.ts';

	let { choice, words, month }: { choice: HomeChoice; words: string; month: number | undefined } = $props();
	const to = $derived(month === undefined ? undefined : choice.page.months[month]?.label);
</script>

{#if month === undefined || to === undefined}
	<span class="hm-date">{words}</span>
{:else}
	<button
		type="button"
		class="hm-pill"
		aria-label="{words}: see the page in {to}"
		aria-pressed={choice.kept && choice.picked === month}
		data-testid={TestIDs.homeDate}
		onclick={() => {
			choice.pick(month);
		}}
	>
		{words}
	</button>
{/if}
