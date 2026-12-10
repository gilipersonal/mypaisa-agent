<script lang="ts">
	// The Budget forecast's first read (MA-390 1c, t9): the chart card's frame (its gridlines and axis, no bars), the
	// horizon chips, and the year's cards with their lines and surplus row, each in its own shape. Nothing here is a
	// figure; a screen reader hears one line. The cards keep the real ones' classes, so nothing jumps when they land.
	const GRID = [0, 33, 66, 100];
	const AXIS = [0, 1, 2, 3, 4];
	const LINES = 5;
	const TRACE = 4;
</script>

{#snippet row(r: number, cls: string)}
	<div class={cls}>
		<div class="grow1">
			<span class="mp-skel bf-sk pil" style:width="{34 + ((r * 7) % 16)}%" style:height="14px"></span>
			<span class="mp-skel bf-sk pil" style:width="{52 + ((r * 11) % 22)}%" style:height="10px"></span>
		</div>
		<span class="mp-skel bf-sk pil" style:width="68px" style:height="16px"></span>
	</div>
{/snippet}

<div class="bfstk" aria-hidden="true">
	<div class="mp-card cpad">
		<div class="bfh">
			<div class="grow1">
				<span class="mp-skel bf-sk" style:width="min(320px, 70%)" style:height="20px"></span>
				<span class="mp-skel bf-sk pil" style:width="min(260px, 56%)" style:height="11px"></span>
			</div>
			<span class="mp-skel bf-sk pil" style:width="120px" style:height="44px"></span>
		</div>
		<div class="bch">
			<div class="bplot">
				{#each GRID as at (at)}
					<span class="bgl" style:bottom="{at}%"></span>
					<span class="mp-skel bf-sk pil bf-sky" style:bottom="{at}%" style:width="30px" style:height="10px"></span>
				{/each}
			</div>
			<div class="bf-skaxis">
				{#each AXIS as a (a)}<span class="mp-skel bf-sk pil" style:width="34px" style:height="11px"></span>{/each}
			</div>
		</div>
		<div class="hzchips oncard">
			{#each [5, 10, 20, 30] as y (y)}<span class="mp-skel bf-sk pil" style:width="64px" style:height="44px"
				></span>{/each}
		</div>
	</div>
	<div class="mp-cols">
		<div class="mp-col">
			<div class="mp-card cpad">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="mp-skel bf-sk" style:width="40%" style:height="24px"></span>
					<span class="mp-skel bf-sk pil" style:width="72px" style:height="22px"></span>
				</div>
				<span class="mp-skel bf-sk pil" style:width="70%" style:height="11px"></span>
				<div>
					{#each { length: LINES } as _, r (r)}{@render row(r, 'yl')}{/each}
					<div class="yl tot">
						<div class="grow1">
							<span class="mp-hl">Surplus</span>
							<span class="mp-skel bf-sk pil" style:width="50%" style:height="10px"></span>
						</div>
						<span class="mp-skel bf-sk pil" style:width="92px" style:height="22px"></span>
					</div>
				</div>
			</div>
		</div>
		<div class="mp-col">
			<div class="mp-card cpad">
				<div class="flex flex-col gap-1">
					<span class="mp-skel bf-sk pil" style:width="90px" style:height="10px"></span>
					<span class="mp-skel bf-sk" style:width="60%" style:height="20px"></span>
				</div>
				<span class="mp-skel bf-sk pil" style:width="84%" style:height="11px"></span>
				<div>
					{#each { length: TRACE } as _, r (r)}{@render row(r + 2, 'trl yl')}{/each}
				</div>
			</div>
		</div>
	</div>
</div>
<p class="sr-only" aria-live="polite">Reading the Budget forecast…</p>
