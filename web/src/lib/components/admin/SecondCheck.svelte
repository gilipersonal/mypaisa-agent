<script lang="ts">
	// The second check (MA-76, ARCHITECTURE §4.5; Web v4 · Admin center 1a section 2): the change's Confirm. The sign-in
	// page's own buttons, Continue with Apple and Continue with Google, a passkey first once the member has one, bound to
	// this one change: the page asks the api for a challenge made for it, the member signs in again, and the change goes
	// with that sign-in. The api takes it only if it is theirs, under five minutes old and made for this change. While
	// one way waits the others do nothing; a refused value never reaches the check (its buttons stay off, and say why).
	// A way that does nothing stays in its place and in the tab order (aria-disabled, never disabled).
	import { createQuery } from '@tanstack/svelte-query';
	import { onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Clock from '@lucide/svelte/icons/clock';
	import Info from '@lucide/svelte/icons/info';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import OctagonX from '@lucide/svelte/icons/octagon-x';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import { checkWaysQuery, type AdminAction, type Outcome, type WayIn } from '#lib/api/admin.ts';
	import { appSession } from '#lib/auth/session.ts';
	import { signOutBehindCurtain } from '#lib/auth/signout.ts';
	import { useAdmin } from './context.ts';
	import WayMark from './WayMark.svelte';
	import { doorLabel, leadOf, noticeOf, waitingLead, waysNote, type CheckNotice } from './check.ts';

	let {
		what,
		action,
		off,
		ondone
	}: {
		/** "replay this job": the change, in the words the lead says it. */
		what: string;
		/** The change to confirm; none while its value is refused. */
		action: AdminAction | undefined;
		/** Why the check is off: "Nothing to confirm while the value is refused." */
		off?: string | undefined;
		ondone: (outcome: Outcome) => void;
	} = $props();

	const kit = useAdmin();
	const ways = createQuery(() => checkWaysQuery(kit.source));
	const list = $derived<readonly WayIn[]>(ways.data?.ways ?? ['apple', 'google']);

	let busy = $state<WayIn | undefined>();
	let notice = $state<CheckNotice | undefined>();
	let turn = 0;
	let alive = true;
	onDestroy(() => {
		alive = false;
	});
	/** The dialog is still open: read after each wait, since it may close while Apple's window is open. */
	const open = () => alive;

	const disabled = $derived(action === undefined || busy !== undefined);
	const lead = $derived(action === undefined ? (off ?? '') : busy ? waitingLead(busy) : leadOf(what));

	async function go(way: WayIn) {
		const change = action;
		if (!change || busy) return;
		turn += 1;
		const mine = turn;
		notice = undefined;
		busy = way;
		try {
			const challenge = await kit.source.challenge(change);
			const assertion = await kit.signIn.signIn(way, challenge);
			// Closing the dialog closes nothing in Apple's window; its sign-in simply no longer counts.
			if (!open() || mine !== turn) return;
			const outcome = await kit.source.confirm(change, assertion);
			if (open()) ondone(outcome);
		} catch (error: unknown) {
			if (open() && mine === turn) notice = noticeOf(error, way, ways.data?.account ?? 'your account');
		} finally {
			if (mine === turn) busy = undefined;
		}
	}

	async function signInAgain() {
		await signOutBehindCurtain(appSession(), false, () => goto(resolve('/sign-in')));
	}
</script>

<div class="ad-chk">
	{#if notice?.signedOut}
		<div class="ad-chk-h">
			<ShieldCheck class="lc" aria-hidden="true" />
			<div class="f1">
				<div class="mp-sub mp-w6">You’ve been signed out</div>
				<p class="ad-note" role="alert">{notice.text}</p>
			</div>
		</div>
		<button type="button" class="mp-btn mp-btn-small mp-btn-primary" onclick={() => void signInAgain()}>Sign in</button>
	{:else}
		<div class="ad-chk-h">
			<ShieldCheck class="lc" aria-hidden="true" />
			<div class="f1">
				<div class="mp-sub mp-w6">Confirm it’s you</div>
				<p class="ad-note" aria-live="polite">{lead}</p>
			</div>
		</div>
		{#if notice}
			<div class={notice.tone === 'info' ? 'ad-okl' : 'ad-errl'} role={notice.tone === 'info' ? 'status' : 'alert'}>
				{#if notice.icon === 'clock'}<Clock class="lc" aria-hidden="true" />{:else if notice.icon === 'info'}<Info
						class="lc"
						aria-hidden="true"
					/>{:else}<OctagonX class="lc" aria-hidden="true" />{/if}<span>{notice.text}</span>
			</div>
		{/if}
		<div class="ad-doors" class:one={list.length === 1}>
			{#each list as way (way)}
				<button
					type="button"
					class="mp-btn ad-door"
					class:door-apple={way === 'apple'}
					class:door-google={way === 'google'}
					class:ad-door-pk={way === 'passkey'}
					aria-busy={busy === way ? true : undefined}
					aria-disabled={disabled && busy !== way ? true : undefined}
					onclick={() => void go(way)}
				>
					{#if busy === way}
						<LoaderCircle class="lc ad-spin" aria-hidden="true" />
					{:else}
						<WayMark {way} />
					{/if}
					{doorLabel(way, busy === way)}
				</button>
			{/each}
		</div>
		<p class="ad-fine">{waysNote(list)}</p>
		<p class="ad-fine">
			The server takes it only if it is <b>yours</b>, <b>under 5 minutes old</b> and <b>made for this change</b>, then
			writes an audit row.
		</p>
	{/if}
</div>
