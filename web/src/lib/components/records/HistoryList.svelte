<script lang="ts">
	// A record's whole history (MA-464, the pick 1a; board Web v4 · History and files): one list, newest first, that
	// scrolls under its year's heading, a jump to any year, and what it was worked out from or how many rows each kind of
	// source gave. A row read from a file carries its mark; tapped, the file opens beside the list (over it where there
	// is no room), its line lit, and every row it gave is tinted. An admin corrects a row in place, as on the sheet.
	import { tick, type Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FileText from '@lucide/svelte/icons/file-text';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import X from '@lucide/svelte/icons/x';
	import EditFigure from '#lib/components/correct/EditFigure.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { History, HistoryRow, RecordEdit } from '#lib/wealth/records.ts';
	import Bits from './Bits.svelte';
	import { fileWords, useKeptFiles, viewerFileOf } from './kept-files.ts';
	import Money from './Money.svelte';
	import SourceMark from './SourceMark.svelte';
	import WayMark from './WayMark.svelte';
	import { isPhoto, type FileViewerState, type ViewerFile } from './viewer.svelte.ts';
	import ViewerStage from './ViewerStage.svelte';

	let {
		history,
		pane,
		covers = false,
		uid,
		editing,
		onEdit,
		editor,
		after,
		onClose,
		hide = $bindable()
	}: {
		history: History;
		/** The file beside the list: its own viewer, so each opening is asked for and logged as any other. */
		pane?: FileViewerState | undefined;
		/** The file covers the list, for want of room beside it. */
		covers?: boolean | undefined;
		uid: string;
		editing?: string | undefined;
		onEdit?: ((field: string) => void) | undefined;
		editor?: Snippet<[RecordEdit]> | undefined;
		after?: Snippet<[readonly string[]]> | undefined;
		onClose?: () => void;
		/** Puts the file away; the list gives it, for Escape. */
		hide?: (() => void) | undefined;
	} = $props();

	const privacy = usePrivacy();
	const kept = useKeptFiles();
	const marked = $derived(history.years.some((y) => y.rows.some((r) => r.source)));
	const slip = $derived(viewerFileOf(kept?.(), history.worked?.source));
	const shown = $derived(pane?.isOpen === true ? pane.file : undefined);

	/** The row whose mark was tapped. */
	let chosen = $state<HistoryRow | undefined>();
	let year = $state<string | undefined>();
	const now = $derived(year ?? history.years[0]?.label);
	let list: HTMLDivElement | undefined = $state();
	let back: HTMLButtonElement | undefined = $state();
	let opener: HTMLElement | undefined;

	async function show(file: ViewerFile, from: HTMLElement, row?: HistoryRow) {
		if (!pane) return;
		opener = from;
		chosen = row;
		pane.open(file);
		if (!covers) return;
		await tick();
		back?.focus();
	}

	/** Back to the list, and to the mark that was tapped. */
	function putAway() {
		pane?.close();
		chosen = undefined;
		void tick().then(() => {
			if (opener?.isConnected) opener.focus();
		});
	}
	hide = putAway;

	const heads = () => [...(list?.querySelectorAll<HTMLElement>('[data-year]') ?? [])];
	function jump(label: string) {
		const at = heads().find((h) => h.dataset.year === label);
		if (list && at) list.scrollTop = at.offsetTop;
	}
	function scrolled() {
		if (!list) return;
		const top = list.scrollTop + 20;
		const end = list.scrollTop + list.clientHeight >= list.scrollHeight - 2;
		const all = heads();
		year = (end && list.scrollTop > 0 ? all.at(-1) : all.filter((h) => h.offsetTop <= top).at(-1))?.dataset.year;
	}
</script>

{#snippet pencil(row: HistoryRow, edit: RecordEdit, what: 'amount' | 'date', figure: Snippet)}
	<EditFigure
		id="{uid}-e-{edit.field}"
		label="Correct the {what} of the payment of {row.on}"
		open={false}
		onclick={() => {
			onEdit?.(edit.field);
		}}
	>
		{@render figure()}
	</EditFigure>
{/snippet}

{#snippet line(row: HistoryRow)}
	{@const edits = onEdit && editor ? row.edits : undefined}
	{@const edit = edits && [edits.amount, edits.day].find((e) => e.field === editing)}
	{@const ofShown = shown !== undefined && row.source?.file === shown.id}
	<li class="hr" class:marked class:of={ofShown} class:on={ofShown && chosen?.id === row.id} class:ed={edit}>
		{#if edit && editor}
			<div class="hed">{@render editor(edit)}</div>
		{:else}
			{#snippet day()}{row.day}{/snippet}
			{#snippet fig()}<Money fig={row.fig} />{/snippet}
			<span class="hd">
				{#if edits}{@render pencil(row, edits.day, 'date', day)}{:else}{row.day}{/if}
			</span>
			<span class="hw">
				{#if row.way}<WayMark way={row.way} small />{/if}{row.what}
			</span>
			<span class="ha nowrap{row.way ? ` way way-${row.way}` : ''}">
				{#if edits}{@render pencil(row, edits.amount, 'amount', fig)}{:else}{@render fig()}{/if}
			</span>
			{#if row.source}
				<SourceMark
					source={row.source}
					day={row.on}
					figure={row.id}
					pressed={ofShown && chosen?.id === row.id}
					onOpen={(file: ViewerFile, from: HTMLElement) => void show(file, from, row)}
				/>
			{/if}
		{/if}
		{#if row.edits && after}
			<div class="hafter">{@render after([row.edits.amount.field, row.edits.day.field])}</div>
		{/if}
	</li>
{/snippet}

<div class="hx" class:open={shown !== undefined} data-testid={TestIDs.history}>
	<div class="hl" inert={covers && shown !== undefined}>
		<div class="hh">
			<div class="hh-t">
				<h2 class="m-0">{history.title}</h2>
				<p class="mp-foot mp-ink2 m-0"><Bits bits={history.sub} /></p>
			</div>
			<button type="button" class="iconbtn rnd" aria-label="Close" data-testid={TestIDs.historyClose} onclick={onClose}>
				<X class="lc" aria-hidden="true" />
			</button>
			{#if history.years.length > 1}
				<div class="hyrs" role="group" aria-label="Jump to a year">
					{#each history.years as y (y.label)}
						<button
							type="button"
							aria-pressed={now === y.label}
							data-testid={TestIDs.historyYear}
							onclick={() => {
								jump(y.label);
							}}
						>
							{y.label}
						</button>
					{/each}
				</div>
			{/if}
		</div>
		{#if history.worked}
			{@const from = history.worked}
			{#snippet facts()}
				<span class="hfrom-t"><b>{from.title}</b><span class="mp-ink2"><Bits bits={from.text} /></span></span>
			{/snippet}
			{#if slip}
				{@const file = slip}
				<button
					type="button"
					class="hfrom"
					data-testid={TestIDs.sourceOpen}
					onclick={(e) => void show(file, e.currentTarget)}
				>
					<span class="hth" aria-hidden="true">
						{#if isPhoto(file.name)}<ImageIcon class="lc" />{:else}<FileText class="lc" />{/if}
					</span>
					{@render facts()}
					<ChevronRight class="lc" aria-hidden="true" />
				</button>
			{:else}
				<div class="hfrom">{@render facts()}</div>
			{/if}
		{/if}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (a list that scrolls is reached and scrolled by the keyboard) -->
		<div class="hs" bind:this={list} tabindex="0" role="region" aria-label={history.title} onscroll={scrolled}>
			{#each history.years as y (y.label)}
				<section data-year={y.label}>
					<h3 class="hy"><span>{y.label}</span><span class="mp-ink2"><Bits bits={y.said} /></span></h3>
					<ul>
						{#each y.rows as r (r.id)}{@render line(r)}{/each}
					</ul>
				</section>
			{/each}
		</div>
		{#if history.foot.length > 0}<p class="hf mp-foot mp-ink2"><Bits bits={history.foot} /></p>{/if}
	</div>
	{#if pane && shown}
		{@const file = shown}
		<div class="hp" role="group" aria-label={file.label ?? file.name}>
			<div class="hp-h">
				<button
					bind:this={back}
					type="button"
					class="iconbtn rnd"
					aria-label={covers ? `Back to ${history.title.toLowerCase()}` : `Close ${fileWords(file)}`}
					data-testid={TestIDs.historyBack}
					onclick={putAway}
				>
					{#if covers}<ChevronLeft class="lc" aria-hidden="true" />{:else}<X class="lc" aria-hidden="true" />{/if}
				</button>
				<div class="hp-t">
					<h3 class="mp-sub mp-w6 m-0">{file.label ?? file.name}</h3>
					<p class="mp-foot mp-ink2 m-0">{file.note}</p>
				</div>
				<button
					type="button"
					class="iconbtn rnd"
					aria-label="Open {fileWords(file)} full size"
					data-testid={TestIDs.historyFull}
					onclick={(e) => kept?.().open(file, e.currentTarget)}
				>
					<Maximize2 class="lc" aria-hidden="true" />
				</button>
			</div>
			<ViewerStage viewer={pane} hidden={privacy.on} fill />
			{#if file.gave}
				<p class="hgave"><Check class="lc" aria-hidden="true" /><span><Bits bits={file.gave} /></span></p>
			{/if}
			{#if chosen?.source?.changed}
				<p class="mp-foot mp-ink2 m-0">
					The figure of {chosen.on} was corrected after this file was read, so the file shows the one before.
				</p>
			{/if}
		</div>
	{/if}
</div>
