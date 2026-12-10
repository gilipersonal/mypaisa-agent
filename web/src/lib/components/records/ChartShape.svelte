<script lang="ts">
	// A value or a balance over time while it is read (MA-390 1c, t9: "the chart's frame: axes, no line"): the chart's own
	// box with its gridlines, the axis's dates as shapes and the legend's line, at the chart's own height. On the navy
	// hero its marks take the hero's tint. Hidden from a screen reader.
	let { onHero = false, large = false }: { onHero?: boolean; large?: boolean } = $props();
</script>

<div class="chart4" class:onhero={onHero} class:ch-l={large} aria-hidden="true">
	<div class="mp-chartbox">
		<svg viewBox="0 0 100 100" preserveAspectRatio="none">
			{#each [0, 33.3, 66.7, 100] as y (y)}
				<line class="gl" x1="0" x2="100" y1={y} y2={y} />
			{/each}
		</svg>
	</div>
	<div class="sk-axis">
		{#each [0, 1, 2, 3] as k (k)}
			<i class="mp-skel skl skl-cap w-10" class:on-hero={onHero}></i>
		{/each}
	</div>
	<i class="mp-skel skl skl-foot mt-1 w-2/5" class:on-hero={onHero}></i>
</div>
