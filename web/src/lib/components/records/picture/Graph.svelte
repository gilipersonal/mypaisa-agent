<script lang="ts">
	// The graph an account or a pension already leads with, as its page's picture (MA-489), and the columns at its end.
	import type { GraphDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';
	import Account from './graph-account.svelte';
	import Pension from './graph-pension.svelte';

	let { draw, sheet, ...rest }: DrawProps<GraphDraw> = $props();

	const curve = $derived(sheet.sections.find((s) => s.kind === 'curve'));
	const grew = $derived(sheet.sections.find((s) => s.kind === 'grew'));
</script>

<div class="gk-fit" data-draw={draw.kind}>
	{#if draw.of === 'account' && curve}
		<Account {draw} {sheet} section={curve} {...rest} />
	{:else if draw.of === 'pension' && grew}
		<Pension {draw} {sheet} section={grew} {...rest} />
	{/if}
</div>
