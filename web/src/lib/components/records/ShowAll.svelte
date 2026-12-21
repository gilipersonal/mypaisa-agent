<script lang="ts">
	// The button under a list's first rows on a record (MA-459; board Investments 1a, "Show all 43 by date"): it opens the
	// rest in the page's own flow and folds them again. Folded, the button has moved up the page, so it is brought back
	// into view.
	import { tick } from 'svelte';

	let {
		label,
		open,
		testid,
		onToggle
	}: { label: string; open: boolean; testid?: string | undefined; onToggle: () => void } = $props();

	let button: HTMLButtonElement | undefined = $state();

	async function toggle() {
		const folding = open;
		onToggle();
		if (!folding) return;
		await tick();
		button?.scrollIntoView({ block: 'nearest' });
	}
</script>

<button
	bind:this={button}
	type="button"
	class="mp-btn mp-btn-plain iv-more min-h-11"
	aria-expanded={open}
	data-testid={testid}
	onclick={() => void toggle()}
>
	{open ? 'Show fewer' : label}
</button>
