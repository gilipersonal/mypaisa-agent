<script lang="ts">
	// Audit and Files (MA-184, picked 1a, Web v4 · Audit, activity and files 1a; MA-79, MA-149, MA-40): the list is
	// the page, newest first, in days: today open and every day before it one line (MA-381, option a). A row's whole story,
	// or a file's, is a page of its own at every width (MA-473: "The detail screen needs to hold the full screen"), on two
	// sides from 900 px of page; the way back over it finds the list as it was left, its days still open. The same address
	// holds at every width, so a link, Back and a resize keep the row. Files is the second view of the same page. Every member reads it; nothing is
	// created, corrected or deleted here: opening a file is the one thing that writes, and it writes only its own row.
	import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
	import { onMount } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ShieldX from '@lucide/svelte/icons/shield-x';
	import {
		NotYours,
		changesQuery,
		fileQuery,
		filesQuery,
		rowQuery,
		type AuditFilters,
		type DateRange
	} from '#lib/api/audit.ts';
	import { overviewQuery } from '#lib/api/queries.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { PAGE_ASKS } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import BackLink from './BackLink.svelte';
	import Failed from './Failed.svelte';
	import FileCard from './FileCard.svelte';
	import FileRows from './FileRows.svelte';
	import FileViewer from './FileViewer.svelte';
	import FilterBar from './FilterBar.svelte';
	import Nothing from './Nothing.svelte';
	import NotYoursCard from './NotYoursCard.svelte';
	import RowDetail from './RowDetail.svelte';
	import RowList from './RowList.svelte';
	import DetailSkeleton from './DetailSkeleton.svelte';
	import ListSkeleton from './ListSkeleton.svelte';
	import { useAudit } from './context.ts';
	import { capOf } from './fold.ts';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { placeQuery, readPlace, type AuditPlace, type AuditTab } from './view.ts';
	import '#lib/styles/audit.css';

	const source = useAudit();
	const wealth = useWealth();
	const choice = useHeaderChoice();
	const shell = useShell();
	const width = new PageWidth();
	const phone = new MediaQuery('(max-width: 599px)', false);
	onMount(() => width.follow(document.getElementById('main')));

	const place = $derived(readPlace(page.url.searchParams));
	const cap = $derived(capOf(width.width));
	const files = $derived(place.tab === 'files');

	// whose view the header's pill names: the household, or a member's records
	const overview = createQuery(() => ({
		...overviewQuery(wealth, choice.view, choice.currency),
		placeholderData: keepPreviousData
	}));
	const changes = createQuery(() => ({
		...changesQuery(source, choice.view, place.filters),
		enabled: !files,
		placeholderData: keepPreviousData
	}));
	const fileList = createQuery(() => ({
		...filesQuery(source, choice.view, place.filters),
		enabled: files,
		placeholderData: keepPreviousData
	}));
	const list = $derived(files ? fileList : changes);

	const row = createQuery(() => ({ ...rowQuery(source, place.row ?? 0), enabled: !files && place.row !== null }));
	const file = createQuery(() => ({ ...fileQuery(source, place.file ?? ''), enabled: files && place.file !== null }));

	/** A row or a file asked for has the page to itself at every width (MA-473). */
	const solo = $derived(files ? place.file !== null : place.row !== null);
	/** The list has been drawn: it stays, hidden, while one of its rows is open. */
	let listed = $state(false);
	$effect(() => {
		if (!solo) listed = true;
	});
	const nothing = $derived(files ? fileList.data?.nothing : changes.data?.nothing);
	const alert = $derived(files ? fileList.data?.alert : changes.data?.alert);
	const listTitle = $derived(
		changes.data?.days.flatMap((d) => d.items).find((r) => r.id === place.row)?.title ?? `Row #${String(place.row)}`
	);

	let opener: HTMLElement | null = null;

	function href(next: AuditPlace) {
		const q = placeQuery(next);
		return q ? resolve(`/audit?${q}`) : resolve('/audit');
	}

	/** A filter replaces the address; a row's own page is pushed, so Back returns to the list. */
	async function go(next: AuditPlace, push = false) {
		await goto(href(next), { replace: !push, reset: push });
	}

	function setFilters(filters: AuditFilters) {
		void go({ ...place, filters, row: null, file: null });
	}

	function setTab(tab: AuditTab) {
		if (tab === place.tab) return;
		const range: DateRange = tab === 'files' ? { kind: 'all' } : { kind: 'week' };
		void go({ tab, filters: { who: null, record: null, range }, row: null, file: null, open: null });
	}

	function chooseRow(id: number) {
		void go({ ...place, row: id }, true);
	}

	function chooseFile(id: string) {
		void go({ ...place, file: id }, true);
	}

	function openFile(id: string, from: HTMLElement | null) {
		opener = from;
		void go({ ...place, open: id });
	}

	function closeFile() {
		const back = opener;
		void go({ ...place, open: null }).then(() => {
			back?.focus();
		});
	}

	function preview(f: AuditFilters): Promise<number> {
		return (files ? source.files(choice.view, f) : source.changes(choice.view, f)).then((l) => l.total);
	}

	const wayBack = $derived({
		label: files ? 'All files' : 'All changes',
		href: href({ ...place, row: null, file: null, open: null })
	});
	const failedTitle = $derived(files ? 'Files could not be loaded' : 'Audit could not be loaded');
</script>

