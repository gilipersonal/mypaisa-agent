<script lang="ts">
	// You (MA-32, picked 1a; MA-77, MA-172): the member's own sign-ins, devices, notes and leaving. `?state=` opens a
	// review state (#lib/stub/you.ts).
	import { page } from '$app/state';
	import YouPage from '#lib/components/you/YouPage.svelte';
</script>

<svelte:head><title>You · MyPaisa</title></svelte:head>

<YouPage search={page.url.search} />
