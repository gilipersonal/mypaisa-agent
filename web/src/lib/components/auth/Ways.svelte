<script lang="ts">
	// The ways in (MA-185, 1b; auth-design §4.5, §8.4): Google's own button, which Google draws into its slot, then a
	// passkey. No password and nothing to type. Apple's button is hidden until MA-162 (OQ-4); MA-419 brings Apple's own
	// back above Google. Until Google's button is drawn the slot is still (c1, "While the link is checked"). While one
	// way is signing in, or with no connection, every way stays in its place but does nothing (aria-disabled, never
	// disabled, so the focus stays put; Google's frame is inert), and the pressed one says so.
	import KeyRound from '@lucide/svelte/icons/key-round';
	import type { Way } from '#lib/auth/session.ts';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		verb,
		google = true,
		passkey = false,
		drawn = false,
		busy,
		busyLabel = 'Signing in…',
		live,
		slot = $bindable(),
		googleId = TestIDs.signInGoogle,
		onpasskey
	}: {
		/** "Sign in" on the sign-in page, "Continue" on a link (§8.4: Google's text follows it). */
		verb: 'Sign in' | 'Continue';
		/** Google's slot: on every door. */
		google?: boolean;
		/** The passkey: to a member, on a browser with WebAuthn; never on a link. */
		passkey?: boolean;
		/** Google's button is in its slot. */
		drawn?: boolean;
		/** The way pressed, while MyPaisa signs in with it. */
		busy?: Way | undefined;
		busyLabel?: string;
		live: boolean;
		/** Where Google draws its button. */
		slot?: HTMLElement | undefined;
		googleId?: string;
		onpasskey?: () => void;
	} = $props();

	const off = $derived(!live || busy !== undefined);
</script>

<div class="door-ways">
	{#if google}
		<div class="gslot" data-testid={googleId}>
			<div bind:this={slot} class="gbtn" inert={off}></div>
			{#if busy === 'google'}
				<!-- Google's window has answered: MyPaisa signs in with it, where Google's button was -->
				<button type="button" class="mp-btn door-way door-google over" aria-busy="true">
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
					</svg>{busyLabel}
				</button>
			{:else if !drawn}
				<div class="still over" aria-hidden="true"></div>
			{/if}
		</div>
	{/if}
	{#if passkey}
		<button
			type="button"
			class="mp-btn mp-btn-tinted door-way door-key"
			data-testid={TestIDs.signInPasskey}
			aria-busy={busy === 'passkey' ? true : undefined}
			aria-disabled={off && busy !== 'passkey' ? true : undefined}
			onclick={() => {
				if (!off) onpasskey?.();
			}}
		>
			<KeyRound class="lc" aria-hidden="true" />{busy === 'passkey' ? busyLabel : `${verb} with a passkey`}
		</button>
	{/if}
</div>

<style>
	/* Google's slot: its button, drawn by Google at the slot's width, under the still shape until it is drawn (the board's
	   .slot), and under the pressed button's words while MyPaisa signs in with it */
	.gslot {
		position: relative;
		min-height: 50px;
		display: flex;
		flex-direction: column;
		justify-content: center;
	}
	.gbtn {
		display: flex;
		justify-content: center;
		min-height: 44px;
	}
	.gbtn[inert] {
		opacity: 0.4;
	}
	.over {
		position: absolute;
		inset: 0;
	}
	.still {
		border-radius: 14px;
		background: var(--mp-mask);
	}
</style>
