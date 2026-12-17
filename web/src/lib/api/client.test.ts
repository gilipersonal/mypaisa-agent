import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient, endsSession, toApiError } from './client.ts';
import { livenessQuery, readinessQuery } from './queries.ts';
import { createQueryClient, shouldRetry } from '#lib/query/client.ts';

function fakeFetch(status: number, body: unknown, contentType = 'application/json'): typeof fetch {
	return () =>
		Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': contentType } }));
}

/** Runs a query definition's fetch, as TanStack Query would. */
async function run<T>(options: { queryFn?: unknown }): Promise<T> {
	const fn = options.queryFn as () => Promise<T>;
	return fn();
}

describe('the api client and its queries', () => {
	it('reads the liveness', async () => {
		const api = createApiClient(
			'http://api.test',
			fakeFetch(200, { status: 'ok', version: '0.1.0', environment: 'dev' })
		);
		await expect(run(livenessQuery(api))).resolves.toEqual({ status: 'ok', version: '0.1.0', environment: 'dev' });
	});

	it('turns a problem into an ApiError with its code', async () => {
		const problem = { type: 'about:blank#internal', title: 'Internal Server Error', status: 500, detail: 'Logged.' };
		const api = createApiClient('http://api.test', fakeFetch(500, problem, 'application/problem+json'));
		const err = await run(livenessQuery(api)).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect(err).toMatchObject({ status: 500, code: 'internal', message: 'Logged.' });
	});

	it('takes a 503 readiness as an answer naming the failed check', async () => {
		const body = {
			status: 'not_ready',
			checks: [{ name: 'table', status: 'fail', duration_ms: 3, detail: 'timed out' }]
		};
		const api = createApiClient('http://api.test', fakeFetch(503, body));
		await expect(run(readinessQuery(api))).resolves.toEqual(body);
	});

	it('throws on a 503 that is not the readiness report (a CDN error page)', async () => {
		const api = createApiClient('http://api.test', fakeFetch(503, '<html>Service Unavailable</html>', 'text/html'));
		await expect(run(readinessQuery(api))).rejects.toBeInstanceOf(ApiError);
	});

	it('throws on any other readiness failure', async () => {
		const api = createApiClient('http://api.test', fakeFetch(500, { detail: 'down' }));
		await expect(run(readinessQuery(api))).rejects.toBeInstanceOf(ApiError);
	});

	it('reads a ready answer', async () => {
		const api = createApiClient('http://api.test', fakeFetch(200, { status: 'ready', checks: [] }));
		await expect(run(readinessQuery(api))).resolves.toEqual({ status: 'ready', checks: [] });
	});
});

describe('toApiError', () => {
	it('falls back to the status when the body is no problem', () => {
		expect(toApiError(502, 'Bad gateway')).toMatchObject({ code: 'http_502', message: 'The request failed (502).' });
		expect(toApiError(404, null)).toMatchObject({ status: 404, code: 'http_404' });
	});

	it('MA-185 AC3: keeps a problem’s own members beside the four RFC 9457 names', () => {
		const used = toApiError(410, {
			type: 'about:blank#claim_used',
			title: 'Gone',
			status: 410,
			detail: 'Used.',
			used_at: '2026-12-14T09:20:00Z'
		});
		expect(used).toMatchObject({ status: 410, code: 'claim_used', message: 'Used.' });
		expect(used.extra).toEqual({ used_at: '2026-12-14T09:20:00Z' });
		expect(toApiError(500, { type: 5, detail: 7 })).toMatchObject({
			code: 'http_500',
			message: 'The request failed (500).'
		});
		expect(new ApiError(400, 'x', 'y').extra).toEqual({});
	});
});

