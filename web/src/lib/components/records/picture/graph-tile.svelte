<script lang="ts">
	// A tile round a graph (MA-489): its name, a few rows, and the button that opens the rest. A press on it lights its part
	// of the graph; the button is beside that press, never inside it.
	import type { Snippet } from 'svelte';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { PicState } from './pic.svelte.ts';

	let {
		pic,
		key,
		label,
		more,
		wide = false,
		children,
		all
	}: {
		pic: PicState;
		key: string;
		label: string;
		/** The rest of its name, where there is room. */
		more?: string;
		/** Across the whole of a phone. */
		wide?: boolean;
		children: Snippet;
		all?: Snippet | false | undefined;
	} = $props();
</script>

<div class="gx-t" class:wide class:is-lit={pic.is(key)}>
	<button
		type="button"
		class="gx-f"
		aria-pressed={pic.is(key)}
		data-testid={TestIDs.pictureFact}
		data-key={key}
		onclick={(e) => {
			pic.press(key, e.currentTarget);
		}}
	>
		<span class="gx-l">
			{label}{#if more}<span class="wide-only in">{more}</span>{/if}
		</span>
		{@render children()}
	</button>
	{#if all}<div class="gx-a">{@render all()}</div>{/if}
</div>
