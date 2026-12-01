<script lang="ts">
	// Leaving the household (MA-172; Members and invites 1a, Browser · You, leaving the household, phone, and the
	// refused check in Browser · Second check refused, states): one dialog, a sheet from the foot under 600 px. What
	// leaving does, then Confirm it's you, which is the leave itself: a passkey first once the member has one, then Apple
	// and Google as linked, and Google alone for a member who signs in only with Google (§4.5). The provider's window
	// closing before the sign-in changes nothing and says so in grey; the ways are offered again. Esc, Close and Cancel
	// leave the member in the household. The check is stubbed: no provider is called.
	import { Dialog } from 'bits-ui';
	import DoorOpen from '@lucide/svelte/icons/door-open';
	import Info from '@lucide/svelte/icons/info';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Shield from '@lucide/svelte/icons/shield';
	import Users from '@lucide/svelte/icons/users';
	import X from '@lucide/svelte/icons/x';
	import type { Way } from '#lib/auth/session.ts';
	import '#lib/styles/auth.css';
	import {
		CHECK_NOTE,
		CHECK_SERVER,
		checkButton,
		checkClosed,
		checkFine,
		checkWaiting,
		checkWays,
		leaveLines,
		type You
	} from '#lib/stub/you.ts';
	import ProviderMark from './ProviderMark.svelte';

	const STUB_WAIT_MS = 900;

	let {
		you,
		refuseOnce,
		onCancel,
		onLeft
	}: {
		you: You;
		/** The review switch `?state=closed`: the first check's window closes before the sign-in. */
		refuseOnce: boolean;
		onCancel: () => void;
		onLeft: () => void;
	} = $props();

	const ways = $derived(checkWays(you));
	const lines = $derived(leaveLines(you));
	const ICONS = [DoorOpen, Users, RotateCw, ScrollText];
	let waiting = $state<Way | undefined>();
	let closed = $state<Way | undefined>();
	let refused = false;

	async function check(way: Way) {
		if (waiting) return;
		closed = undefined;
		waiting = way;
		await new Promise((done) => setTimeout(done, STUB_WAIT_MS));
		waiting = undefined;
		if (refuseOnce && !refused) {
			refused = true;
			closed = way;
			return;
		}
		onLeft();
	}
</script>

<Dialog.Root
	open={true}
	onOpenChange={(o: boolean) => {
		if (!o && !waiting) onCancel();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="mp-scrim yscrim" />
		<Dialog.Content class="mp ydlg">
			<span class="ygrab" aria-hidden="true"><i></i></span>
			<div class="ydh">
				<span class="ytile mp-alertchip"><DoorOpen class="lc" aria-hidden="true" /></span>
				<Dialog.Title class="mp-hl ydt">Leave the {you.household} household?</Dialog.Title>
				<Dialog.Close class="iconbtn" aria-label="Close"><X class="lc" aria-hidden="true" /></Dialog.Close>
			</div>
			<div class="ydb">
				<ul class="ycons">
					{#each lines as line, i (line)}
						{@const Icon = ICONS[i] ?? DoorOpen}
						<li><Icon class="lc" aria-hidden="true" /><span>{line}</span></li>
					{/each}
				</ul>
				<div class="ychk">
					<div class="ychk-h">
						<Shield class="lc" aria-hidden="true" />
						<div class="yrtx">
							<span class="mp-sub mp-w6">Confirm it’s you</span>
							<p class="ynote">{waiting ? checkWaiting(waiting).line : CHECK_NOTE}</p>
						</div>
					</div>
					{#if closed}
						<p class="ysaid" role="status">
							<Info class="lc" aria-hidden="true" /><span>{checkClosed(closed)}</span>
						</p>
					{/if}
					<div class="ydoors" class:one={ways.length === 1}>
						{#each ways as way (way)}
							<button
								type="button"
								class="mp-btn door-way ydoor"
								class:door-apple={way === 'apple'}
								class:door-google={way === 'google'}
								class:ydoor-key={way === 'passkey'}
								aria-busy={waiting === way ? true : undefined}
								aria-disabled={waiting && waiting !== way ? true : undefined}
								onclick={() => void check(way)}
							>
								<ProviderMark {way} />{waiting === way ? checkWaiting(way).button : checkButton(way)}
							</button>
						{/each}
					</div>
					<p class="yfine">{checkFine(you)}</p>
					<p class="yfine">
						{CHECK_SERVER.before}<b>{CHECK_SERVER.yours}</b>, <b>{CHECK_SERVER.fresh}</b> and
						<b>{CHECK_SERVER.made}</b>{CHECK_SERVER.after}
					</p>
				</div>
			</div>
			<div class="ydf">
				<Dialog.Close class="mp-btn mp-btn-small mp-btn-tinted">Cancel</Dialog.Close>
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
