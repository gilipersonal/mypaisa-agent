<script lang="ts">
	// Home's sky while its figures are read (MA-497): the total, what is ours and owed, the sun's line, the five and the
	// card where they will stand, so nothing moves when they land. Hidden from a screen reader, which hears the page's one
	// "Reading" line.
	import '#lib/styles/isles.css';
	import '#lib/styles/isles-home.css';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { CARD_FROM } from '#lib/components/sheets/drag.ts';

	const width = new PageWidth();
	$effect(() => width.follow(document.getElementById('main')));
	const wide = $derived(width.width >= CARD_FROM);
</script>

{#snippet bars(n: number)}
	{#each { length: n } as _, i (i)}<i class="mp-skel skl"></i>{/each}
{/snippet}

<div class="hi-sky hi-wait" class:wide aria-hidden="true">
	<div class="hi-world"></div>
	<div class="hi-top">
		<div class="hi-w-sum">{@render bars(2)}</div>
		<div class="hi-w-two">{@render bars(2)}</div>
	</div>
	<div class="hi-w-line"><i class="mp-skel skl"></i></div>
	{#if wide}
		<div class="hi-w-dock">{@render bars(5)}</div>
		<div class="hi-w-card">{@render bars(8)}</div>
	{:else}
		<div class="hi-w-low">{@render bars(2)}</div>
	{/if}
</div>
