<script lang="ts">
	// The sign-in page (MA-185, option 1b "The navy door", picked 25 Nov 2026; round 2 picked 14 Dec 2026), signing in for
	// real through the api (auth-design §3.1, §3.4): MyPaisa's own Google button, which goes to Google's sign-in page with
	// a nonce from the api and back (MA-426, #lib/auth/google.ts), and a passkey on a browser that has them; then the
	// passkey offer, once per browser after a first Google sign-in here, or the page the member was on (b1), else Home.
	// Each moment comes from the api's answer (./door.ts); a cancel at Google's page or a cancelled passkey sheet leaves
	// the page as it was. Apple's button is hidden until MA-162 (OQ-4). MA-435 (1c, the hand-off): the press brings the
	// curtain over at once and the mark's dot runs to Google's G; back from Google the curtain is already down with the
	// dot coming home, and stays down to Home; a refusal, a cancel at Google, a nonce that fails and the Back button
	// release it onto this page as it should be (./handoff.ts). The moments and what moves them are ./sign-in.svelte.ts,
	// so a test brings the page back from Google to each outcome and renders it as it ends (MA-435's security read, F4).
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { goToGoogle, takeGoogleReturn } from '#lib/auth/google.ts';
	import { browserPasskeys } from '#lib/auth/passkey.ts';
	import { appSession } from '#lib/auth/session.ts';
	import { curtain } from '#lib/components/shell/curtain.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Door from './Door.svelte';
	import { backLabel, doorWords, navyOf, UNREACHED_LINE, waysLive } from './door.ts';
	import Notice from './Notice.svelte';
	import PasskeyOffer from './PasskeyOffer.svelte';
	import { SignInFlow } from './sign-in.svelte.ts';
	import Ways from './Ways.svelte';

	/** The page's moments and what moves them (./sign-in.svelte.ts); a test passes its own, brought to an outcome. */
	let { flow }: { flow?: SignInFlow } = $props();
	let message: HTMLElement | undefined = $state();
	// Back from Google's sign-in page (MA-426): the ID token Google sent, handed over in memory by /auth/google, or the
	// refusal of a return that did not hold. Taken once, as the page opens.
	// svelte-ignore state_referenced_locally
	const door =
		flow ??
		new SignInFlow({
			session: appSession(),
			returned: takeGoogleReturn(),
			shade: curtain,
			passkeys: browserPasskeys,
			toGoogle: (go) => goToGoogle(go),
			// The address kept is this app's own path (session.ts, appPath); resolve() takes only route ids.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto: (path) => goto(path),
			tick,
			focus: () => message?.focus()
		});

	const shown = $derived(door.shown);
	const navy = $derived(navyOf(shown));
	const words = $derived(doorWords(shown, backLabel(door.returnTo)));

	onMount(() => {
		const on = () => (door.online = true);
		const off = () => (door.online = false);
		// Back from Google's page by the browser's Back button, with the page restored as it was left: busy no more.
		const restored = (event: PageTransitionEvent) => {
			door.restored(event.persisted);
		};
		window.addEventListener('online', on);
		window.addEventListener('offline', off);
		window.addEventListener('pageshow', restored);
		void door.open(navigator.onLine);
		return () => {
			window.removeEventListener('online', on);
			window.removeEventListener('offline', off);
			window.removeEventListener('pageshow', restored);
		};
	});
</script>

<svelte:head><title>Sign in · MyPaisa</title></svelte:head>

<!-- The page's root for tests (MA-304): `display: contents`, so the door lays out as if it were not there. -->
<div class="contents" data-testid={TestIDs.signInView}>
	<Door {navy}>
		{#if shown === 'paused'}
			<p bind:this={message} class="door-line" role="alert" tabindex="-1">
				The household’s owner has paused your access to MyPaisa.
			</p>
		{:else if shown === 'passkey'}
			<PasskeyOffer
				way={door.signedInWith}
				adding={door.adding}
				onadd={() => void door.add()}
				onlater={() => void door.onward()}
			/>
		{:else}
			<h1
				bind:this={message}
				class="door-h"
				class:sm={words.small}
				role={words.alert ? 'alert' : undefined}
				tabindex="-1"
			>
				{words.heading}
			</h1>
			<p class="door-p mp-body mp-ink2">{words.body}</p>
			{#if shown === 'offline'}
				<Notice kind="offline" />
			{:else if shown === 'noanswer'}
				<Notice kind="noanswer" way={door.failedWay} />
			{:else if shown === 'refused'}
				<Notice kind="refused" />
			{:else if door.trouble}
				<Notice kind="noanswer" />
			{/if}
			<Ways
				verb="Sign in"
				google={door.googleOn}
				passkey={door.passkeyOn}
				busy={door.busy}
				busyLabel={door.busyWords}
				live={waysLive(shown)}
				ongoogle={() => void door.pressGoogle()}
				onpasskey={() => void door.withPasskey()}
			/>
			<p class="sr-only" role="status">{door.busy ? door.busyWords : ''}</p>
			{#if door.unreached && (shown === 'noanswer' || shown === 'offline')}
				<p class="door-p mp-foot mp-ink2">{UNREACHED_LINE}</p>
			{:else if words.foot}
				<p class="door-p mp-foot mp-ink2">{words.foot}</p>
			{/if}
			{#if words.hair}
				<div class="door-hair">
					<p class="door-p mp-foot mp-ink2">{words.hair}</p>
				</div>
			{/if}
		{/if}
	</Door>
</div>
