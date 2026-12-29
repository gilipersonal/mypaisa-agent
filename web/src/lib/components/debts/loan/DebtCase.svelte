<script lang="ts">
	// For the tests only (MA-496): a debt's own page as Sheet.svelte draws it, with the shell's privacy and its chat.
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import type { RecordEdit } from '#lib/wealth/records.ts';
	import Debt from './Debt.svelte';
	import type { DrawnSheet, PictureModule } from './picture.ts';

	let {
		sheet,
		picture,
		hidden = false,
		editing
	}: { sheet: DrawnSheet; picture?: PictureModule; hidden?: boolean; editing?: string } = $props();
	providePrivacy(
		new PrivacyMode({ getItem: () => (hidden ? '1' : null), setItem: () => undefined, removeItem: () => undefined })
	);
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
</script>

<Debt
	{sheet}
	{picture}
	uid="d"
	back={{ href: '/debts', label: 'All debts' }}
	{editing}
	copy={{ copied: undefined, copy: () => Promise.resolve() } as never}
	onEdit={() => undefined}
	onCancel={() => undefined}
	onBack={() => undefined}
	onOpenFile={() => undefined}
>
	{#snippet value()}<i data-frame="value"></i>{/snippet}
	{#snippet editor(edit: RecordEdit)}<i data-frame="editor {edit.field}"></i>{/snippet}
	{#snippet after(fields: readonly string[])}<i data-frame="after {fields.join(' ')}"></i>{/snippet}
	{#snippet files()}<i data-frame="files"></i>{/snippet}
</Debt>
