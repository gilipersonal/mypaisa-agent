<script lang="ts">
	// For the tests only (MA-489, MA-501): a pension's or an account's graph inside the shell's privacy, so a test can read
	// what a member sees and hears of it.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Graph from './Graph.svelte';
	import type { HeldSheet } from './graph-samples.ts';

	let { sheet, near = null, masked = false }: { sheet: HeldSheet; near?: string | null; masked?: boolean } = $props();
	// svelte-ignore state_referenced_locally (a case is drawn once, as it was asked for)
	{
		const hidden = masked ? '1' : null;
		providePrivacy(new PrivacyMode({ getItem: () => hidden, setItem: () => undefined, removeItem: () => undefined }));
	}
</script>

<Graph draw={sheet.picture.draw} picture={sheet.picture} sections={sheet.sections} {near} {masked} />
