/** Opening a kept file (MA-148; docs/backend/files-design.md §4): `POST /v1/documents/{document_id}/open` with
 * `{"from": "sheet"}` to show it in the viewer over the sheet, or `{"from": "download"}` to save it (decision.md, the
 * pick: A). The api writes the opening's audit row first, then answers a link to the file that works for five minutes,
 * and what the viewer shows beside it; so every download is an opening of its own. It is a POST, not a GET, so it
 * carries the Origin and JSON checks every write has, and the link never sits in the browser's history (decision 9). A refusal is an `ApiError`: 403 for a viewer, 404 `no_such_file` for a file the
 * reader may not open (its existence is not confirmed), 503 `files_unavailable` when no file store is set up.
 * Shared by both doors (lesson 48): no Svelte, no Svelte Query, no `import.meta.env`. */
import type { components } from '#lib/api-types.d.ts';
import { ApiError, toApiError, type ApiClient } from './client.ts';

/** The answer, as the api's OpenOut: a link that works for five minutes, when it stops working, and what the viewer
 * shows beside the file: its name, type and size in bytes, who sent it (a display name) and when, and its caption (null
 * when it has none). */
export type OpenLink = components['schemas']['OpenOut'];

/** How the file is opened, as the api's OpenIn: shown in the viewer over a record's sheet, or saved from there (an
 * attachment). The Audit screen's comes with MA-149. */
export type OpenFrom = components['schemas']['OpenIn']['from'];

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
