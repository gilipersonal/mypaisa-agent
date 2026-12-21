<script lang="ts">
	// A kept file, opened inside the app (MA-148; decision.md, the pick: A; board Web v4 · A file opened, A). From 600 px
	// a dialog centred over the dimmed, blurred page (MA-432's raised paper over --mp-scrim), up to 1120 px wide and
	// 44 px from the window's top and foot: the name and the row's note with Close, then the stage with its toolbar and
	// About this photo beside it. Under 600 px a full-height sheet with a grabber, its parts in one column, and a swipe
	// down closes it. It is a modal dialog labelled by the file's name: the focus starts on Close, stays inside, and goes
	// back to the Open that was pressed; Escape, Close and a click on the dim close it; + − and 0 zoom.
	import { Dialog } from 'bits-ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FileText from '@lucide/svelte/icons/file-text';
	import Images from '@lucide/svelte/icons/images';
	import X from '@lucide/svelte/icons/x';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';
	import type { Focusable } from '#lib/components/shell/sheet.svelte.ts';
	import { dimDuring, pullCloses, pullOffset } from '#lib/components/shell/sheet.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/viewer.css';
	import ViewerAbout from './ViewerAbout.svelte';
	import ViewerStage from './ViewerStage.svelte';
	import { ZOOM_FIT, ZOOM_MAX, ZOOM_MIN, viewerKey, type FileViewerState } from './viewer.svelte.ts';

	let { viewer, hidden }: { viewer: FileViewerState; hidden: boolean } = $props();

	let content: HTMLElement | null = $state(null);
	let closeButton: HTMLButtonElement | undefined = $state();
	/** The photo's own size, for the toolbar. */
	let size = $state<string | undefined>();
	/** Where the sheet sits while it is pulled down by its grabber or its head, under 600 px. */
	let pull = $state(0);
	let pulling: { y: number; at: number; height: number } | undefined;
	let head: HTMLDivElement | undefined = $state();
	/** What takes the focus back once the dialog has gone. */
	let back: Focusable | undefined;

	const file = $derived(viewer.file);
	const tools = $derived(viewer.phase === 'open' && !viewer.covered(hidden));

	$effect(() => {
		if (!viewer.isOpen) size = undefined;
	});

	/** Closes the viewer; the focus goes back to the Open that was pressed once the dialog has gone. */
	function finish() {
		back = viewer.close();
		pull = 0;
		// bits-ui gives the focus back in onCloseAutoFocus; if the dialog went without it, give it back here.
		requestAnimationFrame(() => {
			if (back && !content?.isConnected) {
				back.focus();
				back = undefined;
			}
		});
	}

	function onkeydown(event: KeyboardEvent) {
		const action = viewerKey(event);
		// Escape is bits-ui's, through onEscapeKeydown; the zoom keys only once the file is shown.
		if (!action || action === 'close' || !tools) return;
		event.preventDefault();
		viewer.key(action);
	}

	const narrow = () => window.matchMedia('(max-width: 599px)').matches;

	function pullStart(event: PointerEvent) {
		if (!narrow() || !content || (event.target as Element).closest('button')) return;
		pulling = { y: event.clientY, at: event.timeStamp, height: content.offsetHeight };
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
	}
	function pullMove(event: PointerEvent) {
		if (pulling) pull = pullOffset(event.clientY - pulling.y);
	}
	function pullEnd(event: PointerEvent) {
		if (!pulling) return;
		const closes = pullCloses(event.clientY - pulling.y, event.timeStamp - pulling.at);
		pulling = undefined;
		if (closes) finish();
		else pull = 0;
	}

	// The sheet's head (its grabber sits just above) pulls it down to close, as Close does, under 600 px.
	$effect(() => {
		const el = head;
		if (!el) return;
		const pairs = [
			['pointerdown', pullStart],
			['pointermove', pullMove],
			['pointerup', pullEnd],
			['pointercancel', pullEnd]
		] as const;
		for (const [type, fn] of pairs) el.addEventListener(type, fn);
		return () => {
			for (const [type, fn] of pairs) el.removeEventListener(type, fn);
		};
	});
</script>

<Dialog.Root
	open={viewer.isOpen}
	onOpenChange={(o: boolean) => {
		if (!o && viewer.isOpen) finish();
	}}
