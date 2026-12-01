<script lang="ts">
	// The before and after of a change: the old value struck through, an arrow, the new one.
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Words from './Words.svelte';
	import type { Rich } from './rich.ts';

	let { was, now }: { was: Rich; now: Rich } = $props();
</script>

<div class="ad-ba">
	<span class="was"><span class="sr-only">Was </span><Words words={was} /></span><ArrowRight
		class="lc"
		aria-hidden="true"
	/><span class="now"><span class="sr-only">now </span><Words words={now} /></span>
</div>
