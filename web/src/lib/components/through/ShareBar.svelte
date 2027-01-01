<script lang="ts">
	// In the ruler's place where a record has one date (MA-501): how much of the whole it is part of is this, along the same
	// edge of the ground. The part is the api's; with amounts hidden, or none sent, the bar is plain.
	import './through.css';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Amount from '#lib/components/wealth/Amount.svelte';
	import { along, edgeOf } from './edge.ts';
	import { clamp, mix } from './sums.ts';
	import type { ShareBarProps, ShareSide } from './types.ts';

	let { part, mine, rest, pad = 96 }: ShareBarProps = $props();
	const privacy = usePrivacy();

	const TOP = 24;
	/** Narrower than this, the short words. */
	const FEW = 600;
	let width = $state(0);
	const edge = $derived(edgeOf(width));
	const all = $derived(along(edge, TOP, pad, width - pad));
	const own = $derived(
		part === undefined || privacy.on
			? ''
			: along(edge, TOP, pad, mix(pad, Math.max(pad, width - pad), clamp(part, 0, 1)))
	);
</script>

{#snippet side(said: ShareSide, which: string, at: string)}
	<p class={which} style={at}>
		<span>{width < FEW ? (said.short ?? said.label) : said.label}</span>
		{#if said.fig}<b><Amount fig={said.fig} /></b>{:else if said.text}<b>{said.text}</b>{/if}
	</p>
{/snippet}

<div class="thr-share" bind:clientWidth={width}>
	{#if width}
		<svg {width} height="60" aria-hidden="true">
			<path class="edge" d={all} />
			<path class="all" d={all} />
			{#if own}
				<path class="edge" d={own} />
				<path class="own" d={own} />
			{/if}
		</svg>
		{@render side(mine, 'mine', `left:${String(pad - 10)}px`)}
		{@render side(rest, 'rest', `right:${String(pad - 10)}px`)}
	{/if}
</div>
