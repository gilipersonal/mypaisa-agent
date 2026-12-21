<script lang="ts">
	// For the tests only (MA-452): a record's key details under Hide amounts on or off, with a row open in the one
	// editor, so a test can render them and read what a member sees and what the markup holds.
	import Editor from '#lib/components/correct/Editor.svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { fromRecord } from '#lib/wealth/edit.ts';
	import type { KeyDetail, RecordEdit } from '#lib/wealth/records.ts';
	import KeyDetails from './KeyDetails.svelte';
	import { CopyState, type CopyPhase } from './key-details.svelte.ts';

	let {
		on,
		rows,
		aside = 'tap a detail to correct it',
		foot,
		editing,
		phase = 'idle'
	}: {
		on: boolean;
		rows: KeyDetail[];
		aside?: string;
		foot?: string;
		editing?: string;
		phase?: CopyPhase;
	} = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
	const copy = new CopyState({ write: () => Promise.resolve(), later: () => undefined, cancel: () => undefined });
	// svelte-ignore state_referenced_locally
	copy.phase = phase;
</script>

<KeyDetails
	uid="s"
	index={3}
	title="Key details"
	{aside}
	{rows}
	{foot}
	{editing}
	{copy}
	onEdit={() => undefined}
	onOpenFile={() => undefined}
>
	{#snippet editor(edit: RecordEdit)}
		<Editor edit={fromRecord(edit, 'MIS 5 yrs · Post Office')} onSave={() => undefined} onCancel={() => undefined} />
	{/snippet}
</KeyDetails>
