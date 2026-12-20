import { describe, expect, it } from 'vitest';
import { ApiError, createApiClient, type SessionWatch } from './client.ts';
import { openDocument, openRefusal } from './documents.ts';

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': status >= 400 ? 'application/problem+json' : 'application/json' }
	});
const problem = (status: number, code: string) => json(status, { type: `about:blank#${code}`, status, detail: code });

/** An api that answers each call with the next answer, and keeps what it was sent. */
function api(watch?: SessionWatch, ...answers: Response[]) {
	const sent: { method: string; path: string; body: unknown; type: string | null; same: boolean }[] = [];
	const answer = async (request: Request) => {
		const text = await request.text();
		sent.push({
			method: request.method,
			path: new URL(request.url).pathname,
			body: text ? (JSON.parse(text) as unknown) : undefined,
			type: request.headers.get('content-type'),
			same: request.credentials === 'same-origin'
		});
		return answers.shift() ?? json(500, {});
	};
	const client = createApiClient('http://api.test', answer as unknown as typeof fetch, watch);
	return { client, sent };
}

const LINK = {
	url: 'https://files.test/h/m/2026/12/doc1?X-Amz-Signature=s',
	expiresAt: '2026-12-21T10:05:00Z',
	name: 'deposit-slip.jpg',
	mime: 'image/jpeg',
	size: 1_200_000,
	sentBy: 'Akash',
	sentAt: '2026-12-20T18:42:00Z',
	caption: 'the deposit receipt'
};

describe('MA-148 AC3: opening a kept file over the api (files-design §4)', () => {
	it('MA-148 AC3: posts {"from": "sheet"} as JSON to the document’s open route, same-origin, and answers the link', async () => {
		const { client, sent } = api(undefined, json(200, LINK));
		await expect(openDocument(client, 'doc1')).resolves.toEqual(LINK);
		expect(sent).toEqual([
			{
				method: 'POST',
				path: '/v1/documents/doc1/open',
				body: { from: 'sheet' },
				type: 'application/json',
				same: true
			}
		]);
	});

	it('MA-148 AC3: Download posts {"from": "download"} to the same route, so every download is an opening of its own', async () => {
		const { client, sent } = api(undefined, json(200, LINK), json(200, LINK));
		await openDocument(client, 'doc1', 'download');
		await openDocument(client, 'doc1', 'download');
		expect(sent.map((s) => [s.method, s.path, s.body])).toEqual([
			['POST', '/v1/documents/doc1/open', { from: 'download' }],
			['POST', '/v1/documents/doc1/open', { from: 'download' }]
		]);
	});

	it('MA-148 AC3: a document id is sent as one path segment, escaped', async () => {
		const { client, sent } = api(undefined, json(200, LINK));
		await openDocument(client, 'a/b');
		expect(sent[0]?.path).toBe('/v1/documents/a%2Fb/open');
	});

	it('MA-148 AC3: each refusal is an ApiError with the api’s status and code', async () => {
		const { client } = api(
			undefined,
			problem(404, 'no_such_file'),
			problem(403, 'not_for_viewers'),
			problem(503, 'files_unavailable')
		);
		for (const [status, code] of [
			[404, 'no_such_file'],
			[403, 'not_for_viewers'],
			[503, 'files_unavailable']
		] as const) {
			const refusal = await openDocument(client, 'doc1').catch((e: unknown) => e);
			expect(refusal).toBeInstanceOf(ApiError);
			expect(refusal).toMatchObject({ status, code });
		}
	});

	it('MA-148 AC3: a session that ended on the open call reaches the client’s session watch', async () => {
		const seen: string[] = [];
		const { client } = api((r) => seen.push(r.code), problem(401, 'session_ended'));
		await expect(openDocument(client, 'doc1')).rejects.toMatchObject({ status: 401 });
		expect(seen).toEqual(['session_ended']);
	});
});

describe('MA-148 AC3: the line under a file that could not be opened', () => {
	it('MA-148 AC3: says each refusal in plain words, each saying the file could not be opened', () => {
		const lines = [
			openRefusal(new ApiError(404, 'no_such_file', 'x')),
			openRefusal(new ApiError(403, 'not_for_viewers', 'x')),
			openRefusal(new ApiError(503, 'files_unavailable', 'x')),
			openRefusal(new ApiError(500, 'http_500', 'x')),
			openRefusal(new TypeError('Failed to fetch'))
		];
		expect(lines).toEqual([
			'This file could not be opened: there is no file here that you can open.',
			'This file could not be opened: files are not open to a viewer.',
			'This file could not be opened: files are not set up here yet. Nothing has changed; try again later.',
			'This file could not be opened. Nothing has changed; try again.',
			'This file could not be opened. Nothing has changed; try again.'
		]);
		// Never the api's own detail or code.
		for (const line of lines) expect(line).not.toMatch(/no_such_file|files_unavailable|not_for_viewers|http_/);
	});
});
