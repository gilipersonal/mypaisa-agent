<script lang="ts">
	// The drawing a record's picture carries (MA-489), one component a kind.
	import type { Drawing } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';
	import Flat from './Flat.svelte';
	import Graph from './Graph.svelte';
	import Holding from './Holding.svelte';
	import Home from './Home.svelte';
	import Payouts from './Payouts.svelte';
	import Plan from './Plan.svelte';
	import Slice from './Slice.svelte';
	import Steps from './Steps.svelte';
	import Term from './Term.svelte';

	let { draw, ...rest }: DrawProps<Drawing> = $props();
</script>

{#if draw.kind === 'flat'}
	<Flat {draw} {...rest} />
{:else if draw.kind === 'home'}
	<Home {draw} {...rest} />
{:else if draw.kind === 'slice'}
	<Slice {draw} {...rest} />
{:else if draw.kind === 'steps'}
	<Steps {draw} {...rest} />
{:else if draw.kind === 'payouts'}
	<Payouts {draw} {...rest} />
{:else if draw.kind === 'term'}
	<Term {draw} {...rest} />
{:else if draw.kind === 'holding'}
	<Holding {draw} {...rest} />
{:else if draw.kind === 'plan'}
	<Plan {draw} {...rest} />
{:else}
	<Graph {draw} {...rest} />
{/if}
