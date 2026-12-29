<script lang="ts">
	// The range's place while its records are read (MA-496): the same sky at the same size, with the total, its facts and the
	// card where they will stand, so nothing moves when they land. Hidden from a screen reader, which hears one line.
	import '#lib/styles/isles.css';
	import '#lib/styles/debts-page.css';
	import { CARD_FROM } from '#lib/components/sheets/drag.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';

	const width = new PageWidth();
	$effect(() => width.follow(document.getElementById('main')));
	const phone = $derived(width.width < CARD_FROM);
</script>

<div class="dr-stage dr-wait" class:phone aria-hidden="true">
	<div class="dr-tot">
		<div class="dr-big">
			<i class="mp-skel skl skl-sub w-28"></i>
			<i class="mp-skel skl dr-w-sum"></i>
		</div>
		<div class="dr-three">
			{#each [0, 1, 2] as n (n)}
				<div><i class="mp-skel skl skl-sub w-16"></i><i class="mp-skel skl skl-hl mt-1 w-20"></i></div>
			{/each}
		</div>
	</div>
	<div class="dr-w-land"></div>
	{#if !phone}
		<div class="dr-w-card">
			<i class="mp-skel skl skl-sub w-24"></i>
			<i class="mp-skel skl skl-hl mt-2 w-40"></i>
			<i class="mp-skel skl dr-w-sum mt-3"></i>
		</div>
	{/if}
</div>
<p class="sr-only" aria-live="polite">Reading the debts…</p>
