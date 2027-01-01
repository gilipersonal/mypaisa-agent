<script lang="ts">
	// What stands beside the picture on an asset's page (MA-501, 1b): the large figure of the date in front, of the part gone
	// near to or of a What if, what it is, and one sentence. At rest the figure is the record's own, with its pencil and
	// the file it was read from. Every figure and sentence is the api's.
	import X from '@lucide/svelte/icons/x';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Reel from '#lib/components/through/Reel.svelte';
	import { MASK } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { RecordEdit } from '#lib/wealth/records.ts';
	import Bits from '../Bits.svelte';
	import { IDS } from './ids.ts';
	import type { Said } from './press.ts';

	let {
		said,
		edit,
		uid,
		title,
		editing,
		rested,
		back,
		short,
		onEdit,
		onBack
	}: {
		said: Said;
		/** The value's pencil, while its own figure is the one that stands here. */
		edit?: RecordEdit | undefined;
		uid: string;
		title: string;
		editing: string | undefined;
		rested: boolean;
		/** The way back from a part, a figure tried or another date. */
		back?: { text: string; label: string } | undefined;
		/** There is no room for the sentence here: the page says it elsewhere. */
		short: boolean;
		onEdit: (field: string) => void;
		onBack: () => void;
	} = $props();

	const privacy = usePrivacy();
	const fig = $derived(said.change ? { ...said.change.fig, pre: said.change.way === 'up' ? '▲ ' : '▼ ' } : said.fig);
	const words = $derived(said.counts && privacy.on ? MASK : said.words);
</script>

{#snippet figure()}
	<Reel {...fig ? { fig } : { text: words ?? '' }} {rested} live={false} />
{/snippet}

<div class="ap-fig">
	{#if edit && said.kind === 'date'}
		{@const field = edit.field}
		<EditFigure
			id="{uid}-e-{field}"
			label="Correct the value of {title}"
			open={editing === field}
			big
			onclick={() => {
				onEdit(field);
			}}
		>
			{@render figure()}
		</EditFigure>
	{:else if fig ?? words}
		{@render figure()}
	{/if}
</div>
<div class="ap-nm">
	<p>
		{#if said.about}About,
		{/if}{said.name}
	</p>
	{#if back}
		<button type="button" class="ap-pill ap-home" aria-label={back.label} data-testid={IDS.back} onclick={onBack}>
			<X class="lc" aria-hidden="true" /><span>{back.text}</span>
		</button>
	{/if}
</div>
{#if !short && said.text.length > 0}<p class="ap-line" data-testid={TestIDs.pictureSay}>
		<Bits bits={said.text} />
	</p>{/if}
