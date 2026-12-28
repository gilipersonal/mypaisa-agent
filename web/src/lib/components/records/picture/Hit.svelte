<script lang="ts">
	// A button laid over a part of a picture (MA-489): it lights the part, and says what it is. 44 px or more on a phone,
	// which the drawing's own box decides.
	import { TestIDs } from '#lib/test-ids.ts';
	import type { PicState } from './pic.svelte.ts';

	let { pic, key, label, style }: { pic: PicState; key: string; label: string; style?: string } = $props();
</script>

<button
	type="button"
	class="hit"
	{style}
	aria-label={label}
	aria-pressed={pic.is(key)}
	data-testid={TestIDs.pictureHit}
	data-key={key}
	onclick={(e) => {
		pic.press(key, e.currentTarget);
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