>
	<Dialog.Portal>
		<Dialog.Overlay
			class="fo-scrim"
			style={pull > 0 ? `opacity: ${String(dimDuring(pull, content?.offsetHeight ?? 1))}` : undefined}
		/>
		<Dialog.Content
			class="mp fo-dlg"
			bind:ref={content}
			data-testid={TestIDs.fileViewer}
			aria-busy={viewer.phase === 'opening'}
			style={pull > 0 ? `translate: 0 ${String(pull)}px` : undefined}
			onOpenAutoFocus={(e: Event) => {
				e.preventDefault();
				closeButton?.focus();
			}}
			onCloseAutoFocus={(e: Event) => {
				e.preventDefault();
				back?.focus();
				back = undefined;
			}}
			onEscapeKeydown={(e: KeyboardEvent) => {
				e.preventDefault();
				if (viewerKey(e) === 'close') finish();
			}}
			{onkeydown}
		>
			<span class="fo-grab" aria-hidden="true"></span>
			<div class="fo-dh" bind:this={head}>
				<div class="fo-tt">
					<span class="mp-icontile tl">
						{#if viewer.photo}<Images class="lc lc-s" aria-hidden="true" />{:else}<FileText
								class="lc lc-s"
								aria-hidden="true"
							/>{/if}
					</span>
					<div class="rt">
						<Dialog.Title class="mp-hl fo-name">{file?.name ?? ''}</Dialog.Title>
						<Dialog.Description class="mp-foot mp-ink2">{file?.note ?? ''}</Dialog.Description>
					</div>
				</div>
				<button
					bind:this={closeButton}
					type="button"
					class="fo-x"
					aria-label="Close"
					data-testid={TestIDs.fileViewerClose}
					onclick={finish}
				>
					<X class="lc" aria-hidden="true" />
				</button>
			</div>
			<div class="fo-db">
				<div class="fo-pv">
					{#if tools}
						<div class="fo-tbar">
							{#if viewer.pdf}
								<div class="fo-grp">
									<button
										type="button"
										class="fo-ib"
										aria-label="Previous page"
										aria-disabled={viewer.page <= 1 ? 'true' : undefined}
										data-testid={TestIDs.fileViewerPrevPage}
										onclick={() => {
											viewer.turnPage(-1);
										}}
									>
										<ChevronLeft class="lc" aria-hidden="true" />
									</button>
									<span class="mp-foot mp-w6 nowrap fo-pg" aria-live="polite">
										{#if viewer.pages !== undefined}Page {viewer.page} of {viewer.pages}{:else}Pages{/if}
									</span>
									<button
										type="button"
										class="fo-ib"
										aria-label="Next page"
										aria-disabled={viewer.pages === undefined || viewer.page >= viewer.pages ? 'true' : undefined}
										data-testid={TestIDs.fileViewerNextPage}
										onclick={() => {
											viewer.turnPage(1);
										}}
									>
										<ChevronRight class="lc" aria-hidden="true" />
									</button>
								</div>
							{:else}
								<span class="mp-foot mp-ink2 nowrap fo-size">{size ?? ''}</span>
								<span class="mp-foot mp-ink2 fo-hint">Pinch or double-tap to zoom</span>
							{/if}
							<div class="fo-grp" role="group" aria-label="Zoom">
								<button
									type="button"
									class="fo-ib"
									aria-label="Zoom out"
									aria-keyshortcuts="-"
									aria-disabled={viewer.zoom <= ZOOM_MIN ? 'true' : undefined}
									data-testid={TestIDs.fileViewerZoomOut}
									onclick={() => {
										viewer.zoomOut();
									}}
								>
									<ZoomOut class="lc" aria-hidden="true" />
								</button>
								<button
									type="button"
									class="fo-fit"
									aria-pressed={viewer.zoom === ZOOM_FIT}
									aria-keyshortcuts="0"
									data-testid={TestIDs.fileViewerFit}
									onclick={() => {
										viewer.fit();
									}}
								>
									{viewer.pdf ? 'Fit width' : 'Fit'}
								</button>
								<button
									type="button"
									class="fo-ib"
									aria-label="Zoom in"
									aria-keyshortcuts="+"
									aria-disabled={viewer.zoom >= ZOOM_MAX ? 'true' : undefined}
									data-testid={TestIDs.fileViewerZoomIn}
									onclick={() => {
										viewer.zoomIn();
									}}
								>
									<ZoomIn class="lc" aria-hidden="true" />
								</button>
							</div>
						</div>
					{/if}
					<ViewerStage
						{viewer}
						{hidden}
						onsize={(s: string) => {
							size = s;
						}}
					/>
				</div>
				<ViewerAbout {viewer} {hidden} onclose={finish} />
			</div>
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
