/** The viewer over the page (MA-148, decision.md: the pick, A; board Web v4 · A file opened, A): Open on a Files row
 * shows it at once with the row's name and note, while the api logs the opening and answers a link that works for five
 * minutes; then the photo or the PDF's pages show on the stage, with About this photo (or file) beside it. It is a modal
 * dialog from 600 px and a full-height sheet under it (FileViewer.svelte). States: opening, open, could not open (the
 * refusal's words, with Try again), and covered: while Hide amounts is on, the file opens covered until Show, for this
 * opening only, and nothing of it is on the page until then: no <img>, no PDF canvas (`drawn`). Download asks the api again with `from: "download"`, so it is an opening of its own. Close, Escape and a
 * click on the dim close it, and the focus goes back to the Open that was pressed. */
import type { OpenLink } from '#lib/api/documents.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { Focusable } from '#lib/components/shell/sheet.svelte.ts';
import { askOpen, type AskOpen } from './open-file.ts';

/** The file the viewer was opened on: what its row already knows, and the record it is kept with. */
export interface ViewerFile {
	id: string;
	name: string;
	note: string;
	/** The record's name, for With. */
	record: string;
	/** MA-463: its place among the files that gave the record something, "Picture 3 of 5". */
	label?: string;
	/** MA-463: what the file gave, in a sentence. */
	gave?: readonly Bit[];
	/** MA-463: the line of the photo a figure was read from, parts of its height. */
	lit?: { top: number; height: number };
}

export type ViewerPhase = 'closed' | 'opening' | 'open' | 'failed';

export interface ViewerParts {
	ask: AskOpen;
	/** Follows a download's link through a hidden link: the answer is an attachment, so the page stays. */
	save: (url: string, name: string) => void;
	/** The moment the link came back, for "Opened at". */
	now: () => Date;
}

/** Fit, then + and − in steps of 25% up to 400% (the board's notes). */
export const ZOOM_FIT = 1;
export const ZOOM_STEP = 0.25;
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 4;

export function clampZoom(z: number): number {
	if (!Number.isFinite(z)) return ZOOM_FIT;
	return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));
}

/** One step in or out, landing on the 25% steps. */
export function stepZoom(z: number, dir: 1 | -1): number {
	const steps = Math.round(z / ZOOM_STEP) + dir;
	return clampZoom(steps * ZOOM_STEP);
}

/** A pinch: the zoom it began at, scaled by how far the fingers moved apart. */
export function pinchZoom(start: number, startDistance: number, distance: number): number {
	if (startDistance <= 0) return clampZoom(start);
	return clampZoom((start * distance) / startDistance);
}

/** A double-tap: from Fit to 200%, and from any other zoom back to Fit. */
export function doubleTapZoom(z: number): number {
	return z === ZOOM_FIT ? 2 : ZOOM_FIT;
}

/** A tap on a touch screen: where and when it ended. */
export interface Tap {
	x: number;
	y: number;
	at: number;
}

/** Whether a tap follows the one before closely enough, in time and place, to be a double-tap. */
export function isDoubleTap(before: Tap | undefined, tap: Tap): boolean {
	if (!before) return false;
	return tap.at - before.at <= 300 && Math.hypot(tap.x - before.x, tap.y - before.y) <= 24;
}

export type ViewerKey = 'close' | 'zoomIn' | 'zoomOut' | 'fit';

/** The keys the viewer answers: Escape closes; + and − zoom, 0 fits. A key with Cmd, Ctrl or Alt is the browser's. */
export function viewerKey(event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>): ViewerKey | undefined {
	if (event.key === 'Escape') return 'close';
	if (event.metaKey || event.ctrlKey || event.altKey) return undefined;
	if (event.key === '+' || event.key === '=') return 'zoomIn';
	if (event.key === '-' || event.key === '_') return 'zoomOut';
	if (event.key === '0') return 'fit';
	return undefined;
}

const PHOTO_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;

/** Whether the file is a photo: by its type once the api answers, else by its name. */
export function isPhoto(name: string, mime?: string): boolean {
	return mime !== undefined ? mime.startsWith('image/') : PHOTO_EXT.test(name);
}

/** Whether the file is a PDF, whose pages pdf.js draws. */
export function isPdf(name: string, mime?: string): boolean {
	return mime !== undefined ? mime === 'application/pdf' : /\.pdf$/i.test(name);
}

/** The viewer's state, one per sheet: which file, how far its opening has got, the zoom, and who gets the focus back. */
export class FileViewerState {
	phase = $state<ViewerPhase>('closed');
	file = $state<ViewerFile | undefined>();
	link = $state<OpenLink | undefined>();
	openedAt = $state<Date | undefined>();
	/** The refusal's words when the file could not be opened. */
	refusal = $state<string | undefined>();
	/** Show was pressed for this opening: the file is uncovered while Hide amounts is on. */
	shown = $state(false);
	zoom = $state(ZOOM_FIT);
	/** A PDF's page count, once pdf.js has read it. */
	pages = $state<number | undefined>();
	/** The PDF's page in view, from 1. */
	page = $state(1);
	/** The page ‹ or › asked for: the pages scroll to it (each ask counts, so the same page twice scrolls twice). */
	wanted = $state<{ page: number; seq: number } | undefined>();
	downloading = $state(false);
	/** The refusal's words when a download could not be opened. */
	downloadRefusal = $state<string | undefined>();

