import { describe, expect, it } from 'vitest';
import { ApiError, createApiClient } from '#lib/api/client.ts';
import {
	authConfig,
	googleNonce,
	passkeyRegisterOptions,
	passkeySignInOptions,
	peekClaim,
	registerPasskeyAnswer,
	signInWithGoogle,
	signInWithPasskeyAnswer,
	signOutOnApi,
	takeLinkToken
} from './client.ts';

const json = (status: number, body: unknown) =>
	new Response(status === 204 ? null : JSON.stringify(body), {
		status,
		headers: { 'content-type': status >= 400 ? 'application/problem+json' : 'application/json' }
	});
const problem = (status: number, code: string) => json(status, { type: `about:blank#${code}`, status, detail: code });

/** An api that answers each call with the next answer, and keeps what it was sent. */
function api(...answers: Response[]) {
	const sent: { method: string; path: string; body: unknown; same: boolean }[] = [];
	const answer = async (request: Request) => {
		const text = await request.text();
		sent.push({
			method: request.method,
			path: new URL(request.url).pathname,
			body: text ? (JSON.parse(text) as unknown) : undefined,
			same: request.credentials === 'same-origin'
		});
		return answers.shift() ?? json(500, {});
	};
	const client = createApiClient('http://api.test', answer as unknown as typeof fetch);
	return { client, sent };
}

const ME = { id: 'akash', name: 'Akash Dutta', role: 'owner' as const };

describe('MA-185 AC1: signing in over the api (auth-design §5.1)', () => {
	it('MA-185 AC1: reads the ways in and the Google client id', async () => {
		const { client, sent } = api(json(200, { providers: ['google', 'passkey'], google_client_id: 'web.apps' }));
		await expect(authConfig(client)).resolves.toEqual({ providers: ['google', 'passkey'], googleClientId: 'web.apps' });
		expect(sent).toEqual([{ method: 'GET', path: '/v1/auth/config', body: undefined, same: true }]);
	});

	it('MA-185 AC1: asks for a nonce of a purpose, and posts Google’s token, with a claim’s when there is one', async () => {
		const { client, sent } = api(json(200, { nonce: 'n1' }), json(200, { me: ME }), json(200, { me: ME }));
		await expect(googleNonce(client, 'google_sign_in')).resolves.toBe('n1');
		await expect(signInWithGoogle(client, 'id.token')).resolves.toEqual(ME);
		await expect(signInWithGoogle(client, 'id.token', 'T')).resolves.toEqual(ME);
		expect(sent.map((s) => [s.method, s.path, s.body])).toEqual([
			['POST', '/v1/auth/nonce', { purpose: 'google_sign_in' }],
			['POST', '/v1/auth/google', { id_token: 'id.token' }],
			['POST', '/v1/auth/google', { id_token: 'id.token', claim: 'T' }]
		]);
		expect(sent.every((s) => s.same)).toBe(true);
	});

	it('MA-185 AC1: a passkey sign-in posts the browser’s answer to the api’s challenge', async () => {
		const options = { challenge: 'c', rpId: 'local.dashboard-dev.mypaisapp.com', allowCredentials: [] };
		const credential = { id: 'cred', rawId: 'cred', type: 'public-key', response: {}, clientExtensionResults: {} };
		const { client, sent } = api(json(200, options), json(200, { me: ME }));
		await expect(passkeySignInOptions(client)).resolves.toEqual(options);
		await expect(signInWithPasskeyAnswer(client, credential as never)).resolves.toEqual(ME);
		expect(sent.map((s) => [s.path, s.body])).toEqual([
			['/v1/auth/passkey/options', {}],
			['/v1/auth/passkey', { credential }]
		]);
	});

	it('MA-185 AC2: adding a passkey posts the new credential, and answers how many the member has', async () => {
		const options = { challenge: 'c', rp: { id: 'x', name: 'MyPaisa' } };
		const credential = { id: 'new', rawId: 'new', type: 'public-key', response: {}, clientExtensionResults: {} };
		const { client, sent } = api(json(200, options), json(201, { passkeys: 2 }));
		await expect(passkeyRegisterOptions(client)).resolves.toEqual(options);
		await expect(registerPasskeyAnswer(client, credential as never)).resolves.toBe(2);
		expect(sent.map((s) => s.path)).toEqual(['/v1/auth/passkey/register/options', '/v1/auth/passkey/register']);
	});

	it.each([
		['authConfig', () => authConfig, 503, 'sign_in_unavailable'],
		['googleNonce', () => (c: never) => googleNonce(c, 'claim'), 400, 'invalid'],
		['signInWithGoogle', () => (c: never) => signInWithGoogle(c, 't'), 401, 'not_linked'],
		['passkeySignInOptions', () => passkeySignInOptions, 503, 'sign_in_unavailable'],
		['signInWithPasskeyAnswer', () => (c: never) => signInWithPasskeyAnswer(c, {} as never), 401, 'proof_refused'],
		['passkeyRegisterOptions', () => passkeyRegisterOptions, 401, 'sign_in_again'],
		['registerPasskeyAnswer', () => (c: never) => registerPasskeyAnswer(c, {} as never), 409, 'passkey_known'],
		['peekClaim', () => (c: never) => peekClaim(c, 'T'), 410, 'claim_used']
	] as const)('MA-185 AC3: a refused %s is an ApiError carrying the api’s code', async (_name, call, status, code) => {
		const { client } = api(problem(status, code));
		const err = await (call() as (c: typeof client) => Promise<unknown>)(client).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect(err).toMatchObject({ status, code });
	});
});

