<script lang="ts">
	// Home while its first screen is read (MA-390 1c, t2 and t9: "its own cards' shapes", never a blank or a grey block):
	// the panel with its headline, its line and its loans' ends, then the five cards under it (MA-477). They are the page's
	// own boxes, from its own styles, with a shape in each line's height, so the page does not move as it lands. A title is
	// its words where it is the same in every view; figures, names and rows are shapes. The shapes breathe at most three
	// times (.mp-skel). Hidden from a screen reader, which hears the page's one "Reading" line.
	const four = [0, 1, 2, 3];
	const five = [0, 1, 2, 3, 4];
</script>

{#snippet shape(width: string)}<i class="mp-skel hm-sk {width}"></i>{/snippet}

{#snippet head(title: string | undefined, sub: string, more?: string)}
	<div class="hm-head">
		<span class="mp-hl">
			{#if title}{title}{:else}{@render shape('w-28')}{/if}
		</span>
		<span class="hm-on">{@render shape('w-14')}</span>
	</div>
	<!-- the loans' line is two on a narrow phone, so its second shape wraps where the words do -->
	<div class="hm-sub">
		<span>
			{@render shape(sub)}
			{#if more}{@render shape(more)}{/if}
		</span>
	</div>
{/snippet}

<section class="mp-hero hm-panel" aria-hidden="true">
	<div class="hm-pan">
		<div class="hm-lead">
			<div>
				<div class="hm-title"><span class="mp-w6">Total wealth</span></div>
				<div class="hm-big" style="--n: 8">{@render shape('w-56')}</div>
				<div class="hm-ccy">
					{#each [0, 1, 2] as n (n)}
						<span class="hm-sk-ccy">{@render shape('w-16')}{@render shape('w-20')}</span>
					{/each}
				</div>
			</div>
			<div class="hm-split">
				<div>{@render shape('w-20')}{@render shape('w-20')}</div>
				<span class="hm-sk-two mp-skel"></span>
			</div>
			<dl class="hm-stats">
				{#each ['Ready to spend', 'At maturity', 'Still to come'] as stat (stat)}
					<div>
						<dt>{stat}<small>{@render shape('w-32')}</small></dt>
						<dd>{@render shape('w-20')}</dd>
					</div>
				{/each}
			</dl>
		</div>
		<div class="hm-owed">
			<div class="hm-ctl"><span class="hm-sk-now">{@render shape('w-24')}</span></div>
			<dl class="hm-figs">
				{#each ['Owed', 'Net worth'] as figure (figure)}
					<div style="--n: 8">
						<dt>{figure}</dt>
						<dd style="--n: 8">{@render shape('w-28')}</dd>
					</div>
				{/each}
			</dl>
			<div class="hm-plot"><span class="hm-sk-line mp-skel"></span></div>
			<div class="hm-axis">{@render shape('w-10')}</div>
			<div class="hm-ends">
				{#each four as n (n)}<span class="hm-sk-end">{@render shape('w-14')}{@render shape('w-12')}</span>{/each}
			</div>
			<div class="hm-foot"><p class="hm-sk-foot">{@render shape('w-40')}</p></div>
		</div>
	</div>
</section>

<div class="hm-cards" aria-hidden="true">
	<div class="hm-grid">
		<section class="mp-card hm-c hm-loans">
			{@render head('What is left on each loan', 'w-56', 'w-20')}
			<div class="hm-rows">
				{#each five as n (n)}
					<div class="hm-loan">
						<span class="hm-n">{@render shape('w-28')}</span>
						<span class="hm-v">{@render shape('w-20')}</span>
						<span class="hm-bar thin"><i class="hm-sk-bar"></i></span>
						<span class="hm-s">{@render shape('w-24')}</span>
						<span class="hm-e"><span class="hm-date">{@render shape('w-24')}</span></span>
					</div>
				{/each}
			</div>
		</section>
		<section class="mp-card hm-c hm-pay">
			<div class="hm-head">
				<span class="mp-hl">Paying out next</span>
				<span class="hm-on">{@render shape('w-14')}</span>
			</div>
			<div class="hm-sum">
				<span class="hm-fig">{@render shape('w-28')}</span>
				<span class="hm-say one">{@render shape('w-32')}</span>
			</div>
			<div class="hm-strip"><span class="hm-sk-strip mp-skel"></span></div>
			<div class="hm-days">
				{#each five as n (n)}
					<div class="hm-day">
						<i class="hm-sk-leaf mp-skel"></i>
						<div class="hm-body">
							<div class="hm-row">
								<span class="hm-place">{@render shape('w-28')}</span>
								<span class="hm-gets" style="--fs: 17px">{@render shape('w-16')}</span>
								<span class="hm-s">{@render shape('w-20')}</span>
								<span class="hm-wait">{@render shape('w-16')}</span>
							</div>
						</div>
					</div>
				{/each}
			</div>
		</section>
		<section class="mp-card hm-c hm-own">
			{@render head(undefined, 'w-40')}
			<div class="hm-ring">
				<svg viewBox="0 0 120 120"><circle class="hm-sk-ring" cx="60" cy="60" r="49" /></svg>
			</div>
			<div class="hm-list">
				{#each five as n (n)}
					<div class="hm-kr hm-sk-row">
						<i class="hm-sw mp-skel"></i>
						<span class="hm-n">{@render shape('w-24')}</span>
						<span class="hm-v">{@render shape('w-16')}</span>
						<span class="hm-pc">{@render shape('w-8')}</span>
					</div>
				{/each}
			</div>
		</section>
		<section class="mp-card hm-c hm-who">
			{@render head(undefined, 'w-48')}
			<div class="hm-list">
				{#each ['By member', 'By country'] as group, g (group)}
					<span class="hm-g">{@render shape('w-20')}</span>
					{#each g === 0 ? [0, 1, 2] : [0, 1] as n (n)}
						<div class="hm-wr hm-sk-row">
							<span class="hm-n">{@render shape('w-16')}</span>
							<span class="hm-v">{@render shape('w-16')}</span>
							<span class="hm-bar"><i class="hm-sk-bar hm-sk-fill"></i></span>
							<span class="hm-pc">{@render shape('w-8')}</span>
						</div>
					{/each}
				{/each}
			</div>
		</section>
		<section class="mp-card hm-c hm-top">
			{@render head('Largest', 'w-28')}
			<div class="hm-list">
				{#each [...five, 5, 6] as n (n)}
					<div class="hm-rec">
						<i class="hm-sw mp-skel"></i>
						<span class="hm-n"><span>{@render shape('w-28')}</span><small>{@render shape('w-16')}</small></span>
						<span class="hm-v">{@render shape('w-16')}</span>
					</div>
				{/each}
			</div>
		</section>
	</div>
</div>

<style>
	/* a shape stands inside its line, shorter than its letters, so the line keeps its own height */
	.hm-sk {
		display: inline-block;
		height: 0.72em;
		max-width: 100%;
		border-radius: 6px;
		vertical-align: middle;
	}
	/* the page's buttons, as boxes with nothing to press */
	.hm-sk-ccy,
	.hm-sk-end {
		display: flex;
		min-width: 0;
		min-height: 45px;
		flex-direction: column;
		justify-content: center;
		gap: 6px;
		padding: 4px 8px;
		border-radius: 12px;
		font-size: 15px;
	}
	.hm-sk-ccy {
		background: var(--mp-hero-2);
	}
	.hm-sk-end {
		min-height: 44px;
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--mp-hero-ink-2) 45%, transparent);
	}
	.hm-sk-now {
		padding: 0 8px;
	}
	.hm-sk-two {
		display: block;
		height: 12px;
		border-radius: 6px;
	}
	/* the line's place, at the height of what is owed today */
	.hm-sk-line {
		position: absolute;
		inset: 12% 0 auto;
		height: 3px;
		border-radius: 999px;
	}
	.hm-sk-foot {
		min-height: 36px;
		justify-content: center;
	}
	.hm-sk-strip {
		flex: 1;
		border-radius: 4px;
	}
	.hm-sk-leaf {
		width: 54px;
		height: 61px;
		margin-block: 2px 1px; /* a leaf's own room is 64 px */
		border-radius: 10px;
		justify-self: center;
	}
	.hm-sk-ring {
		fill: none;
		stroke: var(--mp-track);
		stroke-width: 20;
	}
	.hm-sk-row {
		cursor: default;
	}
	/* a bar's own colour is a figure's; a shape has none */
	.hm-bar .hm-sk-bar.hm-sk-bar {
		background: var(--mp-skel-fill);
	}
	.hm-sk-fill {
		transform: translateX(-40%);
	}
	@container hm-panel (min-width: 820px) {
		.hm-sk-ccy {
			min-height: 56px;
		}
	}
	@container hm-panel (max-width: 345px) {
		.hm-sk-foot {
			min-height: 72px;
		}
	}
</style>
