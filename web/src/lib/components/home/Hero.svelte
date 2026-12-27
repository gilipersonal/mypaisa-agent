<script lang="ts">
	// The empty Home's hero (MA-208; board 1a, with MA-358's head): words, never £0, and the rate with its day. A household
	// with a record has no such hero: its total, the count and the wash are Headline.svelte's (MA-477).
	import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Hero } from '#lib/wealth/overview.ts';

	let { hero }: { hero: Hero } = $props();
</script>

<section class="mp-hero hero" aria-label="Net worth" data-testid={TestIDs.homeHero}>
	<span class="mp-over mp-hero-2">{hero.over}</span>
	<span class="hempty">Nothing here yet</span>
	<span class="mp-sub mp-hero-2">{hero.line}</span>
	<div class="rate mp-foot mp-hero-2">
		<ArrowLeftRight class="lc lc-s" aria-hidden="true" /><span>{hero.rate}</span>
	</div>
</section>
