<script lang="ts">
	// The new-device message (§4.5; Members and invites 1a, Browser · You, a new sign-in, states): the first sign-in with
	// a way just added, on a browser the member has not used, asks whether it was them. No, sign it out signs that browser
	// out. Drawn as a what-if for Meera, in their chat and as a push; on You only behind `?state=newsignin`.
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import { newSignInAnswer, type NewSignIn } from '#lib/stub/you.ts';

	let { sign }: { sign: NewSignIn } = $props();

	let answer = $state<string | undefined>();
	let said: HTMLParagraphElement | undefined = $state();

	$effect(() => {
		if (answer) said?.focus();
	});
</script>

<section class="mp-card cpad" aria-labelledby="you-new">
	<div class="yrtx">
		<h2 id="you-new" class="mp-hl yh">New sign-in to MyPaisa</h2>
		<p class="mp-foot mp-ink2 ypp">{sign.where}</p>
	</div>
	<p class="mp-sub ypp">{sign.what}</p>
	{#if answer}
		<p bind:this={said} class="yok" tabindex="-1"><CircleCheck class="lc" aria-hidden="true" /><span>{answer}</span></p>
	{:else}
		<div class="yacts">
			<button
				type="button"
				class="mp-btn mp-btn-primary mp-btn-small"
				onclick={() => (answer = newSignInAnswer(sign, true))}
			>
				Yes, it was me
			</button>
			<button
				type="button"
				class="mp-btn mp-btn-tinted mp-btn-small"
				onclick={() => (answer = newSignInAnswer(sign, false))}
			>
				No, sign it out
			</button>
		</div>
	{/if}
</section>
