<script lang="ts">
	// The household is paused (MA-35, b1; board Web v4 · Chat basics, paused by the owner and paused on Home): a banner
	// under the page's head, on every page that has one, until it is resumed. Any admin may resume it from here; a
	// member who is not an admin reads who paused it, with no Resume. Its status region stays when the banner leaves,
	// so the resume is heard. Under 600 px its Resume is tinted (basics.css), as the phone's banner draws it.
	import CirclePause from '@lucide/svelte/icons/circle-pause';
	import CirclePlay from '@lucide/svelte/icons/circle-play';
	import { TestIDs } from '#lib/test-ids.ts';
	import { bannerWords, usePause } from './pause.svelte.ts';
	import '#lib/styles/basics.css';

	const pause = usePause();
	const words = $derived(pause?.flag ? bannerWords(pause.flag, undefined, pause.clock) : undefined);
</script>

{#if pause}
	<p class="sr-only" role="status">{pause.status(words ? `${words.title}. ${words.text}` : undefined)}</p>
{/if}
{#if pause && words}
	<div class="pgb" data-testid={TestIDs.pauseBanner}>
		<CirclePause class="pz-i" aria-hidden="true" />
		<span class="pgb-t"><b>{words.title}</b><span>{words.text}</span></span>
		{#if pause.admin}
			<button
				type="button"
				class="mp-btn mp-btn-primary mp-btn-small"
				data-testid={TestIDs.pauseBannerResume}
				onclick={() => {
					pause.resume('page');
				}}
			>
				<CirclePlay class="lc" aria-hidden="true" />Resume
			</button>
		{/if}
	</div>
{/if}
