<script lang="ts">
	// For the tests only (MA-489): what a tile at the foot of an asset's page opens, drawn on its own, for a pop-up is drawn
	// only in a browser. The editor is the app's own, and `keeps` stands where a corrected row keeps its line.
	import Editor from '#lib/components/correct/Editor.svelte';
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { fromRecord } from '#lib/wealth/edit.ts';
	import type { FileRow, RecordEdit, RecordSheet } from '#lib/wealth/records.ts';
	import Ledger from '../Ledger.svelte';
	import Opened from './Opened.svelte';
	import { partsOf, type Over } from './page.ts';

	let {
		sheet,
		what,
		editing,
		masked = false
	}: { sheet: RecordSheet; what: Over; editing?: string | undefined; masked?: boolean } = $props();
	// svelte-ignore state_referenced_locally (a case is drawn once, as it was asked for)
	const hidden = masked ? '1' : null;
	providePrivacy(new PrivacyMode({ getItem: () => hidden, setItem: () => undefined, removeItem: () => undefined }));
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
	const picture = $derived(sheet.picture ?? { today: '2026-12-02', rest: [] });
	const parts = $derived(partsOf(sheet, picture));
</script>

{#snippet editor(edit: RecordEdit)}
	<Editor edit={fromRecord(edit, sheet.title)} onSave={() => undefined} onCancel={() => undefined} />
{/snippet}
{#snippet after(fields: readonly string[])}<i data-keeps={fields.join(' ')}></i>{/snippet}
{#snippet files(rows: readonly FileRow[])}{#each rows as r (r.name)}<p>{r.name}</p>{/each}{/snippet}
{#snippet ledger()}
	{#if parts.ledger}
		<Ledger
			section={parts.ledger.section}
			uid="s"
			index={parts.ledger.index}
			{editing}
			kept={undefined}
			onEdit={() => undefined}
			{editor}
			{after}
		/>
	{/if}
{/snippet}

<Opened
	{what}
	{parts}
	asks={picture.asks ?? []}
	uid="s"
	{editing}
	{masked}
	keeps={['nominee']}
	onEdit={() => undefined}
	onSay={() => undefined}
	{editor}
	{after}
	{files}
	{ledger}
/>
