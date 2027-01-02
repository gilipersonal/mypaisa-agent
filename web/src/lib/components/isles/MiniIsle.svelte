<script lang="ts">
	// A kind's island in a few strokes (MA-497, 3a): its ground, its rock in three lights, and the flat picture that says
	// the kind soonest standing on it (MA-503). It is drawn flat, so the five can stand side by side in
	// one plane and to one scale, which depth cannot give. `size` is how wide its ground is, in px.
	import '#lib/styles/isles.css';
	import { flatOf } from '#lib/pictures/flat/pictures.ts';
	import { isNight } from '#lib/pictures/night.svelte.ts';
	import type { Shape } from '#lib/world/flat/pen.ts';
	import type { IsleKind, IsleTone } from '#lib/world/types.ts';
	import { GROUND, SIGN } from './mini.ts';

	let {
		kind,
		tone,
		size,
		share = 1
	}: {
		kind: IsleKind;
		tone: IsleTone | 'stone';
		size: number;
		/** How much of it is drawn, as an area: a member's part, or a country's. */
		share?: number;
	} = $props();
	const sign = $derived(SIGN[kind]);
	const shapes = $derived(
		flatOf(sign.what, { night: isNight(), small: true, tone: tone === 'stone' ? 'stone' : undefined })
	);
</script>

{#snippet drawn(list: readonly Shape[])}
	{#each list as { tag, at, kids }, i (i)}
		<svelte:element this={tag} {...at} xmlns="http://www.w3.org/2000/svg">{@render drawn(kids)}</svelte:element>
	{/each}
{/snippet}

<svg
	class="isl-mini isl-{tone}"
	viewBox="-51 -74 102 122"
	width={size * 1.02}
	height={size * 1.22}
	style:transform={share < 1 ? `scale(${Math.max(0.001, Math.sqrt(share)).toFixed(3)})` : undefined}
	aria-hidden="true"
>
	{#each GROUND as [paint, d] (paint)}<path class="isl-{paint}" {d} />{/each}
	<g data-sign={sign.what} transform="translate({sign.x} {sign.y}) scale({sign.scale})">{@render drawn(shapes)}</g>
</svg>
