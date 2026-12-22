<script lang="ts">
	// For the tests only (MA-463, MA-464): a whole history, or the marks under an XIRR, inside the shell's privacy and
	// the record's kept files, so a test can render it and read what a member sees and hears.
	import Editor from '#lib/components/correct/Editor.svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { fromRecord } from '#lib/wealth/edit.ts';
	import type { History, RecordEdit, XirrWorking } from '#lib/wealth/records.ts';
	import HistoryList from './HistoryList.svelte';
	import { provideKeptFiles, type KeptFiles } from './kept-files.ts';
	import type { FileViewerState } from './viewer.svelte.ts';
	import XirrSteps from './XirrSteps.svelte';

	let {
		history,
		working,
		files,
		pane,
		covers,
		editing,
		admin = false,
		on = false
	}: {
		history?: History;
		working?: XirrWorking;
		files?: KeptFiles;
		pane?: FileViewerState | undefined;
		covers?: boolean | undefined;
		editing?: string;
		admin?: boolean;
		on?: boolean;
	} = $props();
	providePrivacy(
		new PrivacyMode({ getItem: () => (on ? '1' : null), setItem: () => undefined, removeItem: () => undefined })
	);
	// svelte-ignore state_referenced_locally (a test renders one case once)
	if (files) provideKeptFiles(() => files);
</script>

{#snippet editor(edit: RecordEdit)}
	<Editor edit={fromRecord(edit, 'Stocks and Shares ISA')} onSave={() => undefined} onCancel={() => undefined} />
{/snippet}
{#snippet after(fields: readonly string[])}<i data-keeps={fields.join(' ')}></i>{/snippet}

{#if history}
	<HistoryList
		{history}
		{pane}
		{covers}
		uid="s"
		{editing}
		onEdit={admin ? () => undefined : undefined}
		editor={admin ? editor : undefined}
		{after}
	/>
{/if}
{#if working}<XirrSteps {working} />{/if}
