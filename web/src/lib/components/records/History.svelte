<script lang="ts">
	// The button under a record's events or payments that opens its whole history over the page (MA-464, the pick 1a):
	// from 600 px a dialog, 560 px wide and 960 with a file beside the list; under 600 px a sheet from the bottom, the
	// file sliding over the list, where a swipe down on its grabber closes it. Escape puts the file away first, then the
	// history, and the focus goes back to where it was. Nothing here leads to Activity, which is the log alone.
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { TestIDs } from '#lib/test-ids.ts';
	import Popup from '#lib/components/lists/Popup.svelte';
	import '#lib/styles/viewer.css';
	import type { History, RecordEdit } from '#lib/wealth/records.ts';
	import HistoryList from './HistoryList.svelte';
	import { useKeptFiles } from './kept-files.ts';
	import { FileViewerState } from './viewer.svelte.ts';

	let {
		history,
		uid,
		editing,
		onEdit,
		editor,
		after,
		label = history.open,
		testid = TestIDs.historyOpen,
		open = $bindable(false)
	}: {
		history: History;
		uid: string;
		editing?: string | undefined;
		onEdit?: (field: string) => void;
		editor?: Snippet<[RecordEdit]>;
		after?: Snippet<[readonly string[]]>;
		/** The button's words, when they are not the api's. */
		label?: string | undefined;
		testid?: string;
		open?: boolean;
	} = $props();

	const kept = useKeptFiles();
	const pane = kept
		? new FileViewerState({
				ask: (id, from) => kept().parts.ask(id, from),
				save: (url, name) => {
					kept().parts.save(url, name);
				},
				now: () => kept().parts.now()
			})
		: undefined;
	/** Under 900 px there is no room for the file beside the list: it covers it. */
	const covers = new MediaQuery('(max-width: 899px)', false);
	/** Puts the file away and gives the focus back to its mark: the list's own. */
	let hide: (() => void) | undefined = $state();

	$effect(() => {
		if (!open) pane?.close();
	});
</script>

<Popup
	{label}
	title={history.title}
	{testid}
	wide={pane?.isOpen === true}
	bind:open
	onEscape={() => {
		if (!pane?.isOpen) return false;
		hide?.();
		return true;
	}}
>
	{#snippet children(shut)}
		<HistoryList
			bind:hide
			{history}
			{pane}
			covers={covers.current}
			{uid}
			{editing}
			{onEdit}
			{editor}
			{after}
			onClose={shut}
		/>
	{/snippet}
</Popup>
