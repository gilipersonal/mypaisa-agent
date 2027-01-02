<script lang="ts">
	// A button laid over a column of a graph (MA-489): it lights the column, and says what it is.
	import type { PicState } from './pic.svelte.ts';

	let { pic, key, label, style }: { pic: PicState; key: string; label: string; style?: string } = $props();
</script>

<button
	type="button"
	class="hit"
	{style}
	aria-label={label}
	aria-pressed={pic.lit === key}
	data-key={key}
	onclick={() => {
		pic.press(key);
	}}
></button>

<style>
	.hit {
		position: absolute;
		z-index: 5;
		padding: 0;
		border: 0;
		background: none;
		border-radius: 10px;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.hit:focus-visible {
		outline: 3px solid var(--mp-focus);
		outline-offset: -1px;
	}
</style>
