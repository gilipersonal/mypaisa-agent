<script lang="ts">
	// A notice on the page's own ground, as the chat sheet's banner reads (MA-185, 1b "Waiting, offline and no answer";
	// auth-design §3.8, §8.3). Offline: no connection, and the ways in wait for it. No answer: the api did not answer, after
	// a sign-in went through (`way`) or before one could start. Couldn't sign you in: the proof did not hold, so try again.
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import type { Way } from '#lib/auth/session.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { SIGN_IN_NAMES } from './door.ts';

	let { kind, way }: { kind: 'offline' | 'noanswer' | 'refused'; way?: Way | undefined } = $props();
</script>

{#if kind === 'offline'}
	<div class="door-ban off" role="status" data-testid={TestIDs.signInNotice}>
		<CloudOff class="lc lc-s" aria-hidden="true" /><span>
			<b>You’re offline.</b> Signing in needs a connection. The buttons work again when you’re back.
		</span>
	</div>
{:else if kind === 'noanswer'}
	<div class="door-ban err" role="alert" data-testid={TestIDs.signInNotice}>
		<CircleAlert class="lc lc-s" aria-hidden="true" /><span>
			{#if way}
				<b>MyPaisa didn’t answer.</b> Your {SIGN_IN_NAMES[way]} sign-in went through, but MyPaisa didn’t answer in time. Try
				again.
			{:else}
				<b>MyPaisa didn’t answer.</b> Signing in isn’t reachable just now. Try again in a moment.
			{/if}
		</span>
	</div>
{:else}
	<div class="door-ban err" role="alert" data-testid={TestIDs.signInNotice}>
		<CircleAlert class="lc lc-s" aria-hidden="true" /><span>
			<b>Couldn’t sign you in.</b> Try again.
		</span>
	</div>
{/if}
