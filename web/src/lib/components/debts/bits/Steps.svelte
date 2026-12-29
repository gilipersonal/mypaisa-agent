<script lang="ts">
	// Where the walker stands, and a step to the next moment that matters or back (MA-496). A step that leads nowhere stays
	// a button, so the keyboard's place on it is kept.
	import { tick } from 'svelte';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		title,
		prev,
		next,
		home
	}: {
		/** "Today", "Mar 2024". */
		title: string;
		prev?: (() => void) | undefined;
		next?: (() => void) | undefined;
		/** Back to today; left out when it is today. */
		home?: (() => void) | undefined;
	} = $props();

	let on: HTMLButtonElement | undefined = $state();
	/** The way back to today goes once it is today: the keyboard's place goes on to the next stop. */
	async function goHome() {
		home?.();
		await tick();
		if (document.activeElement === document.body) on?.focus({ preventScroll: true });
	}
</script>

<div class="dl-steps" data-testid={TestIDs.debtStops}>
	<button type="button" class="dl-go" aria-label="The stop before" aria-disabled={!prev} onclick={() => prev?.()}>
		<ChevronLeft class="lc" aria-hidden="true" />
	</button>
	<div class="dl-at">
		<h3>{title}</h3>
		{#if home}
			<button type="button" class="dl-home" aria-label="Back to today" onclick={goHome}>
				<CalendarCheck class="lc" aria-hidden="true" />Today
			</button>
		{/if}
	</div>
	<button
		type="button"
		class="dl-go"
		aria-label="The next stop"
		aria-disabled={!next}
		bind:this={on}
		onclick={() => next?.()}
	>
		<ChevronRight class="lc" aria-hidden="true" />
	</button>
</div>
