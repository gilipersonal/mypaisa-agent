<script lang="ts">
	// What stands beside the picture on an asset's page (MA-501, 1b): the large figure of the date in front, of the part gone
	// near to or of a What if, what it is, and one sentence. At rest the figure is the record's own, with its pencil and
	// the file it was read from. Every figure and sentence is the api's.
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Clock from '@lucide/svelte/icons/clock';
	import X from '@lucide/svelte/icons/x';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Reel from '#lib/components/through/Reel.svelte';
	import { MASK } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { RecordEdit } from '#lib/wealth/records.ts';
	import Bits from '../Bits.svelte';
	import { IDS } from './ids.ts';
	import type { Said, Told } from './press.ts';

	let {
		said,
		edit,
		uid,
		title,
		editing,
		rested,
		back,
		short,
		told,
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
		/** What a correction of this figure came to, where its own line is out of sight: in the sheet at a phone's foot. That
		 * line says it to a screen reader. */
		told?: Told | undefined;
		onEdit: (field: string) => void;
		onBack: () => void;
	} = $props();

	const TOLD = {
		saved: { word: 'Saved', tint: 'mp-add', icon: CircleCheck },
		waiting: { word: 'Waiting', tint: 'mp-pause', icon: Clock },
		refused: { word: 'Not sent', tint: 'mp-alertchip', icon: CircleX }
	} as const;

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
<div class="ap-nm" class:kept-word={told && !back}>
	<p>{said.name}</p>
	{#if back}
		<button type="button" class="ap-pill ap-home" aria-label={back.label} data-testid={IDS.back} onclick={onBack}>
			<X class="lc" aria-hidden="true" /><span>{back.text}</span>
		</button>
	{:else if told}
		{@const { word, tint, icon: Icon } = TOLD[told]}
		<span class="mp-chip chip-s {tint}" aria-hidden="true" data-told={told}><Icon class="lc" />{word}</span>
	{/if}
</div>
{#if !short && said.text.length > 0}<p class="ap-line" data-testid={TestIDs.pictureSay}>
		<Bits bits={said.text} />
	</p>{/if}

<style>
	/* no way back stands here, so its room is the word's: the name and it are on one line, and nothing under them moves */
	div.ap-nm.kept-word {
		gap: 0 8px;
		padding-right: 0;
	}
</style>
