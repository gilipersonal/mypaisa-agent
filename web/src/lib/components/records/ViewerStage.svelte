<script lang="ts">
	// The viewer's stage (MA-148, board Web v4 · A file opened, A): recessed into the paper, it holds the file and each
	// state the board draws. Opening: the file's shape, breathing three times at most, and what is happening while the
	// opening is logged. Could not open: the refusal's words with Try again, which takes the focus. Covered: while Hide
	// amounts is on, the file is not put on the page at all (no <img>, no PDF canvas, nothing fetched) until Show the
	// photo, for this opening only (`viewer.drawn`). Open: the photo fit
	// to the stage, zoomed with the toolbar, + − and 0, pinch and double-tap, and dragged to look around; or the PDF's
	// pages one under another (PdfPages.svelte).
	// Opened for one figure (MA-463), the line it was read from is lit; beside a record's history (`fill`) the photo is
	// as wide as the stage and scrolls, brought to that line.
	import { tick } from 'svelte';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { TestIDs } from '#lib/test-ids.ts';
	import { refusalParts } from './file-facts.ts';
	import { holdLit } from './lit-line.ts';
	import PdfPages from './PdfPages.svelte';
	import { ZOOM_FIT, doubleTapZoom, isDoubleTap, pinchZoom, type FileViewerState, type Tap } from './viewer.svelte.ts';

	let {
		viewer,
		hidden,
		fill = false,
		onsize
	}: {
		viewer: FileViewerState;
		/** Hide amounts is on. */
		hidden: boolean;
		/** The photo fills the stage's width and scrolls, with no zoom of its own. */
		fill?: boolean;
		/** The photo's own size, once it has loaded: "3024 × 4032". */
		onsize?: (size: string) => void;
	} = $props();

	let stage: HTMLDivElement | undefined = $state();
	let retry: HTMLButtonElement | undefined = $state();
	let picture: HTMLImageElement | undefined = $state();

	const photo = $derived(viewer.photo);
	const word = $derived(photo ? 'photo' : 'file');
	const covered = $derived(viewer.phase === 'open' && viewer.covered(hidden));
	/** The file itself is on the page: open and not covered. */
	const drawn = $derived(viewer.drawn(hidden));
	const failed = $derived(viewer.phase === 'failed' ? refusalParts(viewer.refusal ?? '') : undefined);
	const link = $derived(viewer.link);
	const lit = $derived(viewer.file?.lit);
	/** The photo's width over its height, once it has loaded: the lit line is placed on the photo, not on the stage. */
	let ratio = $state<number | undefined>();

	$effect(() => {
		if (!fill || !stage || !picture || ratio === undefined || !lit) return;
		return holdLit(stage, picture, lit);
	});

	// Try again takes the focus when the file could not be opened, as the board rings it.
	$effect(() => {
		if (viewer.phase === 'failed') void tick().then(() => retry?.focus());
	});

	/** After Show or Try again their button is gone: the focus waits on the stage. */
	async function focusStage() {
		await tick();
		stage?.focus();
	}

	// Pointer gestures on a photo: one pointer drags it about once zoomed in, two pinch, a double-tap zooms to 200%
	// and back. The stage's own scroll is what moves; a PDF scrolls as the browser scrolls it.
	/** The pointers down on the photo, by id. */
	let pointers: { id: number; x: number; y: number }[] = [];
	let drag: { x: number; y: number; left: number; top: number } | undefined;
	let pinch: { zoom: number; distance: number } | undefined;
	let lastTap: Tap | undefined;

	const spread = () => {
		const [a, b] = pointers;
		return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
	};

	function down(event: PointerEvent) {
		if (!photo || !stage || fill) return;
		pointers = [
			...pointers.filter((p) => p.id !== event.pointerId),
			{ id: event.pointerId, x: event.clientX, y: event.clientY }
		];
		stage.setPointerCapture(event.pointerId);
		if (pointers.length === 2) {
			drag = undefined;
			pinch = { zoom: viewer.zoom, distance: spread() };
		} else if (pointers.length === 1) {
			drag = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
		}
	}

	function move(event: PointerEvent) {
		const at = pointers.find((p) => p.id === event.pointerId);
		if (!at || !stage) return;
		at.x = event.clientX;
		at.y = event.clientY;
		if (pinch && pointers.length === 2) {
			viewer.zoom = pinchZoom(pinch.zoom, pinch.distance, spread());
		} else if (drag && viewer.zoom !== ZOOM_FIT) {
			stage.scrollLeft = drag.left - (event.clientX - drag.x);
			stage.scrollTop = drag.top - (event.clientY - drag.y);
		}
	}

	function up(event: PointerEvent) {
		const was = pointers.find((p) => p.id === event.pointerId);
		pointers = pointers.filter((p) => p.id !== event.pointerId);
		if (pointers.length < 2) pinch = undefined;
		if (pointers.length === 0) drag = undefined;
		if (event.type !== 'pointerup' || event.pointerType !== 'touch' || !was) return;
		const tap = { x: event.clientX, y: event.clientY, at: event.timeStamp };
		if (isDoubleTap(lastTap, tap)) {
			viewer.zoom = doubleTapZoom(viewer.zoom);
			lastTap = undefined;
		} else {
			lastTap = tap;
		}
	}
