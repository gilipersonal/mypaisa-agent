/** Opening a kept file (MA-148; docs/backend/files-design.md §4): `POST /v1/documents/{document_id}/open` with
 * `{"from": "sheet"}`. The api writes the opening's audit row first, then answers a link to the file that works for five
 * minutes. It is a POST, not a GET, so it carries the Origin and JSON checks every write has, and the link never sits in
 * the browser's history (decision 9). A refusal is an `ApiError`: 403 for a viewer, 404 `no_such_file` for a file the
 * reader may not open (its existence is not confirmed), 503 `files_unavailable` when no file store is set up.
 * Shared by both doors (lesson 48): no Svelte, no Svelte Query, no `import.meta.env`. */
import { ApiError, toApiError, type ApiClient } from './client.ts';

/** The answer: a link that works for five minutes, when it stops working, and the file's name and type. */
export interface OpenLink {
	url: string;
	expiresAt: string;
	name: string;
	mime: string;
}

/** Where the opening was asked from; the sheet's Open is the only one so far (the Audit screen's comes with MA-149). */
export type OpenFrom = 'sheet';

/** Asks the api to open the file: the opening is logged, then the link comes back. */
export async function openDocument(api: ApiClient, documentId: string, from: OpenFrom = 'sheet'): Promise<OpenLink> {
	const { data, error, response } = await api.POST('/v1/documents/{document_id}/open', {
		params: { path: { document_id: documentId } },
		body: { from }
	});
	if (data === undefined) throw toApiError(response.status, error);
	return data;
}

/** The line under a file's row when it could not be opened, in plain words, for each refusal the api makes and for
 * anything else (no answer, a broken link). */
export function openRefusal(error: unknown): string {
	if (error instanceof ApiError) {
		if (error.status === 404) return 'This file could not be opened: there is no file here that you can open.';
		if (error.status === 403) return 'This file could not be opened: files are not open to a viewer.';
		if (error.status === 503)
			return 'This file could not be opened: files are not set up here yet. Nothing has changed; try again later.';
	}
	return 'This file could not be opened. Nothing has changed; try again.';
}
