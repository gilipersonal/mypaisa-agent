<script lang="ts">
	// The file behind a change, in a viewer over the page (MA-184, 1a; MA-149): its pages on the left, what was read
	// from it on the right, so an import can be checked against its statement line by line. Open asks for a link that
	// lasts five minutes, made only after the member's role is checked, and the opening is itself a row. The viewer is
	// a dialog: it opens with the focus on Close, holds the focus, turns the page with the arrows, and Esc closes it.
	// In a page under 900 px its panes stack in one scrolling dialog, and Close moves into the bar beside Download. It
	// stays in the page area, the sidebar in view. A link that has ended says so where the page was; a file a page
	// cannot draw (a spreadsheet) says why and offers Download. The file itself is never masked: it is the member's own.
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { Dialog } from 'bits-ui';
	import { onDestroy } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Clock from '@lucide/svelte/icons/clock';
	import Download from '@lucide/svelte/icons/download';
	import Eye from '@lucide/svelte/icons/eye';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';
	import TimerOff from '@lucide/svelte/icons/timer-off';
	import X from '@lucide/svelte/icons/x';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import { resolve } from '$app/paths';
	import { NotYours, auditKeys, fileQuery, type FileOpening } from '#lib/api/audit.ts';
	import FileTile from './FileTile.svelte';
	import Said from './Said.svelte';
	import { useAudit } from './context.ts';

	let {
		id,
		stacked,
		onClose
	}: {
		id: string;
		/** The page is under 900 px: the panes stack, and Close is in the bar. */
		stacked: boolean;
		onClose: () => void;
	} = $props();

	const source = useAudit();
	const queries = useQueryClient();
	const file = createQuery(() => fileQuery(source, id));

	const ZOOMS = [0.75, 1, 1.25, 1.5, 2] as const;
	let zoom = $state(1);
	let page = $state(0);
	let opening: FileOpening | undefined = $state();
	let ended = $state(false);
	let failed: 'refused' | 'failed' | undefined = $state();
	let close: HTMLButtonElement | undefined = $state();
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function openLink() {
		failed = undefined;
		ended = false;
		clearTimeout(timer);
		try {
			const link = await source.open(id);
			opening = link;
			ended = link.msLeft <= 0;
			if (!ended)
				timer = setTimeout(() => {
					ended = true;
				}, link.msLeft);
			await queries.invalidateQueries({ queryKey: auditKeys.all });
		} catch (e) {
			failed = e instanceof NotYours ? 'refused' : 'failed';
		}
	}

	void openLink();

	// The viewer opens with the focus on Close, wherever Close is drawn once the file is read.
	let focused = false;
	$effect(() => {
		if (close && !focused) {
			focused = true;
			close.focus();
		}
	});
	onDestroy(() => {
		clearTimeout(timer);
	});

	const pages = $derived(file.data?.pages ?? []);
	const viewable = $derived(pages.length > 0);
	const ready = $derived(opening !== undefined && !ended && failed === undefined);
	const many = $derived(pages.length > 1 && !(file.data?.picture ?? false));

	function turn(step: number) {
		page = Math.min(pages.length - 1, Math.max(0, page + step));
	}

	function zoomBy(step: number) {
		const at = ZOOMS.indexOf(zoom as (typeof ZOOMS)[number]);
		zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, at + step))] ?? 1;
	}

	/** The arrows turn the page, unless the focus is in something that takes them. */
	function onkeydown(event: KeyboardEvent) {
		if (!ready || !many) return;
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		turn(event.key === 'ArrowRight' ? 1 : -1);
	}
</script>

