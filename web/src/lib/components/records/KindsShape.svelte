<script lang="ts">
	// By kind while it is read (MA-390 1c; board Web v5 · Lists 1a, 1): the card's title and its words, then each kind's
	// line in shapes, its swatch, its name and the line under it, its total and share, and its bar's track, at the
	// height a kind's line has. Hidden from a screen reader, which hears the page's one "Reading" line.
	let { n = 5 }: { n?: number } = $props();

	const NAME = ['w-28', 'w-24', 'w-32', 'w-24', 'w-20'];
	const LINE = ['w-3/5', 'w-2/5', 'w-1/2', 'w-2/5', 'w-1/4'];
</script>

<div class="l5-card l5-kinds" aria-hidden="true">
	<div class="l5-ch">
		<span class="mp-hl">By kind</span>
		<span class="mp-foot mp-ink2">one open at a time</span>
	</div>
	{#each { length: n } as _, k (k)}
		<div class="l5-kt">
			<div class="l5-kth">
				<i class="mp-skel sk-sw"></i>
				<span class="l5-ktn">
					<i class="mp-skel skl skl-sub {NAME[k % NAME.length]}"></i>
					<i class="mp-skel skl skl-foot {LINE[k % LINE.length]}"></i>
				</span>
				<span class="l5-ktv">
					<i class="mp-skel skl skl-hl w-20"></i>
					<i class="mp-skel skl skl-foot w-14"></i>
				</span>
				<span></span>
			</div>
			<i class="mp-skel skl l5-bar thin"></i>
		</div>
	{/each}
</div>
