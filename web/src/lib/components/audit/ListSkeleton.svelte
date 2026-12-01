<script lang="ts">
	// Loading (MA-184, board 8): the list's own shapes, in the skeleton's tone, at once. The skeleton shimmers three
	// times, then rests; under Reduce Motion it is still (tokens.css's .mp-skel).
	let { rows = 7 }: { rows?: number } = $props();
</script>

<div class="mp-card au-lcard au-skr" aria-hidden="true">
	{#each [0, 1] as day (day)}
		<div class="au-aday"><span class="mp-skel au-sk au-w28"></span><span class="mp-skel au-sk au-w12"></span></div>
		{#each Array.from({ length: day === 0 ? 3 : rows - 3 }, (_, i) => i) as i (i)}
			<div class="au-arow">
				<span class="mp-skel au-sk au-w100"></span>
				<span class="au-mn">
					<span class="mp-skel au-sk" style:width={`${String(52 + ((i * 17) % 30))}%`}></span><span
						class="mp-skel au-sk sm"
						style:width={`${String(30 + ((i * 11) % 20))}%`}
					></span>
				</span>
				<span class="mp-skel au-sk pill"></span>
			</div>
		{/each}
	{/each}
</div>
