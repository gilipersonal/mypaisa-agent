<script lang="ts">
	// For the tests only (MA-201): the one editor, a figure's pencil and a saved line under Hide amounts on or off, so a
	// test can render them and read what a member sees and what the markup holds.
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import type { FigureEdit, KeptLine } from '#lib/wealth/edit.ts';
	import type { Saved } from '#lib/wealth/projection.ts';
	import EditFigure from './EditFigure.svelte';
	import Editor from './Editor.svelte';
	import SavedLine from './SavedLine.svelte';

	let {
		on,
		edit,
		error,
		busy = false,
		saved
	}: { on: boolean; edit: FigureEdit; error?: string; busy?: boolean; saved?: Saved | KeptLine } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
</script>

<EditFigure id="f" label="Correct {edit.title}" open={true} onclick={() => undefined}>
	{maskAmounts(edit.before, on)}
</EditFigure>
<Editor {edit} {error} {busy} onSave={() => undefined} onCancel={() => undefined} />
{#if saved}<SavedLine {saved} />{/if}
