<script lang="ts">
	// The navy panel Home leads with (MA-477, board Web v5 · Home 1a): the total wealth, and beside it, or under it on a
	// phone, what is owed each month, whose line is the page's one control.
	import { TestIDs } from '#lib/test-ids.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import Headline from './Headline.svelte';
	import OwedLine from './OwedLine.svelte';

	let { choice }: { choice: HomeChoice } = $props();
	/** The month kept by a finger or a key: it is there already, so nothing glides to it. */
	let landed = $state<number | undefined>();
	const still = $derived(choice.reading !== undefined || choice.at === landed);
</script>

<section
	class="mp-hero hm-panel"
	class:hm-still={still}
	aria-label="Total wealth, what is owed and net worth"
	data-testid={TestIDs.homeHero}
>
	<div class="hm-pan">
		<Headline {choice} />
		<OwedLine {choice} {still} bind:landed />
	</div>
</section>
