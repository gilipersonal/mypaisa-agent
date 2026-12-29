<script lang="ts">
	// A kind's island in a few strokes (MA-497, 3a): its ground, its rock in three lights and its own thing standing on it,
	// a front, a shaded side and a lit edge, as in the big picture. It is drawn flat, so the five can stand side by side in
	// one plane and to one scale, which depth cannot give. `size` is how wide its ground is, in px.
	import '#lib/styles/isles.css';
	import type { IsleKind, IsleTone } from '#lib/world/types.ts';
	import { GROUND, THING } from './mini.ts';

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
</script>

<svg
	class="isl-mini isl-{tone}"
	viewBox="-51 -74 102 122"
	width={size * 1.02}
	height={size * 1.22}
	style:transform={share < 1 ? `scale(${Math.max(0.001, Math.sqrt(share)).toFixed(3)})` : undefined}
	aria-hidden="true"
>
	{#each [...GROUND, ...THING[kind]] as [paint, d], i (i)}<path class="isl-{paint}" {d} />{/each}
</svg>
