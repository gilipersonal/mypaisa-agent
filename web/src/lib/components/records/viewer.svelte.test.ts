/** MA-148 (decision.md, the pick: A; board Web v4 · A file opened, A): the viewer a kept file opens in. Its state is
 * driven here as Open, Try again, Show, Download, Close and the keys drive it, and its stage and About this photo are
 * rendered from that state as the dialog draws them. Times are built with Date.UTC and read on London's clock. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import type { OpenFrom, OpenLink } from '#lib/api/documents.ts';
import type { Focusable } from '#lib/components/shell/sheet.svelte.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { clockLabel, keptLabel, refusalParts, sizeLabel, typeLabel } from './file-facts.ts';
import ViewerCase from './ViewerCase.svelte';
import {
	FileViewerState,
	ZOOM_FIT,
	ZOOM_MAX,
	ZOOM_MIN,
	clampZoom,
	doubleTapZoom,
	isDoubleTap,
	isPdf,
	isPhoto,
	pinchZoom,
	stepZoom,
	viewerKey,
	type ViewerFile
} from './viewer.svelte.ts';

const OPENED = new Date(Date.UTC(2026, 11, 21, 10, 14));
const RECEIPT: ViewerFile = {
	id: 'doc1',
	name: 'SBI FD receipt.jpg',
	note: 'Photo · the deposit receipt',
	record: 'Fixed deposit · SBI'
};
const ADVICE: ViewerFile = {
	id: 'doc2',
	name: 'SBI FD advice.pdf',
	note: 'PDF · the deposit advice',
	record: RECEIPT.record
};
const PHOTO: OpenLink = {
	url: 'https://mypaisa-dev-documents.s3.amazonaws.com/h/doc1?X-Amz-Signature=s',
	expiresAt: '2026-12-21T10:19:00Z',
	name: 'SBI FD receipt.jpg',
	mime: 'image/jpeg',
	size: 1_200_000,
	sentBy: 'Akash',
	sentAt: '2026-12-20T18:42:00Z',
	caption: 'the deposit receipt'
};
const PDF: OpenLink = {
	...PHOTO,
	url: 'https://mypaisa-dev-documents.s3.amazonaws.com/h/doc2?X-Amz-Signature=s',
	name: 'SBI FD advice.pdf',
	mime: 'application/pdf',
	size: 184_000,
	sentAt: '2026-12-20T18:40:00Z',
	caption: null
};

/** Lets every answer already given reach the state. */
const settle = () => new Promise<void>((r) => setTimeout(r, 0));

/** A viewer whose api answers from a queue (an answer, or a refusal to throw), recording each ask and each save. */
function viewer(...answers: (OpenLink | Error)[]) {
	const asked: [string, OpenFrom][] = [];
	const saved: [string, string][] = [];
	const pending: ((v: OpenLink | Error) => void)[] = [];
	let held = false;
	const state = new FileViewerState({
		ask: (id, from) => {
			asked.push([id, from]);
			if (held) return new Promise<OpenLink | Error>((r) => pending.push(r)).then(answerOf);
			const next = answers.shift() ?? new TypeError('Failed to fetch');
			return answerOf(next);
		},
		save: (url, name) => saved.push([url, name]),
		now: () => OPENED
	});
	return {
		state,
		asked,
		saved,
		/** From now on each ask waits until it is answered by hand. */
		hold() {
			held = true;
		},
		answer(v: OpenLink | Error) {
			pending.shift()?.(v);
		}
	};
}
function answerOf(v: OpenLink | Error): Promise<OpenLink> {
	return v instanceof Error ? Promise.reject(v) : Promise.resolve(v);
}

function opener(connected = true): Focusable & { focused: number } {
	return {
		focused: 0,
		isConnected: connected,
		focus() {
			this.focused += 1;
		}
	};
}

