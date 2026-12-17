<script lang="ts">
	// You (MA-32, picked 1a: Web v4 · Members and invites 1a, section 9; MA-77, MA-172, MA-288's place): the same page for
	// every member. Under the head's four pills (MA-358), how you sign in and where you are signed in, then what MyPaisa
	// remembers and the household: the owner's card points to Members and devices in the Admin center and says they can't
	// leave; everyone else may leave, with the second check inside the one dialog. Two columns from 1024 px, one under
	// 760, in that order. The figures and every refusal are the stub's (`#lib/stub/you.ts`), with its review switches.
	// MA-390 1c (t9): the page reads nothing over the network yet, so it has no shapes; its cards rise in one cascade, and
	// a change made here (a way added, a place signed out) changes its own row in place, never the page.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PathnameWithSearchOrHash as Pathname } from '$app/types';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import DoorOpen from '@lucide/svelte/icons/door-open';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Users from '@lucide/svelte/icons/users';
	import { onDestroy, untrack } from 'svelte';
	import { useMember } from '#lib/auth/member.ts';
	import { appSession, type Way } from '#lib/auth/session.ts';
	import { signOutBehindCurtain } from '#lib/auth/signout.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import '#lib/styles/you.css';
	import {
		LEAVE_CARD,
		NOTHING_REMEMBERED,
		OWNER_STAYS,
		WAY_TITLES,
		addWay,
		addedLine,
		addedToast,
		canLeave,
		headLine,
		lastWayState,
		removeWay,
		removedLine,
		signOutPlace,
		signedOutToast,
		takenRefusal,
		takenWay,
		youOf,
		youStateOf,
		type Place,
		type Refusal
	} from '#lib/stub/you.ts';
	import LeaveDialog from './LeaveDialog.svelte';
	import NewSignInCard from './NewSignInCard.svelte';
	import PlacesCard from './PlacesCard.svelte';
	import RemoveDialog from './RemoveDialog.svelte';
	import WaysCard from './WaysCard.svelte';

	/** Members and devices, the Admin center's People page (MA-32 1a, built in the Admin center's own lane). */
	const MEMBERS: Pathname = '/admin/people';
	/** How long the stub's Apple, Google or passkey window stays open. */
	const STUB_WAIT_MS = 900;
	const TOAST_MS = 4000;

	let { search }: { search: string } = $props();

	const switched = untrack(() => youStateOf(search));
	const start = youOf(useMember());
	const lastWay = switched === 'lastway' ? lastWayState(start) : undefined;
	const firstTaken = switched === 'taken' ? takenWay(start) : undefined;

	let you = $state(lastWay?.you ?? start);
	let refusal = $state<Refusal | undefined>(lastWay?.refusal ?? (firstTaken ? takenRefusal(firstTaken) : undefined));
	let done = $state<string | undefined>();
	let adding = $state<Way | undefined>();
	let removing = $state<Way | undefined>();
	let leaving = $state(false);
	let toast = $state<string | undefined>();
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	onDestroy(() => {
		clearTimeout(toastTimer);
	});

	function say(words: string) {
		toast = words;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = undefined), TOAST_MS);
	}

	async function add(way: Way) {
		if (adding) return;
		adding = way;
		refusal = undefined;
		done = undefined;
		await new Promise((ready) => setTimeout(ready, STUB_WAIT_MS));
		adding = undefined;
		if (switched === 'taken' && way !== 'passkey') {
			refusal = takenRefusal(way);
			return;
		}
		you = addWay(you, way, new Date());
		done = addedLine(you, way);
		say(addedToast(way));
	}

	function remove(way: Way) {
		removing = undefined;
		refusal = undefined;
		const result = removeWay(you, way);
		if ('refused' in result) {
			refusal = result.refused;
			return;
		}
		you = result.you;
		done = removedLine(you, way);
		say(`${way === 'passkey' ? 'Your passkey' : WAY_TITLES[way]} removed.`);
	}

	function signOutOne(place: Place) {
		you = signOutPlace(you, place.id);
		say(signedOutToast(place));
	}

	/** Signs out through the api (MA-185, MA-172): this browser, or with `everywhere` every session the member has. */
	async function signOutHere(everywhere = false) {
		await signOutBehindCurtain(appSession(), everywhere, () => goto(resolve('/sign-in')));
	}
