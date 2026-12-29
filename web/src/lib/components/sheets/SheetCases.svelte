<script lang="ts">
	// For the tests, and for looking at the sheets by themselves (MA-497): one that stands, and one over it.
	import Over from './Over.svelte';
	import Stand from './Stand.svelte';
	import type { Height } from './drag.ts';

	let {
		height = $bindable('half'),
		heights = ['low', 'half', 'full'],
		tone,
		sub,
		open = false,
		side = false,
		rows = 24
	}: {
		height?: Height;
		heights?: readonly Height[];
		tone?: string;
		sub?: string;
		open?: boolean;
		side?: boolean;
		rows?: number;
	} = $props();

	const KINDS = ['Property', 'Pensions', 'Investments', 'Deposits', 'Cash'];
	let front = $state(0);
	let covers = $state(0);
	let first = $derived(open);
	let second = $state(false);
</script>

<Stand
	bind:height
	{heights}
	{tone}
	label="What is in front"
	onheight={(px: number) => (covers = px)}
	onswipe={(to: 1 | -1) => (front = (front + to + KINDS.length) % KINDS.length)}
>
	{#snippet head()}
		<div class="flex items-baseline justify-between text-xl font-bold">
			<span>{KINDS[front]}</span><span>£100,000</span>
		</div>
		<p>5 homes, 56% of what we own</p>
	{/snippet}
	{#snippet body()}
		<p data-covers={covers}>Covers {covers}</p>
		<button type="button" class="min-h-11" onclick={() => (first = true)}>Open a loan</button>
		{#each { length: rows }, i (i)}
			<p class="border-t border-border py-3">Row {i + 1}</p>
		{/each}
		<button type="button" class="min-h-11">The last row</button>
	{/snippet}
</Stand>

<Over bind:open={first} title="Mortgage · Willow" {sub} {side} tone="stone">
	{#snippet children(close)}
		<p class="text-3xl font-bold">£1,000</p>
		<p>left to pay today</p>
		<button type="button" class="min-h-11" onclick={() => (second = true)}>All 9 loans</button>
		<button type="button" class="min-h-11" onclick={close}>Done</button>
	{/snippet}
</Over>

<Over bind:open={second} title="What we owe" sub="9 loans" {side}>
	{#each { length: rows }, i (i)}
		<p class="border-t border-border py-3">Loan {i + 1}</p>
	{/each}
	{#snippet foot(close)}
		<button type="button" class="mp-btn" onclick={close}>Close the list</button>
	{/snippet}
</Over>
