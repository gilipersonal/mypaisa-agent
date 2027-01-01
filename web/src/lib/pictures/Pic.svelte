<script lang="ts">
	// The small picture of a record's type (MA-503): a safe, a passbook, a house, `size` px square, its feet on the lower
	// edge. It is decoration: the words beside it say what it is. It draws what it is told and never an amount.
	import type { What } from '#lib/wealth/what.ts';
	import type { Shape } from '#lib/world/flat/pen.ts';
	import { flatOf, SMALL, VIEW } from './flat/pictures.ts';
	import { isNight } from './night.svelte.ts';
	import type { Look, PicTone } from './types.ts';

	let {
		what,
		size,
		look = {},
		tone,
		night = isNight(),
		class: name = ''
	}: {
		what: What;
		/** In px; leave it out where a style says how large. */
		size?: number | undefined;
		look?: Look;
		tone?: PicTone | undefined;
		/** Left out, it follows the page. */
		night?: boolean;
		class?: string;
	} = $props();

	const shapes = $derived(flatOf(what, { ...look, night, small: size !== undefined && size < SMALL, tone }));
</script>

{#snippet drawn(list: readonly Shape[])}
	{#each list as { tag, at, kids }, i (i)}
		<svelte:element this={tag} {...at} xmlns="http://www.w3.org/2000/svg">{@render drawn(kids)}</svelte:element>
	{/each}
{/snippet}

<svg class="pic {name}" viewBox={VIEW} width={size} height={size} aria-hidden="true" focusable="false">
	{@render drawn(shapes)}
</svg>
