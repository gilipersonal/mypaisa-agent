<script lang="ts">
	// The sign-in page (MA-185, option 1b "The navy door", picked 25 Nov 2026; round 2 picked 14 Dec 2026), signing in for
	// real through the api (auth-design §3.1, §3.4): Google's own button with a nonce from the api, and a passkey on a
	// browser that has them; then the passkey offer, once per browser after a first Google sign-in here, or the page the
	// member was on (b1), else Home. Each moment comes from the api's answer (./door.ts); a cancelled Google window or
	// passkey sheet leaves the page as it was. Apple's button is hidden until MA-162 (OQ-4).
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { authConfig, googleNonce, signInWithGoogle, type MemberOut } from '#lib/auth/client.ts';
	import { GoogleButton, googleTheme, loadGoogle } from '#lib/auth/google.ts';
	import { addPasskey, browserPasskeys, isCancel, signInWithPasskey } from '#lib/auth/passkey.ts';
	import { appSession, type Way } from '#lib/auth/session.ts';
	import { systemDark } from '#lib/components/shell/appearance.ts';
	import { curtain } from '#lib/components/shell/curtain.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Door from './Door.svelte';
	import {
		backLabel,
		doorWords,
		momentOfOut,
		momentOfRefusal,
		navyOf,
		takesFocus,
		waysLive,
		type Moment
	} from './door.ts';
	import Notice from './Notice.svelte';
	import PasskeyOffer from './PasskeyOffer.svelte';
	import Ways from './Ways.svelte';

	const session = appSession();
	// The page opens on why the app sent it here: nothing, a session that ended (b1), a paused member, or no answer.
	let moment = $state<Moment>(momentOfOut(session.takeNotice()));
	let busy = $state<Way | undefined>();
	/** The way whose sign-in MyPaisa did not answer. */
	let failedWay = $state<Way | undefined>();
	let signedInWith = $state<Way>('google');
	let online = $state(true);
	/** Signing in could not be set up (the api's config, a nonce, or Google's script): no answer, before any way. */
	let trouble = $state(false);
	let googleOn = $state(true);
	let passkeyOn = $state(false);
	let drawn = $state(false);
	let adding = $state(false);
	let slot: HTMLElement | undefined = $state();
	let message: HTMLElement | undefined = $state();
	let me: MemberOut | undefined;
	let button: GoogleButton | undefined;

	/** With no connection the page says so, unless it is already further on. */
	const shown = $derived<Moment>(
		!online && (moment === 'ready' || moment === 'noanswer' || moment === 'refused') ? 'offline' : moment
	);
	const navy = $derived(navyOf(shown));
	const words = $derived(doorWords(shown, backLabel(session.returnTo())));

	onMount(() => {
		online = navigator.onLine;
		const on = () => (online = true);
		const off = () => (online = false);
		window.addEventListener('online', on);
		window.addEventListener('offline', off);
		if (takesFocus(moment)) message?.focus();
		if (moment !== 'paused') void start();
		return () => {
			window.removeEventListener('online', on);
			window.removeEventListener('offline', off);
			button?.stop();
		};
	});

	/** The ways this environment offers, then Google's button in its slot (§3.1 steps 1 to 3). */
	async function start() {
		passkeyOn = browserPasskeys.supported();
		try {
			const config = await authConfig(session.api);
			googleOn = config.providers.includes('google');
			passkeyOn = passkeyOn && config.providers.includes('passkey');
			await tick();
			const at = slot;
			if (!googleOn || !at) return;
			const google = await loadGoogle();
			let failed = false;
			button = new GoogleButton(google, {
				slot: at,
				clientId: config.googleClientId,
				nonce: () => googleNonce(session.api, 'google_sign_in'),
				onToken: (idToken: string) => void withGoogle(idToken),
				onFailure: () => {
					failed = true;
					trouble = true;
				},
				text: 'signin_with',
				theme: googleTheme(document.documentElement, systemDark() ?? false)
			});
			await button.start();
			drawn = !failed;
		} catch {
			trouble = true;
		}
	}

	async function refused(error: unknown, way: Way, before: Moment) {
		busy = undefined;
		failedWay = way;
		moment = isCancel(error) ? before : momentOfRefusal(error, way);
		await tick();
		if (takesFocus(moment)) message?.focus();
	}

	async function withGoogle(idToken: string) {
		if (!waysLive(shown) || busy) return;
		const before = moment;
		busy = 'google';
		moment = 'waiting';
		try {
			await signedIn('google', await signInWithGoogle(session.api, idToken));
		} catch (error) {
			await refused(error, 'google', before);
		}
	}

	async function withPasskey() {
		if (!waysLive(shown) || busy) return;
		const before = moment;
		busy = 'passkey';
		moment = 'waiting';
		try {
			await signedIn('passkey', await signInWithPasskey(session.api, browserPasskeys));
		} catch (error) {
			await refused(error, 'passkey', before);
		}
	}

	/** Signed in: the offer, once per browser after Google (and only where a passkey can be made), else on. */
	async function signedIn(way: Way, member: MemberOut) {
		me = member;
		button?.stop();
		session.signedIn();
		busy = undefined;
		trouble = false;
		if (way !== 'passkey' && passkeyOn && session.offerDue()) {
			session.markOffered();
			signedInWith = way;
			moment = 'passkey';
			await tick();
			return;
		}
		await onward();
	}

	async function add() {
		adding = true;
		try {
			await addPasskey(session.api, browserPasskeys);
		} catch (error) {
			// A cancelled sheet keeps the offer; anything else goes on, as the offer can be taken up later from You.
			if (isCancel(error)) {
				adding = false;
				return;
			}
		}
		adding = false;
		await onward();
	}

	/** The curtain falls over the sign-in page with a welcome, and lifts on the page once its figures are in (MA-390
	 * 1c, t7): the layout lifts it. The page is the one the member was on (b1), else Home. */
	async function onward() {
		const first = me?.name.trim().split(/\s+/)[0] ?? '';
		await curtain().fall(first ? `Welcome back, ${first}` : 'Welcome back', 'session');
		// The address kept is this app's own path (session.ts, appPath); resolve() takes only route ids.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(session.takeReturn());
	}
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
			<PasskeyOffer way={signedInWith} {adding} onadd={() => void add()} onlater={() => void onward()} />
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
				<Notice kind="noanswer" way={failedWay} />
			{:else if shown === 'refused'}
				<Notice kind="refused" />
			{:else if trouble}
				<Notice kind="noanswer" />
			{/if}
			<Ways
				verb="Sign in"
				google={googleOn}
				passkey={passkeyOn}
				{drawn}
				{busy}
				live={waysLive(shown)}
				bind:slot
				onpasskey={() => void withPasskey()}
			/>
			<p class="sr-only" role="status">{busy ? 'Signing in…' : ''}</p>
			{#if words.foot}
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
