<script lang="ts">
	// The Projection's first read (MA-390 1c, t9: "the hero and the chart's frame: axes, no line"): the hero in its own
	// shape on the navy ground, the fan's frame with its gridlines and axis but no line, the questions' chips, and the
	// three cards under it with their own titles and rows in shape. Nothing here is a figure; a screen reader hears one
	// line. The cards are sized as the real ones, so nothing jumps when the figures land.
	const ROWS = { milestones: 4, plan: 3 } as const;
	const GROUPS = [3, 2];
	const GRID = [0, 33, 66, 100];
	const AXIS = [0, 1, 2, 3, 4];
	const CHIPS = [210, 170, 230];
</script>

{#snippet row(n: number)}
	<li class="lrow">
		<span class="mp-skel pj-sk" style:width="32px" style:height="32px" style:border-radius="9px"></span>
		<span class="pj-sk2">
			<span class="mp-skel pj-sk pil" style:width="{56 + ((n * 13) % 30)}%" style:height="14px"></span>
			<span class="mp-skel pj-sk pil" style:width="{38 + ((n * 17) % 24)}%" style:height="10px"></span>
		</span>
		<span class="mp-skel pj-sk pil" style:width="64px" style:height="14px"></span>
	</li>
{/snippet}

<div class="mp-hero heroP" aria-hidden="true">
	<div class="flex flex-col gap-0.5">
		<div class="herot">
			<span class="mp-skel pj-sk pil" style:width="190px" style:height="14px"></span>
			<span class="mp-skel pj-sk pil" style:width="132px" style:height="44px"></span>
		</div>
		<span class="pj-skline hero">
			<span class="mp-skel pj-sk" style:width="min(280px, 72%)" style:height="38px"></span>
		</span>
	</div>
	<span class="pj-sk2 pj-sksay">
		<span class="mp-skel pj-sk pil" style:width="min(560px, 92%)" style:height="13px"></span>
		<span class="mp-skel pj-sk pil" style:width="min(380px, 64%)" style:height="13px"></span>
	</span>
	<div class="fanw onhero">
		<div class="pj-skplot">
			{#each GRID as at (at)}<i class="pj-skg" style:top="{at}%"></i>{/each}
			<span class="mp-skel pj-sk pil pj-skend" style:top="20%" style:width="72px" style:height="13px"></span>
			<span class="mp-skel pj-sk pil pj-skend" style:top="48%" style:width="64px" style:height="13px"></span>
		</div>
		<div class="pj-skaxis">
			{#each AXIS as a (a)}<span class="mp-skel pj-sk pil" style:width="34px" style:height="11px"></span>{/each}
		</div>
	</div>
	<div class="lgd onhero">
		<span><i class="sw-line"></i>Middle path</span>
		<span><i class="sw-band"></i>8 in 10 runs</span>
		<span><i class="sw-dot"></i>A loan ends</span>
		<span><i class="sw-sq"></i>A plan item</span>
		<span><i class="sw-tk"></i>A maturity or rate change</span>
	</div>
	<div class="hzchips">
		{#each [5, 10, 20, 30] as y (y)}<span class="mp-skel pj-sk pil" style:width="64px" style:height="44px"
			></span>{/each}
	</div>
</div>

<div class="chips" aria-hidden="true">
	{#each CHIPS as w (w)}<span class="mp-skel pj-sk pil" style:width="{w}px" style:height="44px"></span>{/each}
</div>

<div class="pcols" aria-hidden="true">
	<div class="pstack">
		<section class="mp-card cpad">
			<div class="ch">
				<h2 class="mp-hl">Milestones</h2>
				<span class="mp-foot mp-ink2">from the records, on the line above</span>
			</div>
			<ul>
				{#each { length: ROWS.milestones } as _, n (n)}{@render row(n)}{/each}
			</ul>
		</section>
		<section class="mp-card cpad">
			<div class="ch">
				<h2 class="mp-hl">Plan items</h2>
				<span class="mp-skel pj-sk pil" style:width="120px" style:height="11px"></span>
			</div>
			<ul>
				{#each { length: ROWS.plan } as _, n (n)}{@render row(n + 5)}{/each}
			</ul>
		</section>
	</div>
	<section class="mp-card cpad">
		<div class="ch">
			<h2 class="mp-hl">Assumptions</h2>
			<span class="mp-foot mp-ink2">each with its source</span>
		</div>
		<span class="mp-skel pj-sk pil" style:width="78%" style:height="11px"></span>
		{#each GROUPS as rows, g (g)}
			<div class="grp">
				<span class="mp-skel pj-sk pil" style:width="96px" style:height="10px"></span>
				<ul>
					{#each { length: rows } as _, n (n)}
						<li class="as-row">
							<span class="mp-skel pj-sk pil" style:width="{44 + ((n * 19) % 30)}%" style:height="14px"></span>
							<span class="mp-skel pj-sk pil" style:width="56px" style:height="14px"></span>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</section>
</div>
<p class="sr-only" aria-live="polite">Reading the Projection…</p>
