<script lang="ts">
	// The navy panel Home leads with (MA-477, board Web v5 · Home 1a): the total wealth, and beside it, or under it on a
	// phone, what is owed each month, whose line is the page's one control. Escape puts back whatever has been sent out of its
	// place on the page (MA-484), and another month or Hide amounts puts it back too.
	import { untrack } from 'svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { outOf } from './cards-out.svelte.ts';
	import type { HomeChoice } from './choice.svelte.ts';
	import Headline from './Headline.svelte';
	import OwedLine from './OwedLine.svelte';

	let { choice }: { choice: HomeChoice } = $props();
	/** The month kept by a finger or a key: it is there already, so nothing glides to it. */
	let landed = $state<number | undefined>();
	const still = $derived(choice.reading !== undefined || choice.at === landed);

	const privacy = usePrivacy();
	const out = $derived(outOf(choice));
	$effect(() => {
		const [now, at, hidden] = [out, choice.at, privacy.on];
		untrack(() => {
			now.moved(at, hidden);
		});
	});
	function key(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented) return;
		// an open list, menu or the chat over the page takes its own Escape
		if (e.target instanceof Element && e.target.closest('dialog, [role="dialog"], [role="menu"]')) return;
		if (out.back()) e.preventDefault();
	}
	const heard = $derived.by(() => {
		if (!out.pressed) return '';
		if (out.what === undefined) return 'Back in one bar';
		return out.what === 'ours' ? 'What is not owed, on its own' : 'What is owed, on its loans';
	});
</script>

<svelte:window onkeydown={key} />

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
	<p class="sr-only" role="status">{heard}</p>
</section>
