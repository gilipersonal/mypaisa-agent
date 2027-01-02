<script lang="ts">
	// For the tests only (MA-489): an asset's page inside the shell's privacy, its actions and a queue of corrections the test
	// fills, so a test can draw one that waits or was refused; or, with a field in `editing`, the page alone.
	import { QueryClient, setQueryClientContext } from '@tanstack/svelte-query';
	import type { CorrectionQueue } from '#lib/components/correct/queue.svelte.ts';
	import { provideCorrections } from '#lib/components/correct/queue.svelte.ts';
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { provideAdminFlag } from '#lib/components/shell/role.ts';
	import { provideWealth } from '#lib/components/wealth/context.ts';
	import { StubHousehold } from '#lib/stub/household.ts';
	import { StubWealthSource } from '#lib/stub/source.ts';
	import type { Picture } from '#lib/wealth/picture.ts';
	import type { RecordEdit, RecordSheet } from '#lib/wealth/records.ts';
	import { browserCopy, CopyState } from '../key-details.svelte.ts';
	import Sheet from '../Sheet.svelte';
	import AssetPage from '../through/AssetPage.svelte';

	let {
		sheet,
		queue,
		hidden = false,
		editing,
		onBack = () => undefined
	}: {
		sheet: RecordSheet & { picture: Picture };
		queue: CorrectionQueue;
		hidden?: boolean;
		editing?: string;
		onBack?: (field: string) => void;
	} = $props();

	setQueryClientContext(new QueryClient());
	provideWealth(new StubWealthSource(new StubHousehold()));
	provideAdminFlag(true);
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
	// svelte-ignore state_referenced_locally (a case is drawn once, as it was asked for)
	{
		const kept = hidden ? '1' : null;
		provideCorrections(queue);
		providePrivacy(new PrivacyMode({ getItem: () => kept, setItem: () => undefined, removeItem: () => undefined }));
	}
	const back = { href: '/assets', label: 'All assets' } as const;
	const nothing = () => undefined;
</script>

{#snippet value()}{/snippet}
{#snippet editor(edit: RecordEdit)}{edit.label}{/snippet}

{#if editing === undefined}
	<Sheet {sheet} {back} />
{:else}
	<AssetPage
		{sheet}
		picture={sheet.picture}
		uid="s"
		{back}
		{editing}
		copy={new CopyState(browserCopy())}
		onEdit={nothing}
		onCancel={nothing}
		{onBack}
		onOpenFile={nothing}
		{value}
		valueTold={undefined}
		{editor}
		after={value}
		files={value}
	/>
{/if}
