<script lang="ts">
	// For the tests only (MA-35): the pause's banner as a page draws it, with the shell's pause state given.
	import PauseBanner from './PauseBanner.svelte';
	import { providePause, type PauseState } from './pause.svelte.ts';

	let { pause }: { pause: PauseState } = $props();
	// svelte-ignore state_referenced_locally
	providePause(pause);
</script>

<PauseBanner />
