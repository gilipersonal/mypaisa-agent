<script lang="ts">
	// The islands' place while their records are read (MA-497): the same sky at the same size, with the total, its three
	// parts, the five and the card where they will stand, so nothing moves when they land. Hidden from a screen reader,
	// which hears the page's one "Reading" line.
	import '#lib/styles/isles.css';
	import '#lib/styles/isles-assets.css';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { CARD_FROM } from '#lib/components/sheets/drag.ts';

	const width = new PageWidth();
	$effect(() => width.follow(document.getElementById('main')));
	const phone = $derived(width.width < CARD_FROM);
</script>

<div class="asl-stage asl-wait" class:phone aria-hidden="true">
	<div class="asl-top">
		<div class="asl-tot">
			<i class="mp-skel skl skl-sub w-28"></i>
			<i class="mp-skel skl asl-w-sum"></i>
			<i class="mp-skel skl asl-w-reach"></i>
		</div>
		<div class="asl-pick asl-w-five">
			{#each [46, 30, 30, 26, 16] as size, i (i)}
				<span>
					<i class="mp-skel skl" style:width="{size}px" style:height="{size}px"></i><i class="mp-skel skl"></i>
				</span>
			{/each}
		</div>
	</div>
	{#if !phone}
		<div class="asl-w-card">
			<i class="mp-skel skl skl-hl w-24"></i>
			<i class="mp-skel skl asl-w-sum"></i>
			<div>
				{#each [0, 1, 2, 3] as n (n)}<i class="mp-skel skl"></i>{/each}
			</div>
		</div>
	{/if}
</div>
<p class="sr-only" aria-live="polite">Reading the records…</p>
