<script lang="ts">
	// Loading: the detail's own shapes, in the skeleton's tone (MA-184, board 8).
</script>

<div class="mp-card au-insp au-skr" aria-hidden="true">
	<section>
		<div class="au-shd"><span class="mp-skel au-sk lg au-w48"></span><span class="mp-skel au-sk au-w16"></span></div>
		<span class="mp-skel au-sk sm au-w72"></span>
	</section>
	<section>
		{#each [0, 1, 2] as i (i)}
			<div class="au-skrow">
				<span class="mp-skel au-sk"></span><span class="mp-skel au-sk"></span><span class="mp-skel au-sk"></span>
			</div>
		{/each}
	</section>
	<section>
		{#each [0, 1, 2, 3] as i (i)}
			<div class="au-skkv">
				<span class="mp-skel au-sk au-w16"></span><span class="mp-skel au-sk" style:width={`${String(32 + i * 6)}%`}
				></span>
			</div>
		{/each}
	</section>
	<section>
		<div class="au-shd"><span class="mp-skel au-sk au-w40"></span><span class="mp-skel au-sk au-w20"></span></div>
		<span class="mp-skel au-sk sm au-w80"></span>
	</section>
	<section>
		<div class="au-ftile">
			<span class="mp-skel au-fth"></span><span class="au-fbody">
				<span class="mp-skel au-sk au-w60"></span><span class="mp-skel au-sk sm au-w40"></span><span
					class="mp-skel au-sk sm au-w50"
				></span>
			</span><span class="mp-skel au-sk btn"></span>
		</div>
	</section>
</div>
