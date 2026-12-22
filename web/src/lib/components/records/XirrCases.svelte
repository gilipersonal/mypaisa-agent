<script lang="ts">
	// For the tests only (MA-217, 2c): the method mark in a row, the chip on a record, its working and the summary's card,
	// drawn inside the shell's privacy and actions, under Hide amounts on or off, so a test can render them and read what
	// a member sees. The chat's asks are recorded in `asked`.
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import MethodsCard from './MethodsCard.svelte';
	import RecordRow from './RecordRow.svelte';
	import XirrChip from './XirrChip.svelte';
	import XirrWorking from './XirrWorking.svelte';
	import type { XirrCase } from './xirr-cases.ts';

	let { on, c, asked = [] }: { on: boolean; c: XirrCase; asked?: string[] } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
	provideShell({
		openChat: (q) => {
			if (q !== undefined) asked.push(q);
		},
		compose: () => undefined,
		attachFile: () => undefined
	});
</script>

{#if c.kind === 'row'}<RecordRow row={c.row} base="/assets" chosen={undefined} />{:else if c.kind === 'chip'}<XirrChip
		chip={c.chip}
		{...c.beside === undefined ? {} : { beside: c.beside }}
	/>{:else if c.kind === 'working'}<XirrWorking
		working={c.working}
		onOffer={(ask: string) => asked.push(ask)}
	/>{:else}<MethodsCard methods={c.methods} />{/if}
