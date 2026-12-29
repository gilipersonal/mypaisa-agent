<script lang="ts">
	// Calm water, for a member who owes nothing (MA-496): the same sky and sun as the others', and no paper.
	let { width, height }: { width: number; height: number } = $props();
	const y = $derived(Math.round(height * 0.66));
	const swell = (at: number) =>
		`M-8 ${String(at)}${Array.from({ length: Math.ceil(width / 24) + 1 }, () => 'q6 -4 12 0t12 0').join('')}`;
</script>

<span class="dr-calm" aria-hidden="true">
	<!-- the sun is the night's gold in both themes, as the range's is -->
	<span class="t-dark">
		<svg {width} {height} viewBox="0 0 {width} {height}">
			<circle class="r" cx={width * 0.78} cy={y} r={height * 0.4} />
			<circle class="s" cx={width * 0.78} cy={y} r={height * 0.28} />
			<rect class="w" {y} {width} height={height - y} />
			<path class="l" d="{swell(y + 6)}{swell(y + 14)}" />
		</svg>
	</span>
</span>
