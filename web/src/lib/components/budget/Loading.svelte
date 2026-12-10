<script lang="ts">
	// The first read (MA-96, board 23; MA-390 1c, t4 and t9): the month card's rows, its surplus row and its fact, the
	// months so far and the eight tiles, each in its own card's shape, never a blank. The cards keep the real ones'
	// classes, so they sit where the real ones will, in two columns or one, and nothing jumps when the figures land.
	// Titles that are not figures stay as words; a screen reader hears one line.
	const LINES = 4;
	const MONTHS = 3;
	const TILES = 8;
</script>

{#snippet line(r: number, fig = '64px')}
	<div class="skr">
		<div>
			<span class="mp-skel sk pil" style:width="{30 + ((r * 7) % 12)}%" style:height="14px"></span>
			<span class="mp-skel sk pil" style:width="{50 + ((r * 11) % 20)}%" style:height="10px"></span>
		</div>
		<span class="mp-skel sk pil" style:width={fig} style:height="16px"></span>
	</div>
{/snippet}

<div class="mrow" aria-hidden="true">
	<div class="mstep">
		<span class="mp-skel sk" style:width="44px" style:height="44px" style:border-radius="50%"></span>
		<span class="mp-skel sk pil" style:width="210px" style:height="44px"></span>
		<span class="mp-skel sk" style:width="44px" style:height="44px" style:border-radius="50%"></span>
	</div>
</div>
<div class="mp-cols" aria-hidden="true">
	<div class="mp-col">
		<div class="mp-card cpad bud-ledger">
			<div class="flex items-center justify-between gap-2">
				<span class="mp-skel sk" style:width="45%" style:height="26px"></span>
				<span class="mp-skel sk pil" style:width="64px" style:height="22px"></span>
			</div>
			<span class="mp-skel sk pil" style:width="72%" style:height="12px"></span>
			<div>
				{#each { length: LINES } as _, r (r)}{@render line(r)}{/each}
				<div class="skr sk-tot">
					<div>
						<span class="mp-skel sk pil" style:width="38%" style:height="18px"></span>
						<span class="mp-skel sk pil" style:width="56%" style:height="10px"></span>
					</div>
					<span class="mp-skel sk pil" style:width="92px" style:height="22px"></span>
				</div>
			</div>
			<div class="kvs">
				<div class="kt">
					<span class="mp-skel sk pil" style:width="34%" style:height="11px"></span>
					<span class="mp-skel sk pil" style:width="28%" style:height="14px"></span>
				</div>
			</div>
		</div>
		<div class="mp-card cpad bud-months">
			<div class="ctl">
				<span class="mp-hl">The months so far</span>
				<span class="mp-foot mp-ink2">surplus, take-home</span>
			</div>
			<div>
				{#each { length: MONTHS } as _, r (r)}{@render line(r + 3)}{/each}
			</div>
		</div>
	</div>
	<div class="mp-col">
		<div class="mp-card cpad bud-detail">
			<div class="flex flex-col gap-1">
				<span class="mp-over mp-ink2">What makes it</span>
				<span class="mp-skel sk" style:width="55%" style:height="22px"></span>
			</div>
			<span class="mp-skel sk pil" style:width="80%" style:height="12px"></span>
			<div class="ctiles">
				{#each { length: TILES } as _, t (t)}
					<div class="ct sk-ct">
						<span class="mp-skel sk pil" style:width="{52 + ((t * 13) % 30)}%" style:height="14px"></span>
						<span class="mp-skel sk pil" style:width="58%" style:height="10px"></span>
						<span class="mp-skel sk" style:width="66%" style:height="24px" style:margin-top="auto"></span>
						<span class="mp-skel sk pil" style:width="100%" style:height="8px"></span>
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>
<p class="sr-only" aria-live="polite">Reading the budget…</p>
