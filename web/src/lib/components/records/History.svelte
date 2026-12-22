<script lang="ts">
	// The button under a record's events or payments that opens its whole history over the page (MA-464, the pick 1a):
	// from 600 px a dialog, 560 px wide and 960 with a file beside the list; under 600 px a sheet from the bottom, the
	// file sliding over the list, where a swipe down on its grabber closes it. Escape puts the file away first, then the
	// history, and the focus goes back to where it was. Nothing here leads to Activity, which is the log alone.
	import { Dialog } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/history.css';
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
		open = $bindable(false)
	}: {
		history: History;
		uid: string;
		editing?: string | undefined;
		onEdit?: (field: string) => void;
		editor?: Snippet<[RecordEdit]>;
		after?: Snippet<[readonly string[]]>;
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

	let swipeFrom: number | undefined;
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger class="mp-btn mp-btn-plain iv-more min-h-11" data-testid={TestIDs.historyOpen}>
		{history.open}
	</Dialog.Trigger>
	<Dialog.Portal>
		<Dialog.Overlay class="mp-scrim vscrim" />
		<Dialog.Content
			class="mp hm {pane?.isOpen ? 'wide' : ''}"
			aria-label={history.title}
			onEscapeKeydown={(e: KeyboardEvent) => {
				if (!pane?.isOpen) return;
				e.preventDefault();
				hide?.();
			}}
		>
			<div
				class="hgrab"
				aria-hidden="true"
				onpointerdown={(e) => {
					swipeFrom = e.clientY;
					e.currentTarget.setPointerCapture(e.pointerId);
				}}
				onpointerup={(e) => {
					if (swipeFrom !== undefined && e.clientY - swipeFrom > 60) open = false;
					swipeFrom = undefined;
				}}
				onpointercancel={() => (swipeFrom = undefined)}
			>
				<div class="mp-grabber"></div>
			</div>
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
				onClose={() => (open = false)}
			/>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
