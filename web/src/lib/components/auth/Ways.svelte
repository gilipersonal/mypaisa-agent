<script lang="ts">
	// The ways in (MA-185, 1b; MA-426; auth-design §4.5, §8.4): MyPaisa's own Google button, then a passkey, as the picked
	// boards draw them (Web v4 · Real sign-in states, "Browser · Sign in, Google and a passkey"). Google's is the passkey
	// button's twin: 50 px, the system's 14 px corner, the column's width, outlined, Google's G in Google's own colours,
	// then "Sign in with Google" ("Continue with Google" on a link); pressing it goes to Google's sign-in page and back
	// (#lib/auth/google.ts). No password and nothing to type. Apple's button is hidden until MA-162 (OQ-4); MA-419 brings
	// Apple's own back above Google. While one way is signing in, or with no connection, every way stays in its place but
	// does nothing (aria-disabled, never disabled, so the focus stays put), and the pressed one says so (aria-busy).
	import KeyRound from '@lucide/svelte/icons/key-round';
	import type { Way } from '#lib/auth/session.ts';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		verb,
		google = true,
		passkey = false,
		busy,
		busyLabel = 'Signing in…',
		live,
		googleId = TestIDs.signInGoogle,
		ongoogle,
		onpasskey
	}: {
		/** "Sign in" on the sign-in page, "Continue" on a link. */
		verb: 'Sign in' | 'Continue';
		/** Google's button: on every door the api offers Google. */
		google?: boolean;
		/** The passkey: to a member, on a browser with WebAuthn; never on a link. */
		passkey?: boolean;
		/** The way pressed, while MyPaisa signs in with it (or, for Google, fetches the nonce before Google's page). */
		busy?: Way | undefined;
		busyLabel?: string;
		live: boolean;
		googleId?: string;
		ongoogle?: () => void;
		onpasskey?: () => void;
	} = $props();

	const off = $derived(!live || busy !== undefined);
</script>

<div class="door-ways">
	{#if google}
		<button
			type="button"
			class="mp-btn door-way door-google"
			data-testid={googleId}
			aria-busy={busy === 'google' ? true : undefined}
			aria-disabled={off && busy !== 'google' ? true : undefined}
			onclick={() => {
				if (!off) ongoogle?.();
			}}
		>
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
			</svg>{busy === 'google' ? busyLabel : `${verb} with Google`}
		</button>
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
