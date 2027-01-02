<script lang="ts" generics="Props extends Record<string, unknown>">
	// For the tests only (MA-501): one part of an asset's page inside the shell's privacy.
	import type { Component } from 'svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';

	let { part: Part, of, masked = false }: { part: Component<Props>; of: Props; masked?: boolean } = $props();
	// svelte-ignore state_referenced_locally (a case is drawn once, as it was asked for)
	{
		const hidden = masked ? '1' : null;
		providePrivacy(new PrivacyMode({ getItem: () => hidden, setItem: () => undefined, removeItem: () => undefined }));
	}
</script>

<Part {...of} />
