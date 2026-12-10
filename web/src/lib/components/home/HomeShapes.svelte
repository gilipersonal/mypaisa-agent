<script lang="ts">
	// Home while its first screen is read (MA-390 1c, t2 and t9: "its own cards' shapes", never a blank or a grey block):
	// the hero (its line of words, the figure, what moved it and the rate), What moved net worth with its four parts,
	// Where the saving went with its three, and What we own and owe with its ring's tracks and its two lists. Each card's
	// title is its words; only figures, names and rows are shapes. The shapes breathe at most three times
	// (.mp-skel), and stand at the cards' own heights, so the reveal does not move the page. Hidden from a screen
	// reader, which hears the page's one "Reading" line.
	import OwnOweShape from './charts/OwnOweShape.svelte';
	import './charts/charts.css';
	import './cards/cards.css';
</script>

<section class="mp-hero hero" aria-hidden="true">
	<i class="mp-skel skl skl-over w-40"></i>
	<i class="mp-skel skl skl-hero w-72"></i>
	<div class="hsub">
		<i class="mp-skel skl skl-sub w-20"></i>
		<i class="mp-skel skl skl-sub w-80"></i>
	</div>
	<div class="rate"><i class="mp-skel skl skl-foot w-96"></i></div>
</section>

<div class="mp-cols" aria-hidden="true">
	<div class="mp-col">
		<section class="mp-card cpad gcard">
			<div class="ctl">
				<span class="mp-hl">What moved net worth</span>
				<i class="mp-skel skl skl-foot w-36"></i>
			</div>
			<div class="g-head">
				<i class="mp-skel skl skl-big w-32"></i>
				<i class="mp-skel skl skl-sub w-11/12"></i>
			</div>
			<div class="gp">
				{#each ['w-4/5', 'w-3/5', 'w-2/5', 'w-1/5'] as bar (bar)}
					<div class="gp-row">
						<span class="gp-n">
							<i class="mp-skel skl skl-sub w-20"></i>
							<i class="mp-skel skl skl-foot w-11/12"></i>
							<i class="mp-skel skl skl-foot w-1/2"></i>
						</span>
						<span class="gp-bar"><i class="mp-skel skl h-full {bar}"></i></span>
						<span class="rv">
							<i class="mp-skel skl skl-sub w-16"></i>
							<i class="mp-skel skl skl-foot w-10"></i>
						</span>
						<span></span>
					</div>
				{/each}
			</div>
			<div class="g-zero">
				<i class="mp-skel skl skl-foot w-4/5"></i>
			</div>
			<div class="gp-tot">
				<span class="g-totn">
					<span class="mp-hl">Net change</span>
					<i class="mp-skel skl skl-foot w-32"></i>
				</span>
				<i class="mp-skel skl skl-big w-24"></i>
			</div>
		</section>
	</div>
	<div class="mp-col">
		<section class="mp-card cpad gcard">
			<div class="ctl">
				<span class="mp-hl">Where the saving went</span>
				<i class="mp-skel skl skl-foot w-40"></i>
			</div>
			<div class="gs">
				{#each [0, 1, 2] as n (n)}
					<div class="gs-row">
						<div class="gs-top">
							<span class="gs-n">
								<i class="mp-skel skl skl-sub w-24"></i>
								<i class="mp-skel skl skl-foot w-3/4"></i>
							</span>
							<span class="rv">
								<i class="mp-skel skl skl-sub w-16"></i>
								<i class="mp-skel skl skl-foot w-8"></i>
							</span>
						</div>
						<i class="mp-skel skl skl-bar w-full"></i>
					</div>
				{/each}
			</div>
			<div class="gs-note">
				<span class="flex w-full flex-col">
					<i class="mp-skel skl skl-foot w-full"></i>
					<i class="mp-skel skl skl-foot w-4/5"></i>
					<i class="mp-skel skl skl-foot w-1/3"></i>
				</span>
			</div>
		</section>
	</div>
</div>

<div class="mp-cols one" aria-hidden="true">
	<div class="mp-col">
		<section class="mp-card cpad hc-band">
			<div class="ctl">
				<span class="mp-hl">What we own and owe</span>
				<i class="mp-skel hc-sk hc-sk-h"></i>
			</div>
			<OwnOweShape />
		</section>
	</div>
</div>
