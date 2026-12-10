<script lang="ts">
	// Loading (MA-184, board 8; MA-390 1c, t9): the list's own shapes while its first rows are read, never a blank and
	// never a spinner. Audit's changes and Files wait for the newest day: today's card open with its rows, the days before
	// it folded to their one line, each day its own card as the list draws it. Files' rows are a tile and two lines.
	// Activity's are the day's runs in their one card, whose title stays as words. The shapes breathe at most three
	// times, then rest (tokens.css's .mp-skel); nothing counts. Hidden from screen readers: the page says it is reading.
	let { kind = 'rows', rows = 3 }: { kind?: 'rows' | 'files' | 'runs'; rows?: number } = $props();

	const lines = $derived(Array.from({ length: rows }, (_, i) => i));
	/** A line's width, varied as real lines are, the same on every render. */
	const width = (i: number, base: number, span: number) => `${String(base + ((i * 17) % span))}%`;
</script>

{#snippet line(i: number)}
	{#if kind === 'files'}
		<span class="mp-skel au-fth au-skfile"></span>
	{:else}
		<span class="mp-skel au-sk au-sktm"></span>
	{/if}
	<span class="au-mn">
		<span class="mp-skel au-sk" style:width={width(i, 40, 30)}></span>
		<span class="mp-skel au-sk sm" style:width={width(i + 2, 52, 26)}></span>
	</span>
	<span class="au-rt"><span class="mp-skel au-sk pill"></span></span>
{/snippet}

{#if kind === 'runs'}
	<section class="mp-card au-lcard au-day open au-skr" aria-hidden="true">
		<div class="au-lhead">
			<h2 class="mp-hl au-ttl">Today’s runs</h2>
			<span class="mp-skel au-sk sm au-skhs"></span>
		</div>
		<div class="au-dbody">
			{#each lines as i (i)}
				<div class="au-rrun">{@render line(i)}</div>
			{/each}
		</div>
	</section>
{:else}
	<div class="au-days au-skr" aria-hidden="true">
		<section class="mp-card au-lcard au-day open">
			<div class="au-dh">
				<span class="au-mn">
					<span class="mp-skel au-sk au-skdh"></span><span class="mp-skel au-sk sm au-skds"></span>
				</span>
			</div>
			<div class="au-dbody">
				{#each lines as i (i)}
					<div class="au-arow" class:au-frow={kind === 'files'}>{@render line(i)}</div>
				{/each}
			</div>
		</section>
		{#each [0, 1] as d (d)}
			<section class="mp-card au-lcard au-day">
				<div class="au-dh">
					<span class="au-mn">
						<span class="mp-skel au-sk au-skdh"></span><span class="mp-skel au-sk sm" style:width={width(d, 44, 20)}
						></span>
					</span>
				</div>
			</section>
		{/each}
	</div>
{/if}
