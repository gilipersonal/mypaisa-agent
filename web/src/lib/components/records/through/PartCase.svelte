<script lang="ts" generics="Props extends Record<string, unknown>">
	// For the tests only (MA-501): an asset's page, or one part of it, inside the shell's privacy and its actions.
	import type { Component } from 'svelte';
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';

	let { part: Part, of, masked = false }: { part: Component<Props>; of: Props; masked?: boolean } = $props();
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
	// svelte-ignore state_referenced_locally (a case is drawn once, as it was asked for)
	{
		const hidden = masked ? '1' : null;
		providePrivacy(new PrivacyMode({ getItem: () => hidden, setItem: () => undefined, removeItem: () => undefined }));
	}
</script>

<Part {...of} />