describe('MA-185 AC3: the session watch (auth-design §8.2)', () => {
	const problem = (status: number, code: string) =>
		new Response(JSON.stringify({ type: `about:blank#${code}`, status, detail: `${code}.` }), {
			status,
			headers: { 'content-type': 'application/problem+json' }
		});

	async function seen(path: '/v1/members' | '/v1/rates', answer: Response) {
		const refusals: ApiError[] = [];
		const api = createApiClient(
			'http://api.test',
			() => Promise.resolve(answer),
			(r) => refusals.push(r)
		);
		const { error, response } = await api.GET(path);
		return { refusals, error: error as unknown, status: response.status };
	}

	it('MA-185 AC3: tells the page of a 401 session_ended and a 403 paused from any call, and passes the answer on', async () => {
		const ended = await seen('/v1/members', problem(401, 'session_ended'));
		expect(ended.refusals).toHaveLength(1);
		expect(ended.refusals[0]).toMatchObject({ status: 401, code: 'session_ended' });
		expect(ended.status).toBe(401);
		expect(ended.error).toMatchObject({ type: 'about:blank#session_ended' });
		const paused = await seen('/v1/rates', problem(403, 'paused'));
		expect(paused.refusals.map((r) => r.code)).toEqual(['paused']);
	});

	it('MA-185 AC3: says nothing of any other answer: no session yet, another refusal, a success, a body that is not JSON', async () => {
		for (const answer of [
			problem(401, 'unauthenticated'),
			problem(403, 'not_for_viewers'),
			problem(401, 'proof_refused'),
			problem(503, 'session_ended'),
			new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }),
			new Response('<html>', { status: 401, headers: { 'content-type': 'text/html' } })
		]) {
			expect((await seen('/v1/rates', answer)).refusals).toEqual([]);
		}
	});

	it('MA-185 AC3: sign-in’s own routes answer their page, never the watch', async () => {
		const refusals: ApiError[] = [];
		const api = createApiClient(
			'http://api.test',
			() => Promise.resolve(problem(403, 'paused')),
			(r) => refusals.push(r)
		);
		const { response } = await api.POST('/v1/auth/google', { body: { id_token: 't' } });
		expect(response.status).toBe(403);
		expect(refusals).toEqual([]);
	});

	it('MA-185 AC1: by default it calls the page’s own fetch, on its own origin', async () => {
		const asked: string[] = [];
		vi.stubGlobal(
			'fetch',
			vi.fn((request: Request) => {
				asked.push(new URL(request.url).pathname);
				return Promise.resolve(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }));
			})
		);
		try {
			await createApiClient('http://api.test').GET('/v1/rates');
			expect(asked).toEqual(['/v1/rates']);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('MA-185 AC3: a client with no watch passes every answer on', async () => {
		const api = createApiClient('http://api.test', () => Promise.resolve(problem(401, 'session_ended')));
		expect((await api.GET('/v1/members')).response.status).toBe(401);
		expect(endsSession(new ApiError(401, 'session_ended', ''))).toBe(true);
		expect(endsSession(new ApiError(403, 'paused', ''))).toBe(true);
		expect(endsSession(new ApiError(403, 'session_ended', ''))).toBe(false);
		expect(endsSession(new ApiError(401, 'paused', ''))).toBe(false);
	});
});

describe('the query client', () => {
	it('never retries a 4xx the api meant, and retries anything else twice', () => {
		expect(shouldRetry(0, new ApiError(404, 'not_found', 'x'))).toBe(false);
		expect(shouldRetry(0, new ApiError(503, 'unavailable', 'x'))).toBe(true);
		expect(shouldRetry(0, new ApiError(429, 'http_429', 'x'))).toBe(true);
		expect(shouldRetry(0, new ApiError(408, 'http_408', 'x'))).toBe(true);
		expect(shouldRetry(1, new Error('network'))).toBe(true);
		expect(shouldRetry(2, new Error('network'))).toBe(false);
	});

	it('is built with those defaults', () => {
		const qc = createQueryClient();
		expect(qc.getDefaultOptions().queries?.staleTime).toBe(30_000);
		expect(qc.getDefaultOptions().mutations?.retry).toBe(false);
	});
});
