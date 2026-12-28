<script lang="ts">
	// "All 43" on a tile round a graph (MA-489): what it shows a few of, whole, over the page. `body` is a list the page
	// already has, set under a title of its own.
	import type { Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import Popup from '#lib/components/lists/Popup.svelte';
	import { TestIDs } from '#lib/test-ids.ts';

	let { label, title, body }: { label: string; title: string; body: Snippet } = $props();
</script>

<Popup {label} {title} testid={TestIDs.longListOpen}>
	{#snippet children(shut)}
		<div class="hx adp">
			<div class="hl">
				<div class="hh">
					<h2 class="m-0">{title}</h2>
					<button
						type="button"
						class="iconbtn rnd"
						aria-label="Close"
						data-testid={TestIDs.longListClose}
						onclick={shut}
					>
						<X class="lc" aria-hidden="true" />
					</button>
				</div>
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (a list that scrolls is reached and scrolled by the keyboard) -->
				<div class="hs" tabindex="0" role="region" aria-label={title}>
					<div class="hrows">{@render body()}</div>
				</div>
			</div>
		</div>
	{/snippet}
</Popup>
