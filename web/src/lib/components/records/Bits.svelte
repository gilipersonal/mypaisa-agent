<script lang="ts">
	// A sentence the api sends in pieces (MA-459): its words, and each amount as `Money` prints it, so with amounts
	// hidden the words stay and no figure sits in a string. The piece a sentence turns on is heavier (MA-462).
	import type { Bit } from '#lib/wealth/curve.ts';
	import Money from './Money.svelte';

	let { bits }: { bits: readonly Bit[] } = $props();
</script>

{#snippet piece(b: Bit)}{#if b.fig}<span class="nowrap"><Money fig={b.fig} /></span>{:else}{b.text ?? ''}{/if}{/snippet}

{#each bits as b, i (i)}{#if b.strong}<b>{@render piece(b)}</b>{:else}{@render piece(b)}{/if}{/each}
