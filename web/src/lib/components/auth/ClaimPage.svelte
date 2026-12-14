<script lang="ts">
	// The claim page (MA-416, MA-185 round 2 c1 "The invite's twin", picked 14 Dec 2026; auth-design §3.2): the owner's
	// single-use link for one member of a seeded household, `/claim#t=<token>`. The route has already taken the token
	// from the fragment and dropped it from the address bar; it is held here in memory only. The page asks the api who
	// the link is for (claims/peek), then draws Google's own button with that address as its hint and a nonce of purpose
	// claim; Continue with Google links the member's Google account and signs them in, then the passkey offer, then Home.
	// Its refusals are drawn (d): the wrong Google account keeps Google's button live; an account already linked here
	// sends to Sign in; a link used, expired or unknown reads as the used page (e). No passkey on this page: there is
	// no member to add one to until the claim is done.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount, tick } from 'svelte';
	import { ApiError } from '#lib/api/client.ts';
	import { authConfig, googleNonce, peekClaim, signInWithGoogle, type MemberOut } from '#lib/auth/client.ts';
	import { GoogleButton, googleTheme, loadGoogle } from '#lib/auth/google.ts';
	import { addPasskey, browserPasskeys, isCancel } from '#lib/auth/passkey.ts';
	import { appSession } from '#lib/auth/session.ts';
	import { systemDark } from '#lib/components/shell/appearance.ts';
	import { curtain } from '#lib/components/shell/curtain.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import Door from './Door.svelte';
	import { claimOutcome, claimWords, navyOf, takesFocus, type ClaimLink, type ClaimMoment } from './door.ts';
	import Notice from './Notice.svelte';
	import PasskeyOffer from './PasskeyOffer.svelte';
	import Ways from './Ways.svelte';

	let { token }: { token: string | undefined } = $props();

	const session = appSession();
	// svelte-ignore state_referenced_locally
	let moment = $state<ClaimMoment>(token ? 'checking' : 'unknown');
	let link = $state<ClaimLink | undefined>();
	let refusal = $state<ApiError | undefined>();
	let notice = $state<'offline' | 'noanswer' | 'refused' | undefined>();
	let online = $state(true);
	let drawn = $state(false);
	let adding = $state(false);
	let passkeyOn = false;
	let slot: HTMLElement | undefined = $state();
	let message: HTMLElement | undefined = $state();
	let me: MemberOut | undefined;
	let button: GoogleButton | undefined;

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
		window.addEventListener('online', on);
		window.addEventListener('offline', off);
		void peek();
		return () => {
			window.removeEventListener('online', on);
			window.removeEventListener('offline', off);
			button?.stop();
		};
	});

	async function settle(outcome: ReturnType<typeof claimOutcome>, error: unknown) {
		if (outcome === 'offline' || outcome === 'noanswer' || outcome === 'refused') {
			notice = outcome;
			return;
		}
		notice = undefined;
		refusal = error instanceof ApiError ? error : undefined;
		moment = outcome;
		await tick();
		if (takesFocus(moment)) message?.focus();
	}

	/** Who the link is for (§3.2 step 4), then Google's button for them. */
	async function peek() {
		if (!token) return;
		notice = undefined;
		try {
			const answer = await peekClaim(session.api, token);
			link = {
				name: answer.memberName,
				hint: answer.loginHint,
				expiresAt: answer.expiresAt,
				...(answer.ownerName ? { owner: answer.ownerName } : {})
			};
			moment = 'open';
			await tick();
			await draw(answer.loginHint);
		} catch (error) {
			await settle(claimOutcome(error), error);
		}
	}

	async function draw(loginHint: string) {
		try {
			const config = await authConfig(session.api);
			passkeyOn = config.providers.includes('passkey') && browserPasskeys.supported();
			const google = await loadGoogle();
			if (!slot) return;
			let failed = false;
			button = new GoogleButton(google, {
				slot,
				clientId: config.googleClientId,
				nonce: () => googleNonce(session.api, 'claim'),
				onToken: (idToken: string) => void claim(idToken),
				onFailure: () => {
					failed = true;
					notice = 'noanswer';
				},
				text: 'continue_with',
				theme: googleTheme(document.documentElement, systemDark() ?? false),
				loginHint
			});
			await button.start();
			drawn = !failed;
		} catch {
			notice = 'noanswer';
		}
	}

	/** Google's token with the link's (§3.2 steps 5 to 9): linked and signed in, or the drawn refusal. */
	async function claim(idToken: string) {
		if (!token || !live) return;
		const before = moment;
		moment = 'waiting';
		notice = undefined;
		try {
			me = await signInWithGoogle(session.api, idToken, token);
		} catch (error) {
			if (isCancel(error)) moment = before;
			else await settle(claimOutcome(error), error);
			if (moment === 'waiting') moment = before;
			return;
		}
		button?.stop();
		session.signedIn();
		if (passkeyOn && session.offerDue()) {
			session.markOffered();
			moment = 'offer';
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
		await curtain().fall(first ? `Welcome, ${first}` : 'Welcome', 'session');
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
					{drawn}
					busy={moment === 'waiting' ? 'google' : undefined}
					busyLabel="Linking…"
					{live}
					bind:slot
					googleId={TestIDs.claimGoogle}
				/>
				<p class="sr-only" role="status">{moment === 'waiting' ? 'Linking your Google account…' : ''}</p>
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
	/* the slot Google's button is drawn into, still while the link is checked (c1, the board's .slot) */
	.still {
		height: 50px;
		border-radius: 14px;
		background: var(--mp-mask);
	}
</style>
