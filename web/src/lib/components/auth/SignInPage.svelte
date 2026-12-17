<script lang="ts">
	// The sign-in page (MA-185, option 1b "The navy door", picked 25 Nov 2026; round 2 picked 14 Dec 2026), signing in for
	// real through the api (auth-design §3.1, §3.4): MyPaisa's own Google button, which goes to Google's sign-in page with
	// a nonce from the api and back (MA-426, #lib/auth/google.ts), and a passkey on a browser that has them; then the
	// passkey offer, once per browser after a first Google sign-in here, or the page the member was on (b1), else Home.
	// Each moment comes from the api's answer (./door.ts); a cancel at Google's page or a cancelled passkey sheet leaves
	// the page as it was. Apple's button is hidden until MA-162 (OQ-4). MA-435 (1c, the hand-off): the press brings the
	// curtain over at once and the mark's dot runs to Google's G; back from Google the curtain is already down with the
	// dot coming home, and stays down to Home; a refusal, a cancel at Google, a nonce that fails and the Back button
	// release it onto this page as it should be (./handoff.ts).
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { authConfig, googleNonce, signInWithGoogle, type AuthConfig, type MemberOut } from '#lib/auth/client.ts';
	import { goToGoogle, takeGoogleReturn } from '#lib/auth/google.ts';
	import { addPasskey, browserPasskeys, isCancel, signInWithPasskey } from '#lib/auth/passkey.ts';
	import { appSession, type Way } from '#lib/auth/session.ts';
	import { curtain } from '#lib/components/shell/curtain.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Door from './Door.svelte';
	import { CHECKING_BUSY, GOING_BUSY, handToGoogle } from './handoff.ts';
	import {
		backLabel,
		doorWords,
		momentOfOut,
		momentOfRefusal,
		momentOfReturn,
		navyOf,
		takesFocus,
		UNREACHED_LINE,
		waysLive,
		type Moment
	} from './door.ts';
	import Notice from './Notice.svelte';
	import PasskeyOffer from './PasskeyOffer.svelte';
	import Ways from './Ways.svelte';

	const session = appSession();
	// Back from Google's sign-in page (MA-426): the ID token Google sent, handed over in memory by /auth/google, or the
	// refusal of a return that did not hold. Taken once, as the page opens.
	const returned = takeGoogleReturn();
	// The page opens on why the app sent it here: nothing, a session that ended (b1), a paused member, or no answer; or,
	// back from Google, signing in with its token, or the refusal.
	const notice = session.takeNotice();
	const opening = momentOfReturn(momentOfOut(notice), returned);
	/** A sign-out the api never heard (MA-432 a2): said under the ways in, in place of the usual foot. */
	const unreached = notice === 'unreached';
	const idToken = opening === 'waiting' && returned?.kind === 'token' ? returned.idToken : undefined;
	let moment = $state<Moment>(opening);
	let busy = $state<Way | undefined>(idToken ? 'google' : undefined);
	/** What the pressed way says while it is busy: going to Google, checking Google's answer, or signing in. */
	let busyWords = $state(idToken ? CHECKING_BUSY : 'Signing in…');
	/** The way whose sign-in MyPaisa did not answer. */
	let failedWay = $state<Way | undefined>();
	let signedInWith = $state<Way>('google');
	let online = $state(true);
	/** Signing in could not be set up (the api's config or a nonce): no answer, before any way. */
	let trouble = $state(false);
	let googleOn = $state(true);
	let passkeyOn = $state(false);
	let adding = $state(false);
	let message: HTMLElement | undefined = $state();
	let me: MemberOut | undefined;
	let config: AuthConfig | undefined;
	let setup: Promise<void> = Promise.resolve();
	/** The moment the page left for Google's page from, to come back to if the browser restores it as it was. */
	let leftFrom: Moment | undefined;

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
		// Back from Google's page by the browser's Back button, with the page restored as it was left: busy no more.
		const restored = (event: PageTransitionEvent) => {
			if (!event.persisted || leftFrom === undefined) return;
			moment = leftFrom;
			busy = undefined;
			leftFrom = undefined;
			void curtain().release();
		};
		window.addEventListener('online', on);
		window.addEventListener('offline', off);
		window.addEventListener('pageshow', restored);
		if (takesFocus(moment)) message?.focus();
		// Back from Google with nothing to check (a cancel, a return that did not hold, a paused member): the hand-off the
		// cover painted lifts onto this page as it opened.
		if (!idToken) void curtain().release();
		if (moment !== 'paused') {
			setup = start();
			if (idToken) void setup.then(() => withGoogle(idToken));
		}
		return () => {
			window.removeEventListener('online', on);
			window.removeEventListener('offline', off);
			window.removeEventListener('pageshow', restored);
		};
	});

	/** The ways this environment offers (§3.1 step 1). */
	async function start() {
		passkeyOn = browserPasskeys.supported();
		await readConfig();
	}

	async function readConfig(): Promise<AuthConfig | undefined> {
		try {
			config = await authConfig(session.api);
			googleOn = config.providers.includes('google');
			passkeyOn = browserPasskeys.supported() && config.providers.includes('passkey');
			return config;
		} catch {
			trouble = true;
			return undefined;
		}
	}

	/** Google's button (§3.1 steps 2 and 3): the hand-off comes over at once (1c) while the api's nonce is fetched, then
	 * Google's sign-in page. A nonce, or the ways themselves, that cannot be had says MyPaisa did not answer, and the
	 * curtain lifts onto the page as it was. */
	async function pressGoogle() {
		if (!waysLive(shown) || busy) return;
		const before = moment;
		busy = 'google';
		busyWords = GOING_BUSY;
		moment = 'waiting';
		trouble = false;
		const going = await handToGoogle(
			curtain(),
			async () => {
				await setup;
				const c = config ?? (await readConfig());
				if (!c) throw new Error('MyPaisa’s ways in could not be read');
				await goToGoogle({
					purpose: 'google_sign_in',
					clientId: c.googleClientId,
					nonce: () => googleNonce(session.api, 'google_sign_in'),
					back: `${location.pathname}${location.search}`
				});
			},
			() => {
				busy = undefined;
				moment = before;
				trouble = true;
			}
		);
		if (going) leftFrom = before;
	}

	async function refused(error: unknown, way: Way, before: Moment) {
		busy = undefined;
		failedWay = way;
		moment = isCancel(error) ? before : momentOfRefusal(error, way);
		await tick();
		if (takesFocus(moment)) message?.focus();
		// back from Google, the hand-off stops and the curtain fades onto the refusal, both ways live (1c)
		await curtain().release();
	}

	/** Google's ID token, back from its page, to the api (§3.1 step 4); the page opened busy with it. */
	async function withGoogle(token: string) {
		try {
			await signedIn('google', await signInWithGoogle(session.api, token));
		} catch (error) {
			await refused(error, 'google', 'ready');
		}
	}

	async function withPasskey() {
		if (!waysLive(shown) || busy) return;
		const before = moment;
		busy = 'passkey';
		busyWords = 'Signing in…';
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
		session.signedIn();
		busy = undefined;
		trouble = false;
		if (way !== 'passkey' && passkeyOn && session.offerDue()) {
			session.markOffered();
			signedInWith = way;
			moment = 'passkey';
			await tick();
			// back from Google, the offer is this page's: the hand-off lifts onto it
			await curtain().release();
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

	/** The curtain comes over the sign-in page, the mark travels into its ring, and once the page's figures are in the
	 * ring closes with a welcome and the curtain lifts (MA-390 1c, t7; MA-432 a3): the layout lifts it. The page is the
	 * one the member was on (b1), else Home. */
	async function onward() {
		const first = me?.name.trim().split(/\s+/)[0] ?? '';
		await curtain().arrive(first ? `Welcome back, ${first}` : 'Welcome back');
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
				{busy}
				busyLabel={busyWords}
				live={waysLive(shown)}
				ongoogle={() => void pressGoogle()}
				onpasskey={() => void withPasskey()}
			/>
			<p class="sr-only" role="status">{busy ? busyWords : ''}</p>
			{#if unreached && (shown === 'noanswer' || shown === 'offline')}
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
