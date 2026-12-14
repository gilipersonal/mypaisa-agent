<script lang="ts">
	// A claim link (MA-416, MA-185 round 2 c1): `/claim#t=<token>`, drawn without the app's shell, for anyone. The token is
	// taken from the fragment as the page opens and dropped from the address bar at once (auth-design §3.2 step 4, §1.3,
	// [S5]), so it never reaches a log, a Referer or the history; it is kept in memory only.
	import { takeLinkToken } from '#lib/auth/client.ts';
	import ClaimPage from '#lib/components/auth/ClaimPage.svelte';

	const token = takeLinkToken({ location: window.location, history: window.history });
</script>

<ClaimPage {token} />
