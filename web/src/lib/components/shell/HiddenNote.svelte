<script lang="ts">
	// What Show amounts answers a viewer (QA2-h6): the api never sends them an amount, so the eye can show none, and the
	// press says so, under the button, for a few seconds. The line is there from the first, empty, so that a screen reader
	// hears what is written in it. It is the shell's, for the eye is on every page.
	import { TestIDs } from '#lib/test-ids.ts';
	import { usePrivacy } from './privacy.svelte.ts';

	const privacy = usePrivacy();
	/** How long it stays, in ms, after the last press. */
	const STAYS = 5000;

	/** The last press it has answered. */
	let answered = $state(0);
	const says = $derived(privacy.forced && privacy.refused > answered);
	let at = $state({ top: 72, right: 16 });

	$effect(() => {
		const press = privacy.refused;
		if (!says) return;
		const eye = document.querySelector(`[data-testid="${TestIDs.headHide}"]`)?.getBoundingClientRect();
		if (eye) at = { top: eye.bottom + 8, right: Math.max(8, document.documentElement.clientWidth - eye.right) };
		const done = () => {
			answered = press;
		};
		const timer = setTimeout(done, STAYS);
		// it stands where the press was, so it goes when the page is moved from under it
		document.addEventListener('scroll', done, { capture: true, once: true, passive: true });
		return () => {
			clearTimeout(timer);
			document.removeEventListener('scroll', done, { capture: true });
		};
	});
</script>

<p class:mp-toast={says} role="status" style:top="{at.top}px" style:right="{at.right}px">
	{#if says}Amounts stay hidden for viewers.{/if}
</p>

<style>
	p {
		position: fixed;
		z-index: 30;
		margin: 0;
		pointer-events: none;
	}
</style>
