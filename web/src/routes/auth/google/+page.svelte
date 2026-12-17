<script lang="ts">
	// Google's way back (MA-426; auth-design §3.1 step 4, §3.2 step 5): `/auth/google#id_token=…&state=…`, or
	// `#error=…&state=…` after a cancel. Drawn without the app's shell, for anyone, asking the api nothing (guard.ts). Its
	// first act, before anything else renders or loads: the fragment is read and taken out of the address bar and the
	// history, then this tab's entry is read and deleted (#lib/auth/google.ts). A good token goes to the page it came from
	// in memory only; a cancel goes back as that page was; a return that does not hold goes to the sign-in page's
	// refusal. Nothing is drawn here but the door's ground, under the curtain.
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { landFromGoogle } from '#lib/auth/google.ts';
	import '#lib/styles/auth.css';

	const to = landFromGoogle({ location: window.location, history: window.history });

	onMount(() => {
		// A path of this origin that landFromGoogle has checked; resolve() takes only route ids.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(to, { replace: true });
	});
</script>

<svelte:head><title>Signing in · MyPaisa</title></svelte:head>

<main id="main" class="mp door" aria-busy="true">
	<p class="sr-only" role="status">Signing in…</p>
</main>
