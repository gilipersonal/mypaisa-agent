import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '#lib/api/client.ts';

// The browser's WebAuthn, through @simplewebauthn/browser, mocked: no test makes a real passkey.
const browser = vi.hoisted(() => ({
	supported: true,
	calls: [] as [string, unknown][]
}));
vi.mock('@simplewebauthn/browser', () => ({
	browserSupportsWebAuthn: () => browser.supported,
	startAuthentication: (o: unknown) => {
		browser.calls.push(['authenticate', o]);
		return Promise.resolve({ id: 'cred', rawId: 'cred', type: 'public-key', response: {}, clientExtensionResults: {} });
	},
	startRegistration: (o: unknown) => {
		browser.calls.push(['register', o]);
		return Promise.resolve({ id: 'new', rawId: 'new', type: 'public-key', response: {}, clientExtensionResults: {} });
	}
}));

const { addPasskey, browserPasskeys, isCancel, signInWithPasskey } = await import('./passkey.ts');

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function api(...answers: Response[]) {
	const paths: string[] = [];
	const bodies: unknown[] = [];
	const answer = async (request: Request) => {
		paths.push(new URL(request.url).pathname);
		bodies.push(JSON.parse(await request.text()) as unknown);
		return answers.shift() ?? json(500, {});
	};
	const client = createApiClient('http://api.test', answer as unknown as typeof fetch);
	return { client, paths, bodies };
}

const ME = { id: 'akash', name: 'Akash Dutta', role: 'owner' };

describe('MA-185 AC1: passkeys in the browser (auth-design §3.3, §3.4; WebAuthn mocked)', () => {
	it('MA-185 AC1: signs in with a discoverable passkey: the api’s challenge, the browser’s answer, the api’s check', async () => {
		const options = { challenge: 'c1', rpId: 'local.dashboard-dev.mypaisapp.com', allowCredentials: [] };
		const { client, paths, bodies } = api(json(200, options), json(200, { me: ME }));
		browser.calls.length = 0;
		await expect(signInWithPasskey(client, browserPasskeys)).resolves.toEqual(ME);
		expect(paths).toEqual(['/v1/auth/passkey/options', '/v1/auth/passkey']);
		expect(browser.calls).toEqual([['authenticate', { optionsJSON: options }]]);
		expect(bodies[1]).toEqual({
			credential: { id: 'cred', rawId: 'cred', type: 'public-key', response: {}, clientExtensionResults: {} }
		});
	});

	it('MA-185 AC2: adds a passkey for this browser with the api’s options, and answers how many there are', async () => {
		const options = { challenge: 'c2', rp: { id: 'local.dashboard-dev.mypaisapp.com', name: 'MyPaisa' } };
		const { client, paths } = api(json(200, options), json(201, { passkeys: 1 }));
		browser.calls.length = 0;
		await expect(addPasskey(client, browserPasskeys)).resolves.toBe(1);
		expect(paths).toEqual(['/v1/auth/passkey/register/options', '/v1/auth/passkey/register']);
		expect(browser.calls).toEqual([['register', { optionsJSON: options }]]);
	});

	it('MA-185 AC3: a browser without WebAuthn says so, and the page hides the passkey', () => {
		browser.supported = false;
		expect(browserPasskeys.supported()).toBe(false);
		browser.supported = true;
		expect(browserPasskeys.supported()).toBe(true);
	});

	it('MA-185 AC3: the member closing the browser’s sheet, or its timing out, is a cancel; anything else is not', () => {
		const named = (name: string) => Object.assign(new Error('x'), { name });
		expect(isCancel(named('NotAllowedError'))).toBe(true);
		expect(isCancel(named('AbortError'))).toBe(true);
		expect(isCancel(named('SecurityError'))).toBe(false);
		expect(isCancel(new TypeError('Failed to fetch'))).toBe(false);
		expect(isCancel({ name: 'NotAllowedError' })).toBe(false);
	});

	it('MA-185 AC3: a cancelled sheet stops the sign-in before anything is posted', async () => {
		const { client, paths } = api(json(200, { challenge: 'c' }));
		const cancelling = {
			supported: () => true,
			authenticate: () => Promise.reject(Object.assign(new Error('closed'), { name: 'NotAllowedError' })),
			register: () => Promise.reject(new Error('unused'))
		};
		const err = await signInWithPasskey(client, cancelling).catch((e: unknown) => e);
		expect(isCancel(err)).toBe(true);
		expect(paths).toEqual(['/v1/auth/passkey/options']);
	});
});