	#opener: Focusable | undefined;
	/** Counts each ask, so an answer that comes back after a close or a newer ask is dropped. */
	#turn = 0;

	constructor(private readonly parts: ViewerParts) {}

	get isOpen(): boolean {
		return this.phase !== 'closed';
	}

	get photo(): boolean {
		return this.file !== undefined && isPhoto(this.file.name, this.link?.mime);
	}

	get pdf(): boolean {
		return this.file !== undefined && isPdf(this.file.name, this.link?.mime);
	}

	/** Covered while Hide amounts is on, until Show; only once there is a file to cover. */
	covered(hidden: boolean): boolean {
		return hidden && !this.shown;
	}

	/** Whether the file itself is put on the page: once it is open, and not covered. While it is covered no <img> and no
	 * PDF canvas is made, so the photo or the pages are not in the page at all until Show, whatever the styles do. */
	drawn(hidden: boolean): boolean {
		return this.phase === 'open' && this.link !== undefined && !this.covered(hidden);
	}

	/** Open on a row: the viewer shows at once and the api is asked once, so one press is one logged opening. A press
	 * on the same file while it is already open does nothing. */
	open(file: ViewerFile, opener?: Focusable | null): void {
		if (this.isOpen && this.file?.id === file.id) {
			this.file = file; // the same file for another of its figures: only the line lit moves
			return;
		}
		if (!this.isOpen) this.#opener = opener ?? undefined;
		this.file = file;
		this.#clear();
		void this.#ask();
	}

	/** Try again, after the file could not be opened: a new ask, logged as a new opening. */
	retry(): void {
		if (this.phase !== 'failed') return;
		void this.#ask();
	}

	show(): void {
		this.shown = true;
	}

	zoomIn(): void {
		this.zoom = stepZoom(this.zoom, 1);
	}

	zoomOut(): void {
		this.zoom = stepZoom(this.zoom, -1);
	}

	fit(): void {
		this.zoom = ZOOM_FIT;
	}

	/** ‹ and ›: the page before or after, within the PDF. */
	turnPage(dir: 1 | -1): void {
		if (this.pages === undefined) return;
		const next = Math.min(this.pages, Math.max(1, this.page + dir));
		if (next === this.page) return;
		this.page = next;
		this.wanted = { page: next, seq: (this.wanted?.seq ?? 0) + 1 };
	}

	/** Download: asks the api again with `from: "download"`, then follows the link it answers (an attachment). It waits
	 * while the file is opening, could not be opened or is covered, and a second press while one is on its way does
	 * nothing. Every download is its own logged opening, so a download after the five minutes still works. */
	async download(hidden: boolean): Promise<void> {
		const file = this.file;
		if (!file || this.phase !== 'open' || this.covered(hidden) || this.downloading) return;
		this.downloading = true;
		this.downloadRefusal = undefined;
		const turn = this.#turn;
		const answer = await askOpen(file.id, 'download', this.parts.ask);
		if (turn !== this.#turn) return;
		this.downloading = false;
		if (answer.link) this.parts.save(answer.link.url, answer.link.name);
		else this.downloadRefusal = answer.refusal;
	}

	/** Answers a key pressed inside the viewer; returns what to give the focus back to when the key closed it. */
	key(action: ViewerKey): Focusable | undefined {
		if (action === 'close') return this.close();
		if (action === 'zoomIn') this.zoomIn();
		else if (action === 'zoomOut') this.zoomOut();
		else this.fit();
		return undefined;
	}

	/** Closes the viewer and returns what takes the focus back: the Open that was pressed, if it is still on the page.
	 * An answer still on its way is dropped. */
	close(): Focusable | undefined {
		if (!this.isOpen) return undefined;
		this.#turn += 1;
		this.phase = 'closed';
		this.#clear();
		const back = this.#opener;
		this.#opener = undefined;
		return back?.isConnected ? back : undefined;
	}

	/** The page could not draw the file the link brought (a broken file, or a type this browser cannot show): it says so
	 * in the same words, with Try again. The opening was logged all the same. */
	drawFailed(): void {
		if (this.phase !== 'open') return;
		this.refusal = 'This file could not be opened. Nothing has changed; try again.';
		this.phase = 'failed';
	}

	#clear(): void {
		this.link = undefined;
		this.openedAt = undefined;
		this.refusal = undefined;
		this.shown = false;
		this.zoom = ZOOM_FIT;
		this.pages = undefined;
		this.page = 1;
		this.wanted = undefined;
		this.downloading = false;
		this.downloadRefusal = undefined;
	}

	async #ask(): Promise<void> {
		const file = this.file;
		if (!file) return;
		this.#turn += 1;
		const turn = this.#turn;
		this.phase = 'opening';
		this.refusal = undefined;
		const answer = await askOpen(file.id, 'sheet', this.parts.ask);
		if (turn !== this.#turn) return;
		if (answer.link) {
			this.link = answer.link;
			this.openedAt = this.parts.now();
			this.phase = 'open';
		} else {
			this.refusal = answer.refusal;
			this.phase = 'failed';
		}
	}
}