/** Svelte's hydration comments removed by position (a regex here trips CodeQL's incomplete-sanitisation rule). */
function strip(html: string): string {
	let out = '';
	let at = 0;
	for (;;) {
		const open = html.indexOf('<!--', at);
		if (open === -1) return out + html.slice(at);
		const close = html.indexOf('-->', open + 4);
		if (close === -1) return out + html.slice(at);
		out += html.slice(at, open);
		at = close + 3;
	}
}
const words = (html: string) =>
	strip(html)
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ');
const draw = (state: FileViewerState, hidden = false) =>
	strip(render(ViewerCase, { props: { viewer: state, hidden } }).body);

describe('MA-148 AC3: Open shows the viewer and logs one opening', () => {
	it('MA-148 AC3: shows the viewer at once with the row’s name and note, asks the api once from the sheet, then the file', async () => {
		const v = viewer(PHOTO);
		v.state.open(RECEIPT, opener());
		expect(v.state.isOpen).toBe(true);
		expect(v.state.phase).toBe('opening');
		expect(v.state.file).toEqual(RECEIPT);
		expect(v.asked).toEqual([['doc1', 'sheet']]);
		await settle();
		expect(v.state.phase).toBe('open');
		expect(v.state.link).toEqual(PHOTO);
		expect(v.state.openedAt).toEqual(OPENED);
		expect(v.asked).toHaveLength(1);
	});

	it('MA-148 AC3: a second press on the same file while it is open asks nothing more', async () => {
		const v = viewer(PHOTO, PHOTO);
		v.state.open(RECEIPT, opener());
		v.state.open(RECEIPT, opener());
		await settle();
		v.state.open(RECEIPT, opener());
		expect(v.asked).toEqual([['doc1', 'sheet']]);
	});

	it('MA-148 AC3: each Open after a close is its own logged opening, and starts at Fit, uncovered', async () => {
		const v = viewer(PHOTO, PHOTO);
		v.state.open(RECEIPT, opener());
		await settle();
		v.state.zoomIn();
		v.state.show();
		v.state.close();
		v.state.open(RECEIPT, opener());
		expect(v.state.zoom).toBe(ZOOM_FIT);
		expect(v.state.shown).toBe(false);
		expect(v.state.link).toBeUndefined();
		await settle();
		expect(v.asked).toEqual([
			['doc1', 'sheet'],
			['doc1', 'sheet']
		]);
	});

	it('MA-148 AC3: an answer that comes back after the viewer closed is dropped', async () => {
		const v = viewer();
		v.hold();
		v.state.open(RECEIPT, opener());
		v.state.close();
		v.answer(PHOTO);
		await settle();
		expect(v.state.phase).toBe('closed');
		expect(v.state.link).toBeUndefined();
	});

	it('MA-148 AC3: draws the opening while the opening is logged, the stage busy and Download waiting', () => {
		const v = viewer();
		v.hold();
		v.state.open(RECEIPT, opener());
		const html = draw(v.state);
		expect(html).toContain('aria-busy="true"');
		expect(words(html)).toContain('Opening the photo… The opening is logged first, then the link comes back.');
		expect(words(html)).toContain(
			'The opening is logged in Audit before the link exists. The link then works for five minutes.'
		);
		expect(html).toMatch(new RegExp(`data-testid="${TestIDs.fileViewerDownload}"[^>]*aria-disabled="true"`));
		expect(html).not.toContain(' disabled');
		// What the row already knew is there; the rest waits, and With is the record's name.
		expect(words(html)).toContain('With Fixed deposit · SBI');
		expect(words(html)).toContain('Sent by not known yet');
	});

	it('MA-148 AC3: draws the photo fit to the stage and About this photo, with the five minutes in plain words', async () => {
		const v = viewer(PHOTO);
		v.state.open(RECEIPT, opener());
		await settle();
		const html = draw(v.state);
		expect(html).toContain(`src="${PHOTO.url.replaceAll('&', '&amp;')}"`);
		expect(html).toContain('alt="SBI FD receipt.jpg: the deposit receipt"');
		const w = words(html);
		expect(w).toContain('About this photo');
		expect(w).toContain('Sent by Akash');
		expect(w).toContain('Kept Sun 20 Dec 2026, 18:42');
		expect(w).toContain('Type JPEG photo');
		expect(w).toContain('Size 1.2 MB');
		expect(w).toContain('With Fixed deposit · SBI');
		expect(w).toContain('Sent by Akash · kept Sun 20 Dec 2026 · JPEG photo · 1.2 MB');
		expect(w).toContain(
			'Opened at 10:14, and the opening is logged in Audit. Its link works for five minutes; after that what is on screen stays until you close it.'
		);
		expect(html).not.toMatch(new RegExp(`data-testid="${TestIDs.fileViewerDownload}"[^>]*aria-disabled`));
	});

	it('MA-148 AC3: a PDF is About this file, its pages drawn in the page, PDF with its page count once read', async () => {
		const v = viewer(PDF);
		v.state.open(ADVICE, opener());
		await settle();
		v.state.pages = 2;
		const html = draw(v.state);
		expect(words(html)).toContain('About this file');
		expect(words(html)).toContain('Type PDF, 2 pages');
		expect(words(html)).toContain('Size 184 KB');
		expect(html).toContain('class="fo-stage fo-pdf"');
		expect(html).not.toContain('<img');
	});
});

