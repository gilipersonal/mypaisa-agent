<script lang="ts">
	// For the tests only (QA2-h6): what the shell says under the eye, in a mode the test has made.
	import HiddenNote from './HiddenNote.svelte';
	import { providePrivacy, type PrivacyMode } from './privacy.svelte.ts';

	let { mode }: { mode: PrivacyMode } = $props();
	// svelte-ignore state_referenced_locally
	providePrivacy(mode);
</script>

<HiddenNote />
