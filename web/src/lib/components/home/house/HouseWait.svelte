<script lang="ts">
	// Home's sky while its figures are read (MA-504): the total, the cards and the months where they will stand, so nothing
	// moves when they land. Hidden from a screen reader, which hears the page's one "Reading" line.
	import '#lib/styles/home-house.css';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { CARD_FROM } from '#lib/components/sheets/drag.ts';
	import { measured } from '#lib/components/through/sizes.ts';
	import { sizeFor } from './boards.ts';

	const width = new PageWidth();
	$effect(() => width.follow(document.getElementById('main')));
	let home: HTMLElement | undefined = $state();
	let across = $state(0);
	$effect(() =>
		measured([home], () => {
			across = home?.clientWidth ?? 0;
		})
	);
	const size = $derived(sizeFor(width.width < CARD_FROM, across || width.width - 64));
</script>

{#snippet bars(n: number)}
	{#each { length: n } as _, i (i)}<i class="mp-skel skl"></i>{/each}
{/snippet}

<div class="hh-home hh-wait" data-size={size} aria-hidden="true" bind:this={home}>
	<div class="hh-stage">
		<div class="hh-top">{@render bars(2)}</div>
		<div class="hh-sight"></div>
		{#if size === 'low'}
			<div class="hh-w-low">{@render bars(3)}</div>
		{:else}
			{#if size !== 'slim'}
				<div class="hh-cards">
					<div class="hh-co">{@render bars(2)}</div>
					{#if size === 'full'}<div class="hh-co">{@render bars(3)}</div>{/if}
				</div>
			{/if}
			<div class="hh-time"><div class="hh-w-line">{@render bars(1)}</div></div>
		{/if}
	</div>
</div>