</script>

{#if viewer.phase === 'opening'}
	<div class="fo-stage fo-state" bind:this={stage} tabindex="-1" aria-busy="true">
		<span class="mp-skel {photo ? 'fo-skf' : 'fo-skp'}" aria-hidden="true"></span>
		<div class="fo-stx" role="status">
			<span class="mp-sub mp-w6">Opening the {word}…</span>
			<span class="mp-foot mp-ink2">The opening is logged first, then the link comes back.</span>
		</div>
	</div>
{:else if failed}
	<div class="fo-stage fo-state" bind:this={stage} tabindex="-1">
		<div class="fo-msg bad" role="alert">
			<span class="mp-icontile"><TriangleAlert class="lc" aria-hidden="true" /></span>
			<div class="fo-mt">
				<span class="mp-hl">{failed.title}</span>
				<span class="mp-sub mp-ink2">{failed.text}</span>
			</div>
			<button
				bind:this={retry}
				type="button"
				class="mp-btn mp-btn-primary mp-btn-small"
				data-testid={TestIDs.fileViewerRetry}
				onclick={() => {
					viewer.retry();
					void focusStage();
				}}
			>
				<RefreshCw class="lc lc-s" aria-hidden="true" />Try again
			</button>
		</div>
	</div>
{:else if link}
	{#if covered}
		<div class="fo-stage fo-state">
			<div class="fo-msg">
				<span class="mp-icontile fo-hid"><EyeOff class="lc" aria-hidden="true" /></span>
				<div class="fo-mt">
					<span class="mp-hl">Amounts are hidden</span>
					<span class="mp-sub mp-ink2">
						This {word} may show amounts, so it opens covered. Show it when no one can see your screen.
					</span>
				</div>
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					data-testid={TestIDs.fileViewerShow}
					onclick={() => {
						viewer.show();
						void focusStage();
					}}
				>
					<Eye class="lc lc-s" aria-hidden="true" />Show the {word}
				</button>
			</div>
		</div>
	{:else if drawn && viewer.pdf}
		<PdfPages url={link.url} name={link.name} {viewer} />
	{:else if drawn}
		<div
			class="fo-stage fo-img"
			class:fo-fill={fill}
			class:fo-zoomed={viewer.zoom !== ZOOM_FIT}
			bind:this={stage}
			tabindex="-1"
			role="group"
			aria-label="{link.name}, at {Math.round(viewer.zoom * 100)}%"
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={up}
		>
			<div class="fo-zoom" style:--z={fill ? 1 : viewer.zoom} style:--r={ratio}>
				<img
					bind:this={picture}
					src={link.url}
					alt={link.caption ? `${link.name}: ${link.caption}` : link.name}
					draggable="false"
					onload={() => {
						if (!picture) return;
						ratio = picture.naturalWidth / picture.naturalHeight;
						onsize?.(`${String(picture.naturalWidth)} × ${String(picture.naturalHeight)}`);
					}}
					onerror={() => {
						viewer.drawFailed();
					}}
				/>
				{#if lit && ratio !== undefined}
					<span class="fo-frame" aria-hidden="true">
						<span class="fo-lit" style:top="{lit.top * 100}%" style:height="{lit.height * 100}%"></span>
					</span>
				{/if}
			</div>
		</div>
	{/if}
{/if}