</script>

<div class="mp-pagepad you">
	<header class="mp-pagehead">
		<div class="yrtx">
			<h1 id="page-title" class="mp-large">You</h1>
			<p class="mp-foot mp-ink2 ypp">{headLine(you)}</p>
		</div>
		<HeaderControls />
	</header>
	<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
	<PauseBanner />

	{#if switched === 'newsignin' && you.newSignIn}
		<NewSignInCard sign={you.newSignIn} />
	{/if}

	<div class="mp-cols">
		<div class="mp-col mp-reveal">
			<WaysCard
				{you}
				{adding}
				{refusal}
				bind:done
				onAdd={(way: Way) => void add(way)}
				onRemove={(way: Way) => (removing = way)}
			/>
			<PlacesCard {you} onSignOut={signOutOne} onSignOutAll={() => void signOutHere(true)} />
		</div>
		<div class="mp-col mp-reveal">
			<section class="mp-card cpad" aria-labelledby="you-notes">
				<div class="yhead">
					<h2 id="you-notes" class="mp-hl yh">What MyPaisa remembers</h2>
					{#if you.notes.length}
						<a class="mp-btn mp-btn-plain mp-btn-small" href={resolve('/you/remembers')}>
							See all {you.notes.length}
						</a>
					{/if}
				</div>
				{#if you.notes.length}
					<div class="yrows tight">
						{#each you.notes as note (note.text)}
							<div class="yrow">
								<span class="mp-icontile mp-neutral"><NotebookPen class="lc lc-s" aria-hidden="true" /></span>
								<div class="yrtx">
									<span class="mp-sub">{note.text}</span>
									<span class="mp-foot mp-ink2">{note.line}</span>
								</div>
							</div>
						{/each}
					</div>
				{:else}
					<p class="mp-sub ypp">{NOTHING_REMEMBERED.title}</p>
					<p class="mp-foot mp-ink2 ypp">{NOTHING_REMEMBERED.line}</p>
				{/if}
			</section>

			{#if canLeave(you)}
				<section class="mp-card cpad" aria-labelledby="you-leave">
					<h2 id="you-leave" class="mp-hl yh">Leave the household</h2>
					<p class="mp-foot mp-ink2 ypp">{LEAVE_CARD}</p>
					<button
						type="button"
						class="mp-btn mp-btn-small yalertplain"
						aria-haspopup="dialog"
						onclick={() => (leaving = true)}
					>
						<DoorOpen class="lc lc-s" aria-hidden="true" />Leave the household…
					</button>
				</section>
			{:else}
				<section class="mp-card cpad" aria-labelledby="you-household">
					<h2 id="you-household" class="mp-hl yh">Your household</h2>
					<p class="mp-sub ypp">{you.owns}</p>
					<a class="mp-btn mp-btn-tinted mp-btn-small ystart" href={resolve(MEMBERS)}>
						<Users class="lc lc-s" aria-hidden="true" />Members and devices<ChevronRight
							class="lc lc-s"
							aria-hidden="true"
						/>
					</a>
					<p class="mp-foot mp-ink2 ypp">{OWNER_STAYS}</p>
				</section>
			{/if}
		</div>
	</div>
</div>

<div class="ytoastw" role="status">
	{#if toast}
		<div class="mp-toast"><CircleCheck class="lc" aria-hidden="true" /><span>{toast}</span></div>
	{/if}
</div>

{#if removing}
	{@const way = removing}
	<RemoveDialog
		{you}
		{way}
		onKeep={() => (removing = undefined)}
		onRemove={() => {
			remove(way);
		}}
	/>
{/if}

{#if leaving}
	<LeaveDialog
		{you}
		refuseOnce={switched === 'closed'}
		onCancel={() => (leaving = false)}
		onLeft={() => void signOutHere()}
	/>
{/if}