{#snippet closeButton()}
	<button bind:this={close} type="button" class="au-vbtn" aria-label="Close the file" onclick={onClose}>
		<X class="lc" aria-hidden="true" />
	</button>
{/snippet}

<Dialog.Root
	open={true}
	onOpenChange={(o: boolean) => {
		if (!o) onClose();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay class="au-vscrim" />
		<Dialog.Content
			class={stacked ? 'mp au-viewer stack' : 'mp au-viewer'}
			onOpenAutoFocus={(e: Event) => {
				e.preventDefault();
			}}
			onCloseAutoFocus={(e: Event) => {
				e.preventDefault();
			}}
			{onkeydown}
		>
			<div class="au-vprev">
				<div class="au-vtop">
					{#if file.data && !viewable}
						<span class="mp-foot mp-ink2 au-vnote">{file.data.shape ? `${file.data.shape} · ` : ''}not shown here</span>
					{:else}
						<div class="au-vgrp">
							{#if many}
								<button
									type="button"
									class="au-vbtn"
									aria-label="The page before"
									disabled={!ready || page === 0}
									onclick={() => {
										turn(-1);
									}}
								>
									<ChevronLeft class="lc" aria-hidden="true" />
								</button>
								<span class="mp-foot au-vpg" aria-live="polite">Page {page + 1} of {pages.length}</span>
								<button
									type="button"
									class="au-vbtn"
									aria-label="The next page"
									disabled={!ready || page >= pages.length - 1}
									onclick={() => {
										turn(1);
									}}
								>
									<ChevronRight class="lc" aria-hidden="true" />
								</button>
							{/if}
						</div>
					{/if}
					<div class="au-vgrp">
						{#if viewable && !stacked}
							<button
								type="button"
								class="au-vbtn"
								aria-label="Zoom out"
								disabled={!ready || zoom === ZOOMS[0]}
								onclick={() => {
									zoomBy(-1);
								}}
							>
								<ZoomOut class="lc" aria-hidden="true" />
							</button>
							<button
								type="button"
								class="au-vfit mp-foot"
								aria-label="Fit the page to the viewer"
								disabled={!ready}
								onclick={() => (zoom = 1)}
							>
								Fit
							</button>
							<button
								type="button"
								class="au-vbtn"
								aria-label="Zoom in"
								disabled={!ready || zoom === ZOOMS.at(-1)}
								onclick={() => {
									zoomBy(1);
								}}
							>
								<ZoomIn class="lc" aria-hidden="true" />
							</button>
						{/if}
						{#if viewable && ready && opening}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the file's own link, made by the api -->
							<a class="au-vbtn" href={opening.url} download={file.data?.name} aria-label="Download the file">
								<Download class="lc" aria-hidden="true" />
							</a>
						{:else if viewable}
							<button type="button" class="au-vbtn" aria-label="Download the file" disabled>
								<Download class="lc" aria-hidden="true" />
							</button>
						{/if}
						{#if stacked}{@render closeButton()}{/if}
					</div>
				</div>
				<div class="au-vstage">
					{#if failed === 'refused'}
						<div class="au-vmsg" role="alert">
							<div class="au-es-t">
								<h3 class="mp-hl">This file is not yours to open</h3>
								<p class="mp-sub mp-ink2">Nothing was opened, and no link was made.</p>
							</div>
						</div>
					{:else if failed === 'failed'}
						<div class="au-vmsg" role="alert">
							<div class="au-es-t">
								<h3 class="mp-hl">The file could not be fetched</h3>
								<p class="mp-sub mp-ink2">The file is kept; only this link failed.</p>
							</div>
							<button type="button" class="mp-btn mp-btn-tinted mp-btn-small" onclick={() => void openLink()}>
								<RotateCw class="lc" aria-hidden="true" />Try again
							</button>
						</div>
					{:else if ended && opening}
						<div class="au-vmsg" role="alert">
							<span class="mp-icontile mp-neutral" aria-hidden="true"><TimerOff class="lc lc-s" /></span>
							<div class="au-es-t">
								<h3 class="mp-hl">This link has ended</h3>
								<p class="mp-sub mp-ink2">
									It lasted five minutes, to {opening.until}. The file is kept; only the link ended.
								</p>
							</div>
							<button type="button" class="mp-btn mp-btn-primary mp-btn-small" onclick={() => void openLink()}>
								<Eye class="lc" aria-hidden="true" />Open again
							</button>
							<p class="mp-foot mp-ink2 pp">Open again checks your role, makes a new link and writes a new row.</p>
						</div>
					{:else if file.data && !viewable}
						<div class="au-vmsg">
							<FileTile tile={file.data.tile} picture={false} large />
							<div class="au-es-t">
								<h3 class="mp-hl">A {file.data.kind.toLowerCase()} can’t be shown here</h3>
								<p class="mp-sub mp-ink2">
									Download it to open it in your own app. The download uses the same five-minute link.
								</p>
							</div>
							{#if ready && opening}
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the file's own link, made by the api -->
								<a class="mp-btn mp-btn-primary mp-btn-small" href={opening.url} download={file.data.name}>
									<Download class="lc" aria-hidden="true" />Download
								</a>
							{/if}
						</div>
					{:else if ready && file.data}
						<img
							class="au-page"
							class:pic={file.data.picture}
							style:--z={zoom}
							src={pages[page]}
							alt={file.data.picture
								? `${file.data.name}, as it was sent`
								: `Page ${String(page + 1)} of ${String(pages.length)} of ${file.data.name}`}
						/>
					{:else}
						<div class="mp-skel au-page-skel" aria-hidden="true"></div>
						<p class="sr-only" aria-live="polite">Making a five-minute link to the file…</p>
					{/if}
				</div>
			</div>
			<div class="au-vside">
				<div class="au-vhead">
					<div class="au-vht">
						<Dialog.Title class="mp-hl au-fnm au-vtitle">
							{file.data?.name ?? (file.error ? 'The file could not be read' : 'Opening the file…')}
						</Dialog.Title>
						{#if file.data}<Dialog.Description class="mp-foot mp-ink2">
								{file.data.viewerFacts}
							</Dialog.Description>{:else if !file.error}<span class="mp-skel au-sk sm au-w60" aria-hidden="true"
							></span>{/if}
					</div>
					{#if !stacked}{@render closeButton()}{/if}
				</div>
				{#if file.data}
					{@const f = file.data}
					<section class="au-vsec">
						<div class="au-shd">
							<span class="mp-sub mp-w6">Read from this file</span><span class="mp-foot mp-ink2">{f.read.by}</span>
						</div>
						{#if f.read.text}
							<p class="mp-foot mp-ink2 pp">{f.read.text}</p>
						{:else}
							<div class="au-xrows">
								{#each f.read.lines as l (l.label)}
									<div class="au-xrow"><span>{l.label}</span><span><Said words={[l.value]} /></span></div>
								{/each}
								{#if f.read.more}
									<div class="au-xrow more">
										<span>{f.read.more.label}</span><span><Said words={f.read.more.each} /></span>
									</div>
								{/if}
								{#if f.read.total}
									<div class="au-xrow tot">
										<span>{f.read.total.label}</span><span><Said words={[f.read.total.value]} /></span>
									</div>
								{/if}
							</div>
						{/if}
					</section>
					{#if f.fed.row && f.fedLine}
						<section class="au-vsec">
							<div class="au-shd">
								<span class="mp-sub mp-w6">The change it fed</span>
								<a class="au-lnk" href={resolve(`/audit?row=${String(f.fed.row)}`)}>
									Open the change<ChevronRight class="lc" aria-hidden="true" />
								</a>
							</div>
							<p class="mp-foot mp-ink2 pp">{f.fedLine}</p>
						</section>
					{/if}
					{#if f.kept}
						<section class="au-vsec">
							<span class="mp-sub mp-w6">{f.kept.title}</span>
							<p class="mp-foot mp-ink2 pp">{f.kept.text}</p>
						</section>
					{/if}
					{#if opening}
						<p class="au-fnote pp au-vnote2">
							<Clock class="lc" aria-hidden="true" /><span>
								{#if ended}Opened at {opening.at} through a link that lasted to {opening.until}: row #{opening.row}.
									What was read from the file stays, because it comes from the records, not from the link.{:else}Opened
									at {opening.at}
									through a link that lasts to {opening.until}. This opening is row #{opening.row}.{/if}
							</span>
						</p>
					{/if}
				{:else if !file.error}
					<!-- MA-390 1c: what was read from the file, in its own shapes while the file's story is read -->
					<section class="au-vsec au-skr" aria-hidden="true">
						<div class="au-shd">
							<span class="mp-sub mp-w6">Read from this file</span><span class="mp-skel au-sk sm au-w20"></span>
						</div>
						<div class="au-xrows">
							{#each [0, 1, 2, 3] as i (i)}
								<div class="au-xrow">
									<span class="mp-skel au-sk sm" style:width={`${String(44 + ((i * 13) % 24))}%`}></span><span
										class="mp-skel au-sk sm au-skv"
									></span>
								</div>
							{/each}
						</div>
					</section>
				{/if}
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
