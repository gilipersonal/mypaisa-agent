<script lang="ts">
	// The first read (MA-96, board 23): the shapes of the cards to come, and a word for a screen reader.
	/** Each column's cards, as rows: the ledger and the months so far on the left, what makes it on the right. */
	const COLUMNS = [[5, 2], [8]];
</script>

<div class="mrow" aria-hidden="true">
	<div class="mstep">
		<span class="mp-skel sk" style:width="44px" style:height="44px" style:border-radius="50%"></span>
		<span class="mp-skel sk pil" style:width="210px" style:height="44px"></span>
		<span class="mp-skel sk" style:width="44px" style:height="44px" style:border-radius="50%"></span>
	</div>
</div>
<div class="mp-cols" aria-hidden="true">
	{#each COLUMNS as cards, c (c)}
		<div class="mp-col">
			{#each cards as rows, k (k)}
				<div class="mp-card cpad">
					<span class="mp-skel sk" style:width="45%" style:height="26px"></span>
					<span class="mp-skel sk pil" style:width="72%" style:height="12px"></span>
					<div>
						{#each { length: rows } as _, r (r)}
							<div class="skr">
								<div>
									<span class="mp-skel sk pil" style:width="{30 + ((r * 7) % 12)}%" style:height="14px"></span>
									<span class="mp-skel sk pil" style:width="{50 + ((r * 11) % 20)}%" style:height="10px"></span>
								</div>
								<span class="mp-skel sk pil" style:width="64px" style:height="16px"></span>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/each}
</div>
<p class="sr-only" aria-live="polite">Reading the budget…</p>
