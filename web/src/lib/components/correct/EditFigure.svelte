<script lang="ts">
	// A figure an admin may correct (MA-201; board Web v4 · Correct in place, f1): one button, the figure and a small
	// coral pencil after it, 32 px drawn and 44 px to tap, filled on hover, on focus and while its editor is open. The
	// figure inside it is drawn by the page, masked as the page masks it; the label names what it corrects, never an
	// amount.
	import type { Snippet } from 'svelte';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		id,
		label,
		open,
		big = false,
		onclick,
		children
	}: {
		id: string;
		/** "Correct Home, Reading’s value". */
		label: string;
		open: boolean;
		big?: boolean;
		onclick: () => void;
		children: Snippet;
	} = $props();
</script>

<button
	{id}
	type="button"
	class="cx-fig"
	class:on={open}
	class:big
	aria-label={label}
	aria-expanded={open}
	data-testid={TestIDs.correctFigure}
	{onclick}
>
	<span>{@render children()}</span><Pencil class="lc" aria-hidden="true" />
</button>
