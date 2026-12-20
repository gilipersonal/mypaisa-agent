/** Open on a file's row (MA-148; docs/backend/files-design.md §1, §4). A blank tab opens first, inside the click itself,
 * since a tab opened after an await is stopped by the browser's pop-up blocker; then the api is asked to open the file,
 * which logs the opening and answers a link that works for five minutes; then the tab goes to it. On any failure the
 * tab closes and the row says, in plain words, that the file could not be opened. A row with no `id` is a file the api
 * does not list yet: its Open opens the chat on it, as before. */
import { openRefusal, type OpenLink } from '#lib/api/documents.ts';
import type { FileRow } from '#lib/wealth/records.ts';

/** The tab Open sends to the file: the part of a browser window this needs. */
export interface FileTab {
	opener: unknown;
	location: { href: string };
	close: () => void;
}

export interface OpenParts {
	/** `window.open`, called synchronously inside the click. */
	openTab: (url: string, target: string) => FileTab | null;
	/** Asks the api to open the document (`openDocument` on the app's client). */
	ask: (documentId: string) => Promise<OpenLink>;
}

/** What the browser said when it stopped the blank tab: nothing is asked of the api, so no opening is logged. */
export const BLOCKED =
	'This file could not be opened: the browser stopped its new tab. Allow pop-ups for MyPaisa and try again.';

/** A row's key in its list: the document's id once the api lists it, else its name (as before). */
export function fileKey(row: FileRow): string {
	return opensFile(row) ? row.id : row.name;
}

/** Whether Open asks the api for the file (it has an id), or opens the chat on it (it has none). */
export function opensFile(row: FileRow): row is FileRow & { id: string } {
	return typeof row.id === 'string' && row.id !== '';
}

/** Only a web link is followed: the api answers an https link (on the laptop, the loopback file store's http one). */
function webLink(url: string): boolean {
	try {
		const { protocol } = new URL(url);
		return protocol === 'https:' || protocol === 'http:';
	} catch {
		return false;
	}
}

/** Opens the file in a new tab. Resolves to undefined when the tab is on its way to the file, or to the line to show
 * under the row. The tab is opened before the first await, so call it straight from the click handler. */
export async function openFile(documentId: string, parts: OpenParts): Promise<string | undefined> {
	const tab = parts.openTab('about:blank', '_blank');
	if (!tab) return BLOCKED;
	// The file's page gets no handle on this one.
	tab.opener = null;
	try {
		const link = await parts.ask(documentId);
		if (!webLink(link.url)) throw new Error('the answer carried no web link');
		tab.location.href = link.url;
		return undefined;
	} catch (error) {
		tab.close();
		return openRefusal(error);
	}
}
