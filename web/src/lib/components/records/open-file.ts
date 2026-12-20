/** Open on a file's row (MA-148; docs/backend/files-design.md §1, §4; decision.md, the pick: A). Open shows the viewer
 * over the page at once (viewer.svelte.ts, FileViewer.svelte) and asks the api to open the file, which logs the opening
 * and answers a link that works for five minutes; nothing opens a tab any more. Download asks again, with
 * `from: "download"`, so it is an opening of its own. On any failure the viewer says, in plain words, that the file could
 * not be opened. A row with no `id` is a file the api does not list yet: its Open opens the chat on it, as before. */
import { openRefusal, type OpenFrom, type OpenLink } from '#lib/api/documents.ts';
import type { FileRow } from '#lib/wealth/records.ts';

/** A row's key in its list: the document's id once the api lists it, else its name (as before). */
export function fileKey(row: FileRow): string {
	return opensFile(row) ? row.id : row.name;
}

/** Whether Open asks the api for the file (it has an id), or opens the chat on it (it has none). */
export function opensFile(row: FileRow): row is FileRow & { id: string } {
	return typeof row.id === 'string' && row.id !== '';
}

/** Only a web link is used: the api answers an https link (on the laptop, the loopback file store's http one). */
export function webLink(url: string): boolean {
	try {
		const { protocol } = new URL(url);
		return protocol === 'https:' || protocol === 'http:';
	} catch {
		return false;
	}
}

/** Asks the api to open the document (`openDocument` on the app's client). */
export type AskOpen = (documentId: string, from: OpenFrom) => Promise<OpenLink>;

/** What one ask came to: the link, or the refusal in plain words. */
export type Opened = { link: OpenLink; refusal?: undefined } | { link?: undefined; refusal: string };

/** Asks the api once, so one press is one logged opening. An answer whose link is not a web link is never used. */
export async function askOpen(documentId: string, from: OpenFrom, ask: AskOpen): Promise<Opened> {
	try {
		const link = await ask(documentId, from);
		if (!webLink(link.url)) throw new Error('the answer carried no web link');
		return { link };
	} catch (error) {
		return { refusal: openRefusal(error) };
	}
}

/** The part of the page a download needs: a way to make a link and somewhere to put it for a moment. */
export interface LinkDocument {
	createElement: (tag: 'a') => Pick<HTMLAnchorElement, 'href' | 'download' | 'rel' | 'hidden' | 'click' | 'remove'>;
	body: { append: (node: never) => void };
}

/** Follows a download's link through a hidden link, then takes the link away. The api answers the download as an
 * attachment, so the browser saves it and the page stays. */
export function saveLink(url: string, name: string, doc: LinkDocument): void {
	if (!webLink(url)) return;
	const a = doc.createElement('a');
	a.href = url;
	a.download = name;
	a.rel = 'noopener';
	a.hidden = true;
	doc.body.append(a as never);
	a.click();
	a.remove();
}
