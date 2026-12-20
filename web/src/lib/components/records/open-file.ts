/** Open on a file's row (MA-148; docs/backend/files-design.md §1, §4; decision.md, the pick: A). Open shows the viewer
 * over the page at once (viewer.svelte.ts, FileViewer.svelte) and asks the api to open the file, which logs the opening
 * and answers a link that works for five minutes; nothing opens a tab any more. Download asks again, with
 * `from: "download"`, so it is an opening of its own. On any failure the viewer says, in plain words, that the file could
 * not be opened. A row with no `id` is a file the api does not list yet: its Open opens the chat on it, as before. */
import { DOCUMENT_HOSTS, LOOPBACK_DOCUMENT_HOST } from '#lib/api/document-hosts.ts';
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

/** The origins a kept file's link may have: exactly the CSP's. */
const HOSTS: ReadonlySet<string> = new Set(DOCUMENT_HOSTS);

/** Only a document host's link is used, to view or to download: its origin must be exactly one of the hosts the CSP
 * names (DOCUMENT_HOSTS), over https, or over plain http only for the laptop's loopback file store, with no user or
 * password in it. Any other origin, a link with no origin (`javascript:`, `data:`) or text that is not a URL is refused, and the viewer says the file could
 * not be opened. */
export function documentLink(url: string): boolean {
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		return false;
	}
	const { origin, protocol, username, password } = parsed;
	if (!HOSTS.has(origin) || username !== '' || password !== '') return false;
	return protocol === 'https:' || (protocol === 'http:' && origin === LOOPBACK_DOCUMENT_HOST);
}

/** Asks the api to open the document (`openDocument` on the app's client). */
export type AskOpen = (documentId: string, from: OpenFrom) => Promise<OpenLink>;

/** What one ask came to: the link, or the refusal in plain words. */
export type Opened = { link: OpenLink; refusal?: undefined } | { link?: undefined; refusal: string };

/** Asks the api once, so one press is one logged opening. An answer whose link is not a document host's is never
 * used: it comes back as the refusal, in the same words as any file that could not be opened. */
export async function askOpen(documentId: string, from: OpenFrom, ask: AskOpen): Promise<Opened> {
	try {
		const link = await ask(documentId, from);
		if (!documentLink(link.url)) throw new Error('the answer carried no document host’s link');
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
 * attachment, so the browser saves it and the page stays. A link that is not a document host's is never followed. */
export function saveLink(url: string, name: string, doc: LinkDocument): void {
	if (!documentLink(url)) return;
	const a = doc.createElement('a');
	a.href = url;
	a.download = name;
	a.rel = 'noopener';
	a.hidden = true;
	doc.body.append(a as never);
	a.click();
	a.remove();
}
