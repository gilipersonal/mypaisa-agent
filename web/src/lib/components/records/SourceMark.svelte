<script lang="ts">
	// Where a figure came from (MA-463, the pick 1a; board Web v4 · History and files): a small picture with its number,
	// a button that opens the file; "Typed in"; or an amber Estimate. A file the reader may not open says so and is no
	// button. `day` names the figure when the button is read aloud, by its day or its label: never an amount.
	import FileText from '@lucide/svelte/icons/file-text';
	import ImageIcon from '@lucide/svelte/icons/image';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { RowSource } from '#lib/wealth/records.ts';
	import { fileWords, useKeptFiles, viewerFileOf } from './kept-files.ts';
	import { isPhoto, type ViewerFile } from './viewer.svelte.ts';

	let {
		source,
		day,
		figure,
		small = false,
		pressed,
		onOpen
	}: {
		source: RowSource;
		day: string;
		/** The figure's id among what the file gave: its line is lit. A detail's comes with its source (`mark`). */
		figure?: string;
		small?: boolean;
		/** In the whole history: whether this row's picture is the one beside the list. */
		pressed?: boolean;
		/** Opens the file somewhere other than full size over the page. */
		onOpen?: (file: ViewerFile, opener: HTMLElement) => void;
	} = $props();

	const kept = useKeptFiles();
	const file = $derived(viewerFileOf(kept?.(), source, figure ?? source.mark));
</script>

{#if source.kind === 'estimate'}
	<span class="mp-chip chip-s mp-pause hsrc">Estimate</span>
{:else if source.kind === 'typed'}
	<span class="hsrc hsrc-t">Typed in</span>
{:else if file}
	{@const it = file}
	<button
		type="button"
		class="hsrc hsrc-b"
		class:small
		aria-label="{day}: open {fileWords(it)}{source.changed ? ', corrected since' : ''}"
		aria-pressed={pressed}
		data-testid={TestIDs.sourceOpen}
		onclick={(e) => {
			(onOpen ?? kept?.().open)?.(it, e.currentTarget);
		}}
	>
		<span class="hth" aria-hidden="true">
			{#if isPhoto(it.name)}<ImageIcon class="lc" />{:else}<FileText class="lc" />{/if}
		</span>
		{#if source.n !== undefined}<span>{source.n}</span>{/if}
	</button>
{:else}
	<span class="hsrc hsrc-t">From a file</span>
{/if}
