<script lang="ts">
	// A button for each height a sheet has (MA-497): there for a keyboard, a switch and a screen reader, and seen when one
	// of them is on it. One stop of the Tab key; the arrows go up and down.
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Height } from './drag.ts';

	let { heights, at, onpick }: { heights: readonly Height[]; at: Height; onpick: (to: Height) => void } = $props();

	const WORDS: Record<Height, { short: string; said: string }> = {
		low: { short: 'Low', said: 'Low, the first line' },
		half: { short: 'Half', said: 'Half height' },
		full: { short: 'Full', said: 'Full height' }
	};
	let group = $state<HTMLElement>();

	function key(e: KeyboardEvent) {
		const i = heights.indexOf(at);
		const last = heights.length - 1;
		const to = { ArrowUp: i + 1, ArrowRight: i + 1, ArrowDown: i - 1, ArrowLeft: i - 1, Home: 0, End: last }[e.key];
		if (to === undefined) return;
		e.preventDefault();
		const next = Math.max(0, Math.min(last, to));
		const picked = heights[next];
		if (picked && next !== i) onpick(picked);
		group?.querySelectorAll('button')[next]?.focus({ preventScroll: true });
	}
</script>

<div
	bind:this={group}
	class="sht-keys"
	role="radiogroup"
	aria-label="How high this sheet stands"
	tabindex="-1"
	data-testid={TestIDs.sheetHeights}
	onkeydown={key}
>
	{#each heights as h (h)}
		<button
			type="button"
			role="radio"
			aria-checked={h === at}
			aria-label={WORDS[h].said}
			tabindex={h === at ? 0 : -1}
			onclick={() => {
				onpick(h);
			}}
		>
			{WORDS[h].short}
		</button>
	{/each}
</div>
