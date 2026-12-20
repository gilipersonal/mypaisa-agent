<script lang="ts">
	// A PDF's pages, drawn in the page with pdf.js (MA-148; decision.md, Settled: PDFs), one under another on the stage,
	// each the stage's width at Fit width and wider as it zooms. pdf.js is loaded only when a PDF opens, from the legacy
	// build (it carries its own polyfills, so the phones a household has still draw it), and its worker is a same-origin
	// asset of the app's own (`worker-src 'self'`). The file is fetched once, whole, from the bucket's host
	// (`connect-src`), with no range requests, so the bucket's CORS rule needs GET from the app's origin and nothing
	// more; no font, cMap or WebAssembly file is fetched. While the file is covered this is not on the page at all
	// (ViewerStage.svelte, `viewer.drawn`): nothing is fetched and no canvas is made until Show.
	import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
	import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
	import type { FileViewerState } from './viewer.svelte.ts';

	let { url, name, viewer }: { url: string; name: string; viewer: FileViewerState } = $props();

	let scroller: HTMLDivElement | undefined = $state();
	/** The stage's width inside its padding: a page's width at Fit width. */
	let width = $state(0);
	let doc: PDFDocumentProxy | undefined = $state.raw();
	/** Each page's shape at scale 1, so its place is kept before it is drawn. */
	let shapes: { w: number; h: number }[] = $state.raw([]);
	const canvases: (HTMLCanvasElement | undefined)[] = $state([]);
	/** The most pixels one page is drawn with (iOS refuses a larger canvas): past it, a deep zoom is a little soft. */
	const MOST_PIXELS = 8_000_000;

	// Reads the file: the page count goes to the toolbar and the Type line. A file pdf.js cannot read says so, as any
	// file that could not be opened does.
	$effect(() => {
		const from = url;
		const run = { gone: false };
		let task: PDFDocumentLoadingTask | undefined;
		void (async () => {
			try {
				const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
				pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
				task = pdfjs.getDocument({
					url: from,
					withCredentials: false,
					disableRange: true,
					disableStream: true,
					disableAutoFetch: true,
					useWasm: false,
					enableXfa: false,
					disableWorkerRendering: true
				});
				const read = await task.promise;
				const found: { w: number; h: number }[] = [];
				for (let n = 1; n <= read.numPages && !run.gone; n += 1) {
					const v = (await read.getPage(n)).getViewport({ scale: 1 });
					found.push({ w: v.width, h: v.height });
				}
				if (run.gone) return;
				doc = read;
				shapes = found;
				viewer.pages = read.numPages;
			} catch {
				if (!run.gone) viewer.drawFailed();
			}
		})();
		return () => {
			run.gone = true;
			doc = undefined;
			void task?.destroy();
		};
	});

	// Draws every page at the stage's width times the zoom, sharp on the screen's own pixels; a new width or zoom
	// cancels what is drawing and starts again a moment later.
	$effect(() => {
		const read = doc;
		const fit = width;
		const zoom = viewer.zoom;
		if (!read || fit <= 0) return;
		const run = { stop: false };
		const stopped = () => run.stop;
		const tasks: RenderTask[] = [];
		const timer = setTimeout(() => {
			void (async () => {
				const dpr = Math.min(window.devicePixelRatio || 1, 2);
				for (let n = 1; n <= read.numPages && !stopped(); n += 1) {
					const canvas = canvases[n - 1];
					if (!canvas) continue;
					const page = await read.getPage(n);
					if (stopped()) return;
					const base = page.getViewport({ scale: 1 });
					let scale = ((fit * zoom) / base.width) * dpr;
					const area = base.width * base.height * scale * scale;
					if (area > MOST_PIXELS) scale *= Math.sqrt(MOST_PIXELS / area);
					const viewport = page.getViewport({ scale });
					canvas.width = Math.floor(viewport.width);
					canvas.height = Math.floor(viewport.height);
					const task = page.render({ canvas, viewport });
					tasks.push(task);
					try {
						await task.promise;
					} catch {
						return; // cancelled by a newer width or zoom
					}
				}
			})();
		}, 120);
		return () => {
			run.stop = true;
			clearTimeout(timer);
			for (const task of tasks) task.cancel();
		};
	});

	// ‹ and › scroll to the page they asked for.
	$effect(() => {
		const want = viewer.wanted;
		if (!want || !scroller) return;
		const canvas = canvases[want.page - 1];
		if (!canvas) return;
		const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		scroller.scrollTo({ top: canvas.offsetTop - 16, behavior: still ? 'auto' : 'smooth' });
	});

	/** The page in view: the last whose top is above a third of the way down the stage. */
	function onscroll() {
		if (!scroller) return;
		const line = scroller.scrollTop + scroller.clientHeight / 3;
		let page = 1;
		canvases.forEach((canvas, i) => {
			if (canvas && canvas.offsetTop <= line) page = i + 1;
		});
		if (page !== viewer.page) viewer.page = page;
	}
</script>

<div
	class="fo-stage fo-pdf"
	bind:this={scroller}
	tabindex="-1"
	role="group"
	aria-label="{name}, at {Math.round(viewer.zoom * 100)}% of the width"
	aria-busy={doc === undefined}
	{onscroll}
>
	<div class="fo-pmeasure" bind:clientWidth={width} aria-hidden="true"></div>
	{#if doc === undefined}
		<span class="mp-skel fo-skp" aria-hidden="true"></span>
	{/if}
	{#each shapes as shape, i (i)}
		<div class="fo-pg-w" role="img" aria-label="Page {i + 1} of {shapes.length} of {name}">
			<canvas
				bind:this={canvases[i]}
				class="fo-pg-c"
				style:width="{width * viewer.zoom}px"
				style:aspect-ratio="{shape.w} / {shape.h}"
				aria-hidden="true"
			></canvas>
		</div>
	{/each}
</div>
