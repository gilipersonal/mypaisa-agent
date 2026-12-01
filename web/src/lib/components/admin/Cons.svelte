<script lang="ts" module>
	import type { Component } from 'svelte';
	import type { Rich } from './rich.ts';

	export interface Con {
		icon: Component<{ class?: string; 'aria-hidden'?: 'true' }>;
		words: Rich;
	}
</script>

<script lang="ts">
	// What a change does, said before it happens: one line each, with its icon (the boards' consequence list).
	import Words from './Words.svelte';

	let { items }: { items: readonly Con[] } = $props();
</script>

<ul class="ad-cons">
	{#each items as c, i (i)}
		{@const Icon = c.icon}
		<li><Icon class="lc" aria-hidden="true" /><span><Words words={c.words} /></span></li>
	{/each}
</ul>
