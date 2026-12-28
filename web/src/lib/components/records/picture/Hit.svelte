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
		border: 0;
		background: none;
		border-radius: var(--mp-r-row, 14px);
		cursor: pointer;
	}
</style>
