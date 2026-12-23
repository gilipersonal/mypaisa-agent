<script lang="ts">
	// The mark before each of a pension's three parts (MA-471): what was there, what was paid in or taken out, what it
	// grew or lost by, each with its own shape, so colour is never the only sign. The words beside it say it.
	import LogIn from '@lucide/svelte/icons/log-in';
	import LogOut from '@lucide/svelte/icons/log-out';
	import type { GrewPart } from '#lib/wealth/pension.ts';

	let { part }: { part: GrewPart } = $props();
	const out = $derived(part.fig.pre?.includes('−') === true || part.label.startsWith('Taken out'));
</script>

<span class="gp-mark {part.kind}" class:up={part.up === true} class:down={part.up === false} aria-hidden="true">
	{#if part.kind === 'paid'}
		{#if out}<LogOut class="lc" />{:else}<LogIn class="lc" />{/if}
	{:else}
		<svg class="lc" viewBox="0 0 24 24">
			{#if part.kind === 'base'}
				<path d="M4 20h16M6 16h12M8 12h8" />
			{:else if part.up === undefined}
				<path d="M5 12h14" />
			{:else}
				<path class="solid" d={part.up ? 'M12 5 20 18H4Z' : 'M12 19 4 6h16Z'} />
			{/if}
		</svg>
	{/if}
</span>

<style>
	.gp-mark {
		flex: none;
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 6px;
		color: var(--mp-surface);
		background: var(--grw-base);
	}
	.gp-mark.paid {
		background: var(--mp-chart-2);
	}
	.gp-mark.up {
		background: var(--mp-up);
	}
	.gp-mark.down {
		background: var(--mp-down);
	}
	.gp-mark :global(.lc) {
		width: 13px;
		height: 13px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.gp-mark .solid {
		fill: currentColor;
	}
</style>
