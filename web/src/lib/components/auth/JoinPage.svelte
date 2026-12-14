<script lang="ts">
	// The join page (MA-185, 1b "An invite link"; Web v4 · Real sign-in states f, "Join from /join#t=, no Apple"): the
	// invitation itself on the navy, the way in beside it, with the words MA-301 e 1a picked. Apple's button is hidden
	// until MA-162 (OQ-4), so Continue with Google stands alone. A used link says when it was used; an expired one reads as
	// the used one, with the time it ended (e); a link the owner cancelled says who cancelled it and when (MA-32). The
	// invite is still the stub's (#lib/auth/invite.ts): joining a household from an invite, which makes the member, is
	// MA-32's, with its own route. Until then Google's sign-in is on the sign-in page and the claim page alone, and
	// Continue with Google goes to the sign-in page (MA-426: MyPaisa's own button, by redirect).
	import { resolve } from '$app/paths';
	import { inviteOf } from '#lib/auth/invite.ts';
	import Door from './Door.svelte';
	import { navyOf } from './door.ts';

	let { token }: { token: string } = $props();

	const link = $derived(inviteOf(token));
	const navy = $derived(link.kind === 'open' ? navyOf('invite') : navyOf(link.kind));
	const title = $derived(
		link.kind === 'open' ? `Join the ${link.invite.household} household` : 'This invite can’t be used'
	);
</script>

<svelte:head><title>{title} · MyPaisa</title></svelte:head>

<Door {navy} invite={link.invite}>
	{#if link.kind === 'open'}
		<!-- The invitation on the navy is the page's h1; this half is its way in. -->
		<h2 class="door-h">Join the household</h2>
		<div class="door-ways">
			<a class="mp-btn door-way door-google" href={resolve('/sign-in')}>
				<!-- Google's own G, in Google's own colours (decision.md, default 4) -->
				<svg class="ggl" viewBox="0 0 48 48" aria-hidden="true">
					<path
						fill="#EA4335"
						d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
					></path><path
						fill="#4285F4"
						d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
					></path><path
						fill="#FBBC05"
						d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
					></path><path
						fill="#34A853"
						d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
					></path>
				</svg>Continue with Google
			</a>
		</div>
		<p class="door-p mp-foot mp-ink2">
			This link works once, until {link.invite.until}. After you join you can add a passkey for this browser.
		</p>
		<div class="door-linkrow">
			<a class="mp-link" href={resolve('/sign-in')}>Already in the household? Sign in</a>
		</div>
	{:else}
		{#if link.kind === 'used'}
			<h1 class="door-h">This invite has been used</h1>
			<p class="door-p mp-body mp-ink2">Each invite works once. This one was used on {link.usedAt}.</p>
		{:else if link.kind === 'cancelled'}
			<h1 class="door-h">This invite was cancelled</h1>
			<p class="door-p mp-body mp-ink2">
				{link.invite.from} cancelled this invite on {link.cancelledAt}, so it no longer works.
			</p>
		{:else}
			<h1 class="door-h">This invite has expired</h1>
			<p class="door-p mp-body mp-ink2">Each invite lasts 24 hours. This one ended on {link.endedAt}.</p>
		{/if}
		<p class="door-p mp-sub mp-ink2">
			If you are in the {link.invite.household} household, sign in. If you need to join, ask {link.invite.from} for a new
			link: he makes it in the Admin center, and it lasts 24 hours.
		</p>
		<a class="mp-btn mp-btn-primary door-way" href={resolve('/sign-in')}>Sign in</a>
	{/if}
</Door>
