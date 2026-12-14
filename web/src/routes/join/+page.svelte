<script lang="ts">
	// An invite link (MA-185, 1b; MA-32): `/join#t=<token>`, drawn without the app's shell, for anyone, signed in or not.
	// The token is taken from the fragment as the page opens and dropped from the address bar at once (auth-design §1.3,
	// [S5]); it is kept in memory only. Until MA-32 reads invites from the api, the invite is the stub's
	// (#lib/auth/invite.ts): `used`, `expired` and `cancelled` show a link that no longer works, `viewer` a viewer's invite.
	import { takeLinkToken } from '#lib/auth/client.ts';
	import JoinPage from '#lib/components/auth/JoinPage.svelte';

	const token = takeLinkToken({ location: window.location, history: window.history });
</script>

<JoinPage token={token ?? ''} />