{#snippet seg()}
	<div class="mp-seg au-seg" role="group" aria-label="View">
		<button
			type="button"
			class="mp-seg-i"
			class:on={!files}
			aria-pressed={!files}
			onclick={() => {
				setTab('changes');
			}}
		>
			Changes
		</button>
		<button
			type="button"
			class="mp-seg-i"
			class:on={files}
			aria-pressed={files}
			onclick={() => {
				setTab('files');
			}}
		>
			Files
		</button>
	</div>
{/snippet}

{#snippet back()}
	<a class="au-crumb" href={href({ ...place, row: null, file: null, open: null })}>
		<ChevronLeft class="lc" aria-hidden="true" />{files ? 'Files' : 'Audit'}
	</a>
{/snippet}

<div class="mp-pagepad au">
	{#if solo && !width.wide}
		<header class="mp-pagehead au-solohead">
			<div class="ttlwrap">
				{@render back()}
				{#if files}
					<h1 id="page-title" class="au-solo-t">{file.data?.name ?? 'File'}</h1>
					<p class="mp-foot mp-ink2 pp">{file.data?.facts ?? ' '}</p>
				{:else}
					<h1 id="page-title" class="au-solo-t">{row.data?.heading ?? listTitle}</h1>
					<p class="mp-foot mp-ink2 pp">
						{row.data ? `${row.data.about} · row #${String(row.data.id)}` : `row #${String(place.row)}`}
					</p>
				{/if}
			</div>
			<HeaderControls
				views={overview.data?.views}
				rate={overview.data?.hero.rate}
				ask={files ? PAGE_ASKS.files : PAGE_ASKS.audit}
			/>
		</header>
	{:else}
		<header class="mp-pagehead">
			<div class="ttlwrap">
				<h1 id="page-title" class="mp-large">Audit</h1>
				<p class="mp-foot mp-ink2 pp">
					{list.data?.sub ?? 'Every change to the records, newest first'}
				</p>
			</div>
			<HeaderControls
				views={overview.data?.views}
				rate={overview.data?.hero.rate}
				ask={files ? PAGE_ASKS.files : PAGE_ASKS.audit}
			/>
		</header>
	{/if}
	<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
	<PauseBanner />
	{#if solo}
		<div class="au-solobody">
			{#if width.wide && !(files ? file.data : row.data)}
				<BackLink to={wayBack} />
			{/if}
			{#if files}
				{#if file.data}
					<FileCard
						file={file.data}
						wide={width.wide}
						back={wayBack}
						onOpen={openFile}
						onRead={(id: string) => shell.readFile?.(id)}
					/>
				{:else if file.error instanceof NotYours}
					<NotYoursCard what="file" back={{ label: 'Back to your files', href: href({ ...place, file: null }) }} />
				{:else if file.error}
					<Failed
						title="This file’s story could not be loaded"
						text="The file itself is safe. Nothing was changed."
						onRetry={() => void file.refetch()}
					/>
				{:else}
					<DetailSkeleton wide={width.wide} />
				{/if}
			{:else if row.data}
				<RowDetail detail={row.data} wide={width.wide} back={wayBack} onOpen={openFile} />
			{:else if row.error instanceof NotYours}
				<NotYoursCard what="row" back={{ label: 'Back to your rows', href: href({ ...place, row: null }) }} />
			{:else if row.error}
				<Failed
					title="This row’s story could not be loaded"
					text="The row itself is safe, and so is its file. Nothing was changed."
					onRetry={() => void row.refetch()}
				/>
			{:else}
				<DetailSkeleton wide={width.wide} />
			{/if}
		</div>
	{/if}
	{#if !solo || listed}
		<div class="contents" hidden={solo}>
			{#if list.error && !list.data}
				<Failed
					title={failedTitle}
					text="Your records are safe. Nothing was changed."
					onRetry={() => void list.refetch()}
				/>
			{:else}
				<FilterBar
					tab={place.tab}
					filters={place.filters}
					menus={list.data?.menus}
					count={list.data?.count}
					short={list.data?.short}
					compact={phone.current}
					hideFilters={nothing?.kind === 'none-yet'}
					{seg}
					{preview}
					onChange={setFilters}
				/>

				{#if alert}
					<div class="au-abanner" role="alert">
						<ShieldX class="lc" aria-hidden="true" />
						<div class="au-ab-t">
							<span class="mp-hl">{alert.title}</span>
							<p class="mp-sub">{alert.text}</p>
						</div>
						<a
							class="au-lnk au-ab-l"
							href={href({
								tab: 'changes',
								filters: { who: null, record: null, range: { kind: 'all' } },
								row: alert.row,
								file: null,
								open: null
							})}
						>
							Open row #{alert.row}<ChevronRight class="lc" aria-hidden="true" />
						</a>
					</div>
				{/if}

				{#if nothing}
					<Nothing
						{nothing}
						{files}
						onWiden={(range: DateRange) => {
							setFilters({ ...place.filters, range });
						}}
						onClear={() => {
							setFilters({ who: null, record: null, range: files ? { kind: 'all' } : { kind: 'week' } });
						}}
						onChat={() => {
							shell.openChat();
						}}
					/>
				{:else}
					<div class="mp-cols au-cols">
						<div class="mp-col au-listcol">
							{#if files && fileList.data}
								<FileRows days={fileList.data.days} {cap} onChoose={chooseFile} />
							{:else if !files && changes.data}
								<RowList days={changes.data.days} {cap} onChoose={chooseRow} />
							{:else}
								<ListSkeleton kind={files ? 'files' : 'rows'} />
							{/if}
						</div>
					</div>
				{/if}
			{/if}
		</div>
	{/if}
	<p class="sr-only" aria-live="polite">
		{list.isPending ? (files ? 'Reading the files…' : 'Reading the rows…') : ''}
	</p>
</div>

{#if place.open}
	<FileViewer id={place.open} stacked={!width.wide} onClose={closeFile} />
{/if}
