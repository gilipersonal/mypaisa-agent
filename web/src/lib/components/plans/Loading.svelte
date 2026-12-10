<script lang="ts">
	// The Plans view's first read (MA-390 1c, t9): the summary card, then the plans' rows with their lanes' tracks, in
	// their own shapes, never a blank. The cards keep the real ones' classes, so nothing jumps when the plans land.
	// Nothing here is a figure or a name; a screen reader hears one line.
	const ROWS = 4;
	const AXIS = [0, 1, 2, 3, 4];
	const BARS: readonly (readonly [number, number])[] = [
		[8, 46],
		[30, 92],
		[0, 22],
		[54, 70]
	];
</script>

<div class="plv pstack" aria-hidden="true">
	<div class="mp-card sumc">
		<div class="rtx">
			<span class="mp-skel pl-sk" style:width="min(300px, 72%)" style:height="20px"></span>
			<span class="mp-skel pl-sk pil" style:width="min(420px, 92%)" style:height="11px"></span>
		</div>
		<span class="mp-skel pl-sk pil" style:width="128px" style:height="36px"></span>
	</div>

	<div class="mp-card tl">
		<div class="tlh tlhb">
			<div class="rtx">
				<span class="mp-skel pl-sk" style:width="150px" style:height="20px"></span>
				<span class="mp-skel pl-sk pil" style:width="120px" style:height="11px"></span>
			</div>
			<span class="mp-skel pl-sk pil" style:width="120px" style:height="44px"></span>
		</div>
		<div class="tl-axis">
			<span class="tl-sp"></span>
			<div class="pl-skaxis">
				{#each AXIS as a (a)}<span class="mp-skel pl-sk pil" style:width="34px" style:height="11px"></span>{/each}
			</div>
			<span class="tl-sp"></span>
		</div>
		<ul class="tl-rows">
			{#each { length: ROWS } as _, r (r)}
				{@const bar = BARS[r % BARS.length] ?? [0, 50]}
				<li class="tl-row">
					<div class="tl-n">
						<span class="mp-skel pl-sk" style:width="32px" style:height="32px" style:border-radius="9px"></span>
						<span class="tl-t pl-skt">
							<span class="mp-skel pl-sk pil" style:width="{60 + ((r * 13) % 30)}%" style:height="14px"></span>
							<span class="mp-skel pl-sk pil" style:width="{70 + ((r * 7) % 25)}%" style:height="10px"></span>
						</span>
					</div>
					<div class="tl-l">
						<span class="mp-skel pl-sk pl-skbar" style:left="{bar[0]}%" style:width="{bar[1] - bar[0]}%"></span>
					</div>
				</li>
			{/each}
		</ul>
		<div class="hzchips oncard">
			{#each [5, 10, 20, 30] as y (y)}<span class="mp-skel pl-sk pil" style:width="64px" style:height="44px"
				></span>{/each}
		</div>
	</div>
</div>
<p class="sr-only" aria-live="polite">Reading the plans…</p>
