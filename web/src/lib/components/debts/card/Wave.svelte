<script lang="ts">
	// One statement as a wave of cut paper (MA-496, 1d), its sheets from navy to the sun's own coral, its foam a torn strip.
	// `up` stands; `was` is the thin paper it leaves behind, dashed, or the whole of one that is part paid; `to` is one that
	// has not come, at three heights, for how high it will be is not known.
	import { BOX, FOAM, HUMPS, SHEETS, SPRAY, WATER } from './wave.ts';

	let { is, least }: { is: 'up' | 'was' | 'to'; least?: number | undefined } = $props();
	const view = [BOX.x, BOX.y, BOX.width, BOX.height].join(' ');
</script>

<svg class="cd-w-{is}" viewBox={view} preserveAspectRatio="none">
	{#if is === 'to'}
		{#each HUMPS as d, i (d)}<path class="t{i}" {d} />{/each}
	{:else if is === 'was'}
		<path class="wf" d={SHEETS[0]} />
		<path class="wi" d={SHEETS[4]} />
		<path class="wc" d={FOAM} />
		<path class="wl" d={SHEETS[0]} />
	{:else}
		{#each SHEETS as d, i (d)}<path class="b{i}" {d} />{/each}
		<path class="fo" d={FOAM} />
		{#each SPRAY as [x, y, r] (x)}<ellipse class="dr" cx={x} cy={y} rx={r} ry={r} />{/each}
		{#if least}
			<!-- the least it asks: how little of it that is -->
			<path class="least" d="M-150 {WATER - least * WATER}H690" />
		{/if}
	{/if}
</svg>
