<script lang="ts">
	// The month shown, with a year back and a year on (MA-477): in the panel, and in the bar that follows it down the page.
	// At either end its button says so and stays, so the focus does.
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeChoice } from './choice.svelte.ts';

	let { choice, named = false }: { choice: HomeChoice; named?: boolean } = $props();
</script>

<button
	type="button"
	class="hm-step"
	aria-label="A year earlier"
	aria-disabled={choice.at === 0}
	data-testid={named ? TestIDs.homeEarlier : TestIDs.homeDockEarlier}
	onclick={() => {
		choice.step(-12);
	}}
>
	<ChevronLeft class="lc" aria-hidden="true" />
</button>
<span class="hm-now" class:on={choice.ahead} data-testid={named ? TestIDs.homeMonth : undefined}>
	{choice.month.label}
</span>
<button
	type="button"
	class="hm-step"
	aria-label="A year later"
	aria-disabled={choice.at === choice.last}
	data-testid={named ? TestIDs.homeLater : TestIDs.homeDockLater}
	onclick={() => {
		choice.step(12);
	}}
>
	<ChevronRight class="lc" aria-hidden="true" />
</button>
