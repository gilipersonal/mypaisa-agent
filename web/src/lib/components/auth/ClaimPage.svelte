<script lang="ts">
	// The claim page (MA-416, MA-185 round 2 c1 "The invite's twin", picked 14 Dec 2026; auth-design §3.2): the owner's
	// single-use link for one member of a seeded household, `/claim#t=<token>`. The route has already taken the token
	// from the fragment and dropped it from the address bar; it is held here in memory only. The page asks the api who
	// the link is for (claims/peek), then shows MyPaisa's own Google button (MA-426): Continue with Google goes to Google's
	// sign-in page with that address as its hint and a nonce of purpose claim, and back through /auth/google, which hands
	// the ID token and the link's token back to this page in memory; the claim then links the member's Google account and
	// signs them in, then the passkey offer, then Home. The link's token never goes into Google's address. Its refusals are
	// drawn (d): the wrong Google account keeps Google's button live; an account already linked here sends to Sign in; a
	// link used, expired or unknown reads as the used page (e). No passkey on this page: there is no member to add one to
	// until the claim is done. MA-435 (1c, the hand-off): Continue with Google brings the curtain over at once with the
	// mark's dot running to Google's G; back from Google it stays down while the link and the claim are checked, and
	// carries on to Home, or is released onto this page for anything else (./handoff.ts).
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount, tick } from 'svelte';
	import { ApiError } from '#lib/api/client.ts';
	import {
		authConfig,
		googleNonce,
		peekClaim,
		signInWithGoogle,
		type AuthConfig,
		type MemberOut
	} from '#lib/auth/client.ts';
	import { goToGoogle, takeGoogleReturn } from '#lib/auth/google.ts';
	import { addPasskey, browserPasskeys, isCancel } from '#lib/auth/passkey.ts';
	import { appSession } from '#lib/auth/session.ts';
	import { curtain } from '#lib/components/shell/curtain.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Door from './Door.svelte';
	import { GOING_BUSY, handToGoogle } from './handoff.ts';
	import { claimOutcome, claimWords, navyOf, takesFocus, type ClaimLink, type ClaimMoment } from './door.ts';
	import Notice from './Notice.svelte';
	import PasskeyOffer from './PasskeyOffer.svelte';
	import Ways from './Ways.svelte';

	let { token }: { token: string | undefined } = $props();

	const session = appSession();
	// Back from Google's sign-in page on a claim (MA-426): the link's token comes back with Google's ID token, or alone
	// after a cancel, so the page opens as it was. Taken once, as the page opens; a sign-in's return is not this page's.
	const returned = takeGoogleReturn();
	const back = returned && returned.kind !== 'refused' && returned.purpose === 'claim' ? returned : undefined;
	// svelte-ignore state_referenced_locally
	const linkToken = token ?? back?.claim;
	/** Google's ID token, back from its page, spent on the first claim. */
	let pending = back?.kind === 'token' ? back.idToken : undefined;
	let moment = $state<ClaimMoment>(linkToken ? 'checking' : 'unknown');
	let link = $state<ClaimLink | undefined>();
	let refusal = $state<ApiError | undefined>();
	let notice = $state<'offline' | 'noanswer' | 'refused' | undefined>();
	let online = $state(true);
	let adding = $state(false);
	/** On the way to Google's page, before any claim. */
	let going = $state(false);
	let passkeyOn = false;
	let config: AuthConfig | undefined;
	let message: HTMLElement | undefined = $state();
	let me: MemberOut | undefined;
	/** The moment the page left for Google's page from, to come back to if the browser restores it as it was. */
	let leftFrom: ClaimMoment | undefined;

	const words = $derived(claimWords(moment, link, new Date(), refusal));
	const navy = $derived(navyOf(moment === 'open' || moment === 'waiting' ? 'claim' : moment));
	const shownNotice = $derived(online ? notice : 'offline');
	const live = $derived(online && moment !== 'waiting');

	onMount(() => {
		online = navigator.onLine;
		const on = () => {
			online = true;
			if (moment === 'checking' && notice) void peek();
		};
		const off = () => (online = false);
		// Back from Google's page by the browser's Back button, with the page restored as it was left: busy no more.
		const restored = (event: PageTransitionEvent) => {
			if (!event.persisted || leftFrom === undefined) return;
			moment = leftFrom;
			leftFrom = undefined;
			going = false;
			void curtain().release();
		};
		window.addEventListener('online', on);
		window.addEventListener('offline', off);
		window.addEventListener('pageshow', restored);
		if (!linkToken) void curtain().release();
		void peek();
		return () => {
			window.removeEventListener('online', on);
			window.removeEventListener('offline', off);
			window.removeEventListener('pageshow', restored);
		};
	});

	async function settle(outcome: ReturnType<typeof claimOutcome>, error: unknown) {
		if (outcome === 'offline' || outcome === 'noanswer' || outcome === 'refused') {
			notice = outcome;
		} else {
			notice = undefined;
			refusal = error instanceof ApiError ? error : undefined;
			moment = outcome;
			await tick();
			if (takesFocus(moment)) message?.focus();
		}
		// back from Google, the hand-off stops and the curtain fades onto what the page now says (1c)
		await curtain().release();
	}

	/** Who the link is for (§3.2 step 4), then Google's button for them; back from Google, the claim at once. */
	async function peek() {
		if (!linkToken) return;
		notice = undefined;
		try {
			const answer = await peekClaim(session.api, linkToken);
			link = {
				name: answer.memberName,
				hint: answer.loginHint,
				expiresAt: answer.expiresAt,
				...(answer.ownerName ? { owner: answer.ownerName } : {})
			};
			await readConfig();
			moment = 'open';
			const idToken = pending;
			pending = undefined;
			if (idToken) await claim(idToken);
			else void curtain().release();
		} catch (error) {
			await settle(claimOutcome(error), error);
		}
	}

	/** The ways this environment offers: Google's client, and whether a passkey can be offered once the claim is done. */
	async function readConfig(): Promise<AuthConfig | undefined> {
		try {
			config = await authConfig(session.api);
			passkeyOn = config.providers.includes('passkey') && browserPasskeys.supported();
			return config;
		} catch {
			notice = 'noanswer';
			return undefined;
		}
	}

	/** Continue with Google (§3.2 step 5): busy while the api's nonce of purpose claim is fetched, then Google's sign-in
	 * page with the address the owner named as its hint. The link's token stays in this tab for the return. A nonce, or
	 * Google's client, that cannot be had says MyPaisa did not answer, and the page stays as it was. */
	async function pressGoogle() {
		if (!linkToken || !link || !live) return;
		const before = moment;
		const hint = link.hint;
		moment = 'waiting';
		going = true;
		notice = undefined;
		const gone = await handToGoogle(
			curtain(),
			async () => {
				const c = config ?? (await readConfig());
				if (!c) throw new Error('MyPaisa’s ways in could not be read');
				await goToGoogle({
					purpose: 'claim',
					clientId: c.googleClientId,
					nonce: () => googleNonce(session.api, 'claim'),
					back: `${location.pathname}${location.search}`,
					claim: linkToken,
					loginHint: hint
				});
			},
			() => {
				moment = before;
				going = false;
				notice = 'noanswer';
			}
		);
		if (gone) leftFrom = before;
	}

	/** Google's token with the link's (§3.2 steps 5 to 9): linked and signed in, or the drawn refusal. */
	async function claim(idToken: string) {
		if (!linkToken || !live) return;
		const before = moment;
		moment = 'waiting';
		notice = undefined;
		try {
			me = await signInWithGoogle(session.api, idToken, linkToken);
		} catch (error) {
			if (isCancel(error)) moment = before;
			else await settle(claimOutcome(error), error);
			if (moment === 'waiting') moment = before;
			void curtain().release();
			return;
		}
		session.signedIn();
		if (passkeyOn && session.offerDue()) {
			session.markOffered();
			moment = 'offer';
			await tick();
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
			if (isCancel(error)) {
				adding = false;
				return;
			}
		}
		adding = false;
		await onward();
	}

	async function onward() {
		const first = me?.name.trim().split(/\s+/)[0] ?? '';
		await curtain().arrive(first ? `Welcome, ${first}` : 'Welcome');
		await goto(resolve('/'));
	}
