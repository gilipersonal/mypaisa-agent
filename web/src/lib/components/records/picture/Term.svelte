<script lang="ts">
	// A record with a far-off day (MA-489, 1a): a policy as two columns and an awning, a PPF as a shut trunk, and once its
	// day has passed the certificate and the months since.
	import type { TermDraw } from '#lib/wealth/picture.ts';
	import type { DrawProps } from './draw.ts';
	import TermMatured from './term-matured.svelte';
	import TermPolicy from './term-policy.svelte';
	import TermTrunk from './term-trunk.svelte';

	let { draw, ...rest }: DrawProps<TermDraw> = $props();
</script>

<div class="st-box" data-draw={draw.kind}>
	{#if draw.since !== undefined}
		<TermMatured {draw} {...rest} />
	{:else if draw.scheme === 'ppf'}
		<TermTrunk {draw} {...rest} />
	{:else}
		<TermPolicy {draw} {...rest} />
	{/if}
</div>
