<script lang="ts">
	// The month kept in reach (MA-477): a small bar at the top of the page once the panel has scrolled away with a month
	// ahead kept, for the cards under it follow that month. The page scrolls in the shell's #main, so it is sticky there,
	// 8 px under its top edge; a mark at the panel's foot tells when the panel has gone. The watched area reaches far below
	// the page, so the mark leaves it in one way alone, over the top: a jump down from a panel taller than the screen, its
	// foot not yet seen, is told like any other. While the bar is not shown nothing in it can be reached.
	import type { HomeChoice } from './choice.svelte.ts';
	import MonthSteps from './MonthSteps.svelte';
	import { LINE_ID } from './panel.ts';
	import { TestIDs } from '#lib/test-ids.ts';

	let { choice }: { choice: HomeChoice } = $props();
	let mark: HTMLElement | undefined = $state();
	let gone = $state(false);
	const shown = $derived(gone && choice.kept);

	$effect(() => {
		if (!mark) return;
		const root = mark.closest('#main');
		const watch = new IntersectionObserver(
			(seen) => {
				const now = seen.at(-1);
				if (now) gone = !now.isIntersecting;
			},
			{ root, rootMargin: '0px 0px 1000000px 0px' }
		);
		watch.observe(mark);
		return () => {
			watch.disconnect();
		};
	});

	function back() {
		choice.today();
		// the bar goes with the month, so the focus goes to the line, without scrolling the page to it
		document.getElementById(LINE_ID)?.focus({ preventScroll: true });
	}
</script>

<div class="hm-past" bind:this={mark} aria-hidden="true"></div>
<div class="hm-dock" class:on={shown} data-testid={TestIDs.homeDock}>
	<div role="group" aria-label="The month shown">
		<MonthSteps {choice} />
		<button type="button" class="hm-back" data-testid={TestIDs.homeDockToday} onclick={back}>Back to today</button>
	</div>
</div>