</script>

<svelte:head><title>{words.heading} · MyPaisa</title></svelte:head>

<div class="contents" data-testid={TestIDs.claimView}>
	<Door {navy} claim={{ say: words.say, sub: words.sub }}>
		{#if moment === 'offer'}
			<PasskeyOffer way="google" {adding} onadd={() => void add()} onlater={() => void onward()} />
		{:else if moment === 'paused'}
			<p bind:this={message} class="door-line" role="alert" tabindex="-1">{words.heading}</p>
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
			{#if words.body}
				<p class="door-p mp-body mp-ink2">{words.body}</p>
			{/if}
			{#if words.sub2}
				<p class="door-p mp-sub mp-ink2">{words.sub2}</p>
			{/if}
			{#if shownNotice}
				<Notice kind={shownNotice} />
			{/if}
			{#if moment === 'checking'}
				<div class="still" aria-hidden="true"></div>
			{:else if words.way === 'google'}
				<Ways
					verb="Continue"
					passkey={false}
					busy={moment === 'waiting' ? 'google' : undefined}
					busyLabel={going ? GOING_BUSY : 'Linking…'}
					{live}
					googleId={TestIDs.claimGoogle}
					ongoogle={() => void pressGoogle()}
				/>
				<p class="sr-only" role="status">
					{moment === 'waiting' ? (going ? 'Going to Google' : 'Linking your Google account…') : ''}
				</p>
			{/if}
			{#if words.foot}
				<p class="door-p mp-foot mp-ink2">{words.foot}</p>
			{/if}
			{#if words.way === 'signin'}
				<a
					class="mp-btn door-way"
					class:mp-btn-primary={moment === 'used'}
					class:mp-btn-tinted={moment !== 'used'}
					href={resolve('/sign-in')}
				>
					Sign in
				</a>
			{/if}
			{#if words.hair}
				<div class="door-hair">
					<p class="door-p mp-foot mp-ink2">
						{words.hair}
						{#if words.way === 'signin-link'}<a class="mp-link" href={resolve('/sign-in')}>Sign in</a>{/if}
					</p>
				</div>
			{/if}
		{/if}
	</Door>
</div>

<style>
	/* the place Google's button takes, still while the link is checked (c1, the board's .slot) */
	.still {
		height: 50px;
		border-radius: 14px;
		background: var(--mp-mask);
	}
</style>
