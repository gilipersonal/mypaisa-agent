<script lang="ts">
	// For the tests only (MA-309): one row's detail, inside a shell whose compose is recorded, or drawn on its own.
	import type { RowDetail as Detail } from '#lib/api/audit.ts';
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import RowDetail from './RowDetail.svelte';

	let {
		detail,
		shell = true,
		composed = [],
		wide = false,
		back
	}: {
		detail: Detail;
		shell?: boolean;
		composed?: string[];
		wide?: boolean;
		back?: { href: string; label: string };
	} = $props();
	providePrivacy(new PrivacyMode(undefined));
	// svelte-ignore state_referenced_locally
	if (shell)
		provideShell({
			openChat: () => undefined,
			compose: (question) => {
				composed.push(question);
			},
			attachFile: () => undefined
		});
</script>

<RowDetail {detail} {wide} {back} onOpen={() => undefined} />