describe('MA-148 AC3: an error shows its words and Try again', () => {
	it('MA-148 AC3: each refusal’s plain words, then Try again asks again, a new logged opening', async () => {
		const v = viewer(new ApiError(503, 'files_unavailable', 'x'), PHOTO);
		v.state.open(RECEIPT, opener());
		await settle();
		expect(v.state.phase).toBe('failed');
		expect(v.state.refusal).toBe(
			'This file could not be opened: files are not set up here yet. Nothing has changed; try again later.'
		);
		v.state.retry();
		expect(v.state.phase).toBe('opening');
		await settle();
		expect(v.state.phase).toBe('open');
		expect(v.asked).toEqual([
			['doc1', 'sheet'],
			['doc1', 'sheet']
		]);
	});

	it('MA-148 AC3: draws the board’s words, “This file could not be opened” and “Nothing has changed; try again.”, with Try again', async () => {
		const v = viewer(new TypeError('Failed to fetch'));
		v.state.open(RECEIPT, opener());
		await settle();
		const html = draw(v.state);
		expect(html).toContain('role="alert"');
		expect(words(html)).toContain('This file could not be opened Nothing has changed; try again.');
		expect(html).toMatch(new RegExp(`data-testid="${TestIDs.fileViewerRetry}"[^>]*>.*Try again`, 's'));
		expect(words(html)).toContain('Nothing was opened. Try again asks for a new link.');
		// The facts the api never sent are not guessed: only With.
		expect(words(html)).not.toContain('Sent by');
		expect(words(html)).toContain('With Fixed deposit · SBI');
	});

	it('MA-148 AC3: Try again does nothing unless the file could not be opened', async () => {
		const v = viewer(PHOTO);
		v.state.open(RECEIPT, opener());
		v.state.retry();
		await settle();
		v.state.retry();
		expect(v.asked).toHaveLength(1);
	});

	it('MA-148 AC3: a file the page cannot draw says so in the same words, the opening logged all the same', async () => {
		const v = viewer(PHOTO);
		v.state.drawFailed();
		expect(v.state.phase).toBe('closed');
		v.state.open(RECEIPT, opener());
		await settle();
		v.state.drawFailed();
		expect(v.state.phase).toBe('failed');
		expect(v.state.refusal).toBe('This file could not be opened. Nothing has changed; try again.');
		expect(words(draw(v.state))).toContain('The opening was logged at 10:14, but the file could not be shown.');
	});

	it('MA-148 AC3: the refusal is split as the board draws it', () => {
		expect(refusalParts('This file could not be opened: there is no file here that you can open.')).toEqual({
			title: 'This file could not be opened',
			text: 'There is no file here that you can open.'
		});
		expect(refusalParts('This file could not be opened. Nothing has changed; try again.').text).toBe(
			'Nothing has changed; try again.'
		);
		expect(refusalParts('This file could not be opened').text).toBe('Nothing has changed; try again.');
		expect(refusalParts('Something else.')).toEqual({
			title: 'This file could not be opened',
			text: 'Something else.'
		});
	});
});

