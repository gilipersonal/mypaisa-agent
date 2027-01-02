<script lang="ts">
	// What the search brought to the front together, in one glance (MA-502): the kind by its name, what all of it comes to
	// where the api says that, and how many of the debts they are. It stands where the loan in front does (FrontHead).
	import Money from '#lib/components/records/Money.svelte';
	import type { Together, Walk } from './walk.svelte.ts';

	let { walk, some, phone }: { walk: Walk; some: Together; phone: boolean } = $props();
	const n = $derived(some.ids.length);
	const fig = $derived(walk.page.drawn.types?.find((t) => t.what === some.what && t.count === n)?.fig);
	const count = $derived(`${String(n)} of ${String(walk.page.drawn.debts.length)} debts`);
</script>

<div class="dr-hd" class:phone>
	{#if !phone}<span class="kd">{count}</span>{/if}
	<h3 class="nm" tabindex="-1">{n === 1 ? some.each : some.name}</h3>
	{#if fig}<b class="fg"><Money {fig} /></b>{/if}
	{#if phone}<span class="no">{count}</span>{/if}
</div>

<style>
	/* the keyboard lands on it and goes on from there: it is nothing to press */
	.nm:focus-visible {
		outline: none;
	}
</style>
