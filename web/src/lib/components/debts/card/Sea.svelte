<script lang="ts">
	// The water (MA-496, 1d): four sheets of paper one before the other, each with its own swell, and the sun on them.
	import type { PartOf } from './parts.ts';
	import type { Place } from './place.ts';
	import { beds, glints } from './water.ts';

	let { at, part }: { at: Place; part: PartOf } = $props();
	const sun = $derived(glints(at));
</script>

<div class="cd-sea" style:top="{at.water}px">
	{#each beds(at) as b, i (i)}
		<svg
			class="cd-bed b{i}"
			width={b.width}
			height={b.height}
			style:left="{-b.wave}px"
			style:top="{b.y - b.swell - 1}px"
			{@attach part(`bed${String(i) as `${number}`}`)}
		>
			<path d={b.d} />
		</svg>
		{#if sun[i]}
			<svg
				class="cd-glint"
				width={at.sun.r * 2.4}
				height="24"
				style:left="{at.sun.x - at.sun.r * 1.2}px"
				style:top="{sun[i].y}px"
			>
				{#each sun[i].bars as bar, j (j)}<rect x={bar.x} y={j * 13} width={bar.width} height="4.4" rx="2.2" />{/each}
			</svg>
		{/if}
	{/each}
</div>