describe('MA-148 AC3: Hide amounts covers the file until Show', () => {
	it('MA-148 AC3: with Hide amounts on, the file opens covered; Show uncovers it for this opening only', async () => {
		const v = viewer(PHOTO, PHOTO);
		v.state.open(RECEIPT, opener());
		await settle();
		expect(v.state.covered(true)).toBe(true);
		expect(v.state.covered(false)).toBe(false);
		v.state.show();
		expect(v.state.covered(true)).toBe(false);
		v.state.close();
		v.state.open(RECEIPT, opener());
		await settle();
		expect(v.state.covered(true)).toBe(true);
	});

	it('MA-148 AC3: draws the cover and Show the photo, with no image on the page until Show, Download waiting', async () => {
		const v = viewer(PHOTO);
		v.state.open(RECEIPT, opener());
		await settle();
		expect(v.state.drawn(true)).toBe(false);
		const html = draw(v.state, true);
		const w = words(html);
		expect(w).toContain('Amounts are hidden');
		expect(w).toContain('This photo may show amounts, so it opens covered. Show it when no one can see your screen.');
		expect(html).toMatch(new RegExp(`data-testid="${TestIDs.fileViewerShow}"[^>]*>.*Show the photo`, 's'));
		// Nothing of the file is on the page: no image element, no canvas, no stage for it, not its link.
		expect(html).not.toContain('<img');
		expect(html).not.toContain('<canvas');
		expect(html).not.toContain('fo-img');
		expect(html).not.toContain(PHOTO.url.replaceAll('&', '&amp;'));
		expect(w).toContain('Nothing is shown until you ask; the opening was logged at 10:14.');
		expect(html).toMatch(new RegExp(`data-testid="${TestIDs.fileViewerDownload}"[^>]*aria-disabled="true"`));
		v.state.show();
		expect(v.state.drawn(true)).toBe(true);
		const shown = draw(v.state, true);
		expect(words(shown)).not.toContain('Amounts are hidden');
		expect(shown).toMatch(/class="fo-stage fo-img"/);
		expect(shown).not.toMatch(/class="fo-stage fo-img"[^>]*hidden/);
		expect(shown).toMatch(/<img[^>]*src="https:\/\/mypaisa-dev-documents\.s3\.amazonaws\.com\/h\/doc1/);
	});

	it('MA-148 AC3: a PDF is covered the same way: no pages, no canvas and no fetch until Show', async () => {
		const v = viewer(PDF);
		v.state.open(ADVICE, opener());
		await settle();
		expect(v.state.drawn(true)).toBe(false);
		const html = draw(v.state, true);
		expect(words(html)).toContain('This file may show amounts');
		expect(html).not.toContain('fo-pdf');
		expect(html).not.toContain('<canvas');
		expect(html).not.toContain('<img');
		v.state.show();
		const shown = draw(v.state, true);
		expect(shown).toMatch(/class="fo-stage fo-pdf"/);
		expect(shown).not.toMatch(/class="fo-stage fo-pdf"[^>]*hidden/);
	});

	it('MA-148 AC3: the file is drawn only once it is open and not covered', async () => {
		const v = viewer(PHOTO);
		expect(v.state.drawn(false)).toBe(false);
		v.hold();
		v.state.open(RECEIPT, opener());
		expect(v.state.drawn(false)).toBe(false);
		expect(draw(v.state, false)).not.toContain('<img');
		v.answer(PHOTO);
		await settle();
		expect(v.state.drawn(false)).toBe(true);
		expect(v.state.drawn(true)).toBe(false);
		v.state.drawFailed();
		expect(v.state.drawn(false)).toBe(false);
		expect(draw(v.state, false)).not.toContain('<img');
	});

	it('MA-148 AC3: a hidden stage stays hidden without Tailwind’s preflight, over the photo’s and the PDF’s own display', () => {
		const css = readFileSync(fileURLToPath(new URL('../../styles/viewer.css', import.meta.url)), 'utf8');
		const rule = /([^{}]+)\{([^}]*)\}/g;
		const hiding = [...css.matchAll(rule)]
			.filter(([, , body]) => /display:\s*none\s*!important/.test(body ?? ''))
			.flatMap(([, selectors]) => (selectors ?? '').split(',').map((x) => x.replace(/\/\*[\s\S]*?\*\//g, '').trim()));
		expect(hiding).toEqual(expect.arrayContaining(['.fo-stage.fo-img[hidden]', '.fo-stage.fo-pdf[hidden]']));
	});
});

describe('MA-148 AC3: Download posts from: "download", its own logged opening', () => {
	it('MA-148 AC3: asks the api with from: "download", then follows the answer’s link through a hidden link', async () => {
		const later = { ...PHOTO, url: `${PHOTO.url}&download=1` };
		const v = viewer(PHOTO, later, later);
		v.state.open(RECEIPT, opener());
		await settle();
		await v.state.download(false);
		await v.state.download(false);
		expect(v.asked).toEqual([
			['doc1', 'sheet'],
			['doc1', 'download'],
			['doc1', 'download']
		]);
		expect(v.saved).toEqual([
			[later.url, 'SBI FD receipt.jpg'],
			[later.url, 'SBI FD receipt.jpg']
		]);
	});

	it('MA-148 AC3: waits while the file is opening, could not be opened or is covered: nothing is asked', async () => {
		const v = viewer(new TypeError('x'), PHOTO);
		await v.state.download(false);
		v.state.open(RECEIPT, opener());
		await v.state.download(false);
		await settle();
		await v.state.download(false);
		v.state.retry();
		await settle();
		await v.state.download(true);
		expect(v.asked).toEqual([
			['doc1', 'sheet'],
			['doc1', 'sheet']
		]);
		expect(v.saved).toEqual([]);
	});

	it('MA-148 AC3: a second press while one is on its way asks nothing more; a refusal says so in plain words', async () => {
		const v = viewer(PHOTO);
		v.state.open(RECEIPT, opener());
		await settle();
		v.hold();
		const first = v.state.download(false);
		expect(v.state.downloading).toBe(true);
		const html = draw(v.state);
		expect(html).toMatch(new RegExp(`data-testid="${TestIDs.fileViewerDownload}"[^>]*aria-busy="true"`));
		await v.state.download(false);
		v.answer(new ApiError(404, 'no_such_file', 'x'));
		await first;
		expect(v.asked.filter(([, from]) => from === 'download')).toHaveLength(1);
		expect(v.state.downloading).toBe(false);
		expect(v.state.downloadRefusal).toBe('This file could not be opened: there is no file here that you can open.');
		expect(words(draw(v.state))).toContain('there is no file here that you can open');
		expect(v.saved).toEqual([]);
	});

	it('MA-148 AC3: a download whose link is on a host the CSP does not name is refused in plain words, and nothing is saved', async () => {
		for (const url of ['https://evil.example/doc1', 'http://mypaisa-dev-documents.s3.amazonaws.com/doc1']) {
			const v = viewer(PHOTO, { ...PHOTO, url });
			v.state.open(RECEIPT, opener());
			await settle();
			await v.state.download(false);
			expect(
				v.asked.filter(([, from]) => from === 'download'),
				url
			).toHaveLength(1);
			expect(v.state.downloadRefusal, url).toBe('This file could not be opened. Nothing has changed; try again.');
			expect(v.saved, url).toEqual([]);
		}
	});

	it('MA-148 AC3: an opening whose link is on a host the CSP does not name says it could not be opened, and draws nothing', async () => {
		const v = viewer({ ...PHOTO, url: 'https://evil.example/doc1' });
		v.state.open(RECEIPT, opener());
		await settle();
		expect(v.state.phase).toBe('failed');
		expect(v.state.link).toBeUndefined();
		const html = draw(v.state);
		expect(words(html)).toContain('This file could not be opened');
		expect(html).not.toContain('evil.example');
		expect(html).not.toContain('<img');
	});

	it('MA-148 AC3: a download still on its way when the viewer closes saves nothing', async () => {
		const v = viewer(PHOTO);
		v.state.open(RECEIPT, opener());
		await settle();
		v.hold();
		const pending = v.state.download(false);
		v.state.close();
		v.answer(PHOTO);
		await pending;
		expect(v.saved).toEqual([]);
	});
});

describe('MA-148 AC3: the focus moves in, is kept, and goes back to Open', () => {
	const source = readFileSync(fileURLToPath(new URL('./FileViewer.svelte', import.meta.url)), 'utf8');
	const sheet = readFileSync(fileURLToPath(new URL('./Sheet.svelte', import.meta.url)), 'utf8');

	it('MA-148 AC3: closing gives back the Open that was pressed, once, and nothing when it has left the page', async () => {
		const v = viewer(PHOTO, PHOTO, PHOTO);
		const open = opener();
		v.state.open(RECEIPT, open);
		await settle();
		expect(v.state.close()).toBe(open);
		expect(v.state.close()).toBeUndefined();
		v.state.open(RECEIPT, opener(false));
		expect(v.state.close()).toBeUndefined();
		// Another file opened while the viewer is up keeps the first Open.
		v.state.open(RECEIPT, open);
		v.state.open(ADVICE, opener());
		expect(v.state.close()).toBe(open);
	});

	it('MA-148 AC3: the dialog moves the focus onto Close as it opens, keeps it inside, and gives it back as it closes', () => {
		expect(source).toMatch(/onOpenAutoFocus=\{\(e: Event\) => \{\s*e\.preventDefault\(\);\s*closeButton\?\.focus\(\);/);
		expect(source).toMatch(/onCloseAutoFocus=\{\(e: Event\) => \{\s*e\.preventDefault\(\);\s*back\?\.focus\(\);/);
		expect(source).toMatch(/function finish\(\) \{\s*back = viewer\.close\(\);/);
		// bits-ui's Dialog traps the focus and marks the page behind; nothing here turns its trap off.
		expect(source).toContain('<Dialog.Content');
		expect(source).not.toMatch(/trapFocus=\{false\}|preventScroll=\{false\}/);
		// Labelled by the file's name, described by its note.
		expect(source).toMatch(/<Dialog\.Title class="mp-hl fo-name">\{file\?\.name/);
		expect(source).toMatch(/<Dialog\.Description[^>]*>\{file\?\.note/);
		// Open hands itself to the viewer as what takes the focus back, and says it opens a dialog.
		expect(sheet).toMatch(
			/aria-haspopup="dialog"\s*onclick=\{\(e\) => \{\s*if \(file\) viewer\.open\(file, e\.currentTarget\);/
		);
		expect(sheet).toContain('<FileViewer {viewer} hidden={privacy.on} />');
	});

	it('MA-148 AC3: the stage is busy while opening, every control is a 44 px button and none is disabled', () => {
		expect(source).toContain("aria-busy={viewer.phase === 'opening'}");
		const css = readFileSync(fileURLToPath(new URL('../../styles/viewer.css', import.meta.url)), 'utf8');
		for (const rule of ['.fo-x {', '.fo-ib {']) {
			const at = css.indexOf(rule);
			expect(css.slice(at, css.indexOf('}', at)), rule).toMatch(/width: 44px;\s*height: 44px;/);
		}
		expect(css.slice(css.indexOf('.fo-fit {'))).toMatch(/min-width: 44px;\s*min-height: 44px;/);
		for (const file of ['./FileViewer.svelte', './ViewerStage.svelte', './ViewerAbout.svelte']) {
			const text = readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8');
			expect(text, file).not.toMatch(/\sdisabled[=\s>]/);
		}
		expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
		expect(css).not.toMatch(/rgba?\(/);
	});
});

describe('MA-148 AC3: Escape closes, and the keys zoom', () => {
	const source = readFileSync(fileURLToPath(new URL('./FileViewer.svelte', import.meta.url)), 'utf8');
	const key = (k: string, mods: Partial<KeyboardEvent> = {}) =>
		viewerKey({ key: k, metaKey: false, ctrlKey: false, altKey: false, ...mods });

	it('MA-148 AC3: Escape is close, whatever else is held; + − and 0 zoom; a key with Cmd, Ctrl or Alt is the browser’s', () => {
		expect(key('Escape')).toBe('close');
		expect(key('Escape', { metaKey: true })).toBe('close');
		expect(key('+')).toBe('zoomIn');
		expect(key('=')).toBe('zoomIn');
		expect(key('-')).toBe('zoomOut');
		expect(key('_')).toBe('zoomOut');
		expect(key('0')).toBe('fit');
		expect(key('+', { metaKey: true })).toBeUndefined();
		expect(key('-', { ctrlKey: true })).toBeUndefined();
		expect(key('0', { altKey: true })).toBeUndefined();
		expect(key('a')).toBeUndefined();
	});

	it('MA-148 AC3: Escape closes the viewer and gives the focus back to Open; the zoom keys move the zoom', async () => {
		const v = viewer(PHOTO);
		const open = opener();
		v.state.open(RECEIPT, open);
		await settle();
		expect(v.state.key('zoomIn')).toBeUndefined();
		expect(v.state.zoom).toBe(1.25);
		v.state.key('zoomOut');
		v.state.key('zoomOut');
		expect(v.state.zoom).toBe(0.75);
		v.state.key('fit');
		expect(v.state.zoom).toBe(ZOOM_FIT);
		expect(v.state.key('close')).toBe(open);
		expect(v.state.isOpen).toBe(false);
	});

	it('MA-148 AC3: the dialog closes on Escape, on Close and on a click on the dim, all through finish()', () => {
		expect(source).toMatch(
			/onEscapeKeydown=\{\(e: KeyboardEvent\) => \{\s*e\.preventDefault\(\);\s*if \(viewerKey\(e\) === 'close'\) finish\(\);/
		);
		expect(source).toMatch(/onOpenChange=\{\(o: boolean\) => \{\s*if \(!o && viewer\.isOpen\) finish\(\);/);
		expect(source).toMatch(/aria-label="Close"\s*data-testid=\{TestIDs\.fileViewerClose\}\s*onclick=\{finish\}/);
		expect(source).toContain('<ViewerAbout {viewer} {hidden} onclose={finish} />');
	});
});

describe('MA-148 AC3: the zoom, the pages and the facts', () => {
	it('MA-148 AC3: Fit, then steps of 25% from 50% up to 400%; a pinch scales and a double-tap goes to 200% and back', () => {
		expect(stepZoom(1, 1)).toBe(1.25);
		expect(stepZoom(1, -1)).toBe(0.75);
		expect(stepZoom(1.1, 1)).toBe(1.25);
		expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
		expect(stepZoom(ZOOM_MIN, -1)).toBe(ZOOM_MIN);
		expect(clampZoom(9)).toBe(ZOOM_MAX);
		expect(clampZoom(0.1)).toBe(ZOOM_MIN);
		expect(clampZoom(Number.NaN)).toBe(ZOOM_FIT);
		expect(pinchZoom(1, 100, 250)).toBe(2.5);
		expect(pinchZoom(2, 100, 10)).toBe(ZOOM_MIN);
		expect(pinchZoom(1.5, 0, 50)).toBe(1.5);
		expect(doubleTapZoom(ZOOM_FIT)).toBe(2);
		expect(doubleTapZoom(3)).toBe(ZOOM_FIT);
		expect(isDoubleTap(undefined, { x: 0, y: 0, at: 0 })).toBe(false);
		expect(isDoubleTap({ x: 10, y: 10, at: 1000 }, { x: 20, y: 20, at: 1250 })).toBe(true);
		expect(isDoubleTap({ x: 10, y: 10, at: 1000 }, { x: 10, y: 10, at: 1400 })).toBe(false);
		expect(isDoubleTap({ x: 10, y: 10, at: 1000 }, { x: 60, y: 10, at: 1100 })).toBe(false);
	});

	it('MA-148 AC3: ‹ and › turn the PDF’s pages within its count, each ask scrolling to its page', async () => {
		const v = viewer(PDF);
		v.state.open(ADVICE, opener());
		await settle();
		v.state.turnPage(1);
		expect(v.state.page).toBe(1);
		v.state.pages = 3;
		v.state.turnPage(1);
		v.state.turnPage(1);
		v.state.turnPage(1);
		expect(v.state.page).toBe(3);
		expect(v.state.wanted).toEqual({ page: 3, seq: 2 });
		v.state.turnPage(-1);
		expect(v.state.wanted).toEqual({ page: 2, seq: 3 });
		expect(v.state.pdf).toBe(true);
		expect(v.state.photo).toBe(false);
	});

	it('MA-148 AC3: knows a photo from a PDF by its type once answered, by its name before', () => {
		expect(isPhoto('a.JPG')).toBe(true);
		expect(isPhoto('a.heic')).toBe(true);
		expect(isPhoto('a.pdf')).toBe(false);
		expect(isPhoto('a.pdf', 'image/png')).toBe(true);
		expect(isPdf('a.pdf')).toBe(true);
		expect(isPdf('a.jpg', 'application/pdf')).toBe(true);
		expect(isPdf('a.pdf', 'image/jpeg')).toBe(false);
	});

	it('MA-148 AC3: says the type, the size and the day kept in the board’s words, on London’s clock', () => {
		expect(typeLabel('image/jpeg')).toBe('JPEG photo');
		expect(typeLabel('image/png')).toBe('PNG image');
		expect(typeLabel('image/webp')).toBe('WebP image');
		expect(typeLabel('image/heic')).toBe('HEIC photo');
		expect(typeLabel('application/pdf')).toBe('PDF');
		expect(typeLabel('application/pdf', 1)).toBe('PDF, 1 page');
		expect(typeLabel('application/pdf', 2)).toBe('PDF, 2 pages');
		expect(typeLabel('text/plain')).toBe('File');
		expect(sizeLabel(1_200_000)).toBe('1.2 MB');
		expect(sizeLabel(184_000)).toBe('184 KB');
		expect(sizeLabel(820)).toBe('820 bytes');
		expect(sizeLabel(1)).toBe('1 byte');
		expect(sizeLabel(2_500_000_000)).toBe('2.5 GB');
		expect(sizeLabel(-1)).toBe('');
		expect(keptLabel('2026-12-20T18:42:00Z')).toBe('Sun 20 Dec 2026, 18:42');
		expect(keptLabel('2026-12-20T18:42:00Z', false)).toBe('Sun 20 Dec 2026');
		// British Summer Time: an hour ahead of UTC, and past midnight it is the next day in London.
		expect(keptLabel(new Date(Date.UTC(2026, 6, 1, 23, 30)).toISOString())).toBe('Thu 2 Jul 2026, 00:30');
		expect(keptLabel('not a date')).toBe('');
		expect(clockLabel(OPENED)).toBe('10:14');
	});
});