describe('MA-416 AC1: a claim link', () => {
	it('MA-416 AC1: peeks who the link is for, without using it', async () => {
		const { client, sent } = api(
			json(200, { member_name: 'Mashu Dutta', login_hint: 'mashu@example.com', expires_at: '2026-12-14T09:42:00Z' })
		);
		await expect(peekClaim(client, 'T')).resolves.toEqual({
			memberName: 'Mashu Dutta',
			loginHint: 'mashu@example.com',
			expiresAt: '2026-12-14T09:42:00Z'
		});
		expect(sent).toEqual([{ method: 'POST', path: '/v1/auth/claims/peek', body: { token: 'T' }, same: true }]);
	});

	/** An address bar and its history, as a link page sees them. */
	function address(hash: string, pathname = '/claim', search = '') {
		const calls: [unknown, string, string][] = [];
		const state = { 'sveltekit:history': 3 };
		return {
			calls,
			state,
			address: {
				location: { hash, pathname, search },
				history: {
					state,
					replaceState: (s: unknown, unused: string, url?: string | URL | null) => {
						calls.push([s, unused, String(url)]);
					}
				}
			}
		};
	}

	it('MA-416 AC1: takes the token from the fragment and drops the fragment from the address bar at once', () => {
		const a = address('#t=Vd7xQ2', '/claim', '?from=mail');
		expect(takeLinkToken(a.address)).toBe('Vd7xQ2');
		// the path and the query stay, the fragment goes, and the router's own history state is kept as it was
		expect(a.calls).toEqual([[a.state, '', '/claim?from=mail']]);
	});

	it('MA-416 AC1: a fragment with no token is still dropped, and gives no token', () => {
		for (const hash of ['#', '#x=1', '#t=', '#t=%20']) {
			const a = address(hash, '/join');
			expect(takeLinkToken(a.address)).toBeUndefined();
			expect(a.calls).toEqual([[a.state, '', '/join']]);
		}
	});

	it('MA-416 AC1: with no fragment there is nothing to take, and the address bar is left alone', () => {
		const a = address('');
		expect(takeLinkToken(a.address)).toBeUndefined();
		expect(a.calls).toEqual([]);
	});
});

describe('MA-172 AC1: signing out on the api (auth-design §3.6, §3.7)', () => {
	it('MA-172 AC1: signs this browser out, or every session, and takes the 204 as done', async () => {
		const { client, sent } = api(json(204, null), json(204, null));
		await signOutOnApi(client, false);
		await signOutOnApi(client, true);
		expect(sent.map((s) => [s.path, s.body])).toEqual([
			['/v1/auth/sign-out', { everywhere: false }],
			['/v1/auth/sign-out', { everywhere: true }]
		]);
	});

	it('MA-172 AC1: an answer that is not a success is an ApiError', async () => {
		const { client } = api(problem(403, 'origin_refused'));
		await expect(signOutOnApi(client, false)).rejects.toMatchObject({ status: 403, code: 'origin_refused' });
	});
});
