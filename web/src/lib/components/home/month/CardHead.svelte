<script lang="ts">
	// The head of each of Home's cards (MA-477): its title, the way on to its page, the line under it, and Show all while a
	// part of what is owned is picked. What pays out has a line of its own under the title, so it gives none (MA-481).
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		id,
		title,
		href,
		link,
		sub,
		onWhole
	}: {
		/** The title's id, which names the card. */
		id: string;
		title: string;
		href: string;
		link: string;
		sub?: Snippet;
		/** Lets go of the picked part; there is no button without it. */
		onWhole?: (() => void) | undefined;
	} = $props();

	let heading: HTMLHeadingElement | undefined = $state();
	function whole() {
		// The button goes with the pick: the focus goes to the card it was in, not to the top of the page.
		heading?.focus({ preventScroll: true });
		onWhole?.();
	}
</script>

<div class="hm-head">
	<h2 {id} class="mp-hl" tabindex="-1" bind:this={heading}>{title}</h2>
	<a class="hm-on" href={resolve(href)}><span>{link}</span><ChevronRight class="lc" aria-hidden="true" /></a>
</div>
{#if sub}
	<div class="hm-sub">
		<span>{@render sub()}</span>
		{#if onWhole}
			<button
				type="button"
				class="hm-whole"
				aria-label="Show all that is owned"
				data-testid={TestIDs.homeShowAll}
				onclick={whole}
			>
				Show all
			</button>
		{/if}
	</div>
{/if}
