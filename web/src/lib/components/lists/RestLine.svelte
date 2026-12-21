<script lang="ts">
	// The line under an opened group's first rows (MA-381, board Web v5 · Lists 1a): what the rest are and hold, "The
	// other 26 deposits · £66,753", so the figures still add up, and "Show all 34 deposits", the group's page of its
	// own. Shared by every list page; the caller resolves the address and brings the figure, hidden or not.
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let {
		text,
		figure,
		href,
		label,
		testid,
		rest
	}: {
		/** "The other 26 deposits", or nothing when every row is shown. */
		text?: string | undefined;
		/** What the rest hold: the caller's figure, hidden with the rest. */
		figure?: Snippet | undefined;
		/** The group's page of its own, resolved. */
		href: string;
		/** "Show all 34 deposits". */
		label: string;
		testid?: string | undefined;
		/** The rest line's own test id. */
		rest?: string | undefined;
	} = $props();
</script>

<div class="l5-more">
	{#if text}
		<span class="mp-foot mp-ink2" data-testid={rest}>
			{text}{#if figure}&nbsp;· {@render figure()}{/if}
		</span>
	{/if}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the href is resolved by the caller -->
	<a class="mp-btn mp-btn-tinted mp-btn-small l5-all" {href} data-testid={testid}>
		{label}<ChevronRight class="lc" aria-hidden="true" />
	</a>
</div>
