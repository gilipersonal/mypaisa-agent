import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '#lib/api/client.ts';

const steps: string[] = [];
vi.mock('#lib/components/shell/curtain.ts', () => ({
	curtain: () => ({
		fall: (line: string) => {
			steps.push(`fall: ${line}`);
			return Promise.resolve();
		},
		done: (line: string, sub: string) => {
			steps.push(`done: ${line} / ${sub}`);
			return Promise.resolve();
		}
	})
}));

const { SIGNED_OUT_LINE, signOutBehindCurtain } = await import('./signout.ts');

/** The session as sign-out sees it: an api that answers as told, and the forgetting of what this browser kept. */
function session(answer: () => Promise<Response>) {
	const bodies: unknown[] = [];
	const fake = async (request: Request) => {
		bodies.push(JSON.parse(await request.text()) as unknown);
		steps.push(`api: ${new URL(request.url).pathname}`);
		return answer();
	};
	return {
		bodies,
		api: createApiClient('http://api.test', fake as unknown as typeof fetch),
		forget: () => steps.push('forgotten: the figures, the corrections and the chat’s outbox'),
		note: (why: string) => steps.push(`noted for the door: ${why}`)
	};
}

const toSignIn = () => {
	steps.push('to sign-in');
	return Promise.resolve();
};

describe('MA-172 AC1: signing out happens behind the curtain, through the api (MA-390 AC2; auth-design §3.6)', () => {
	beforeEach(() => {
		steps.length = 0;
	});

	it('MA-172 AC1: covers the window first, ends this browser’s session on the api, forgets, says so, then goes to sign-in', async () => {
		const s = session(() => Promise.resolve(new Response(null, { status: 204 })));
		await signOutBehindCurtain(s, false, toSignIn);
		expect(steps).toEqual([
			'fall: Signing out…',
			'api: /v1/auth/sign-out',
			'forgotten: the figures, the corrections and the chat’s outbox',
			`done: Signed out safely / ${SIGNED_OUT_LINE}`,
			'to sign-in'
		]);
		expect(s.bodies).toEqual([{ everywhere: false }]);
	});

	it('MA-172 AC2: sign out everywhere (s1) ends every session the member has', async () => {
		const s = session(() => Promise.resolve(new Response(null, { status: 204 })));
		await signOutBehindCurtain(s, true, toSignIn);
		expect(steps[0]).toBe('fall: Signing out everywhere…');
		expect(steps).toContain(`done: Signed out safely / ${SIGNED_OUT_LINE}`);
		expect(s.bodies).toEqual([{ everywhere: true }]);
	});

	it('MA-172 AC1: with no answer from the api, this browser still forgets, and the curtain does not say “safely”', async () => {
		for (const answer of [
			() => Promise.reject(new TypeError('Failed to fetch')),
			() => Promise.resolve(new Response('{}', { status: 503 }))
		]) {
			steps.length = 0;
			await signOutBehindCurtain(session(answer), false, toSignIn);
			expect(steps).toEqual([
				'fall: Signing out…',
				'api: /v1/auth/sign-out',
				'forgotten: the figures, the corrections and the chat’s outbox',
				'noted for the door: unreached',
				'to sign-in'
			]);
		}
	});
});

describe('MA-432 AC3: the curtain says it once the session has ended, with its line', () => {
	beforeEach(() => {
		steps.length = 0;
	});

	it('MA-432 AC3: “Signed out safely” comes with the line that says what this browser forgot, after the forgetting', async () => {
		await signOutBehindCurtain(
			session(() => Promise.resolve(new Response(null, { status: 204 }))),
			false,
			toSignIn
		);
		const done = steps.findIndex((s) => s.startsWith('done: '));
		expect(done).toBeGreaterThan(steps.indexOf('forgotten: the figures, the corrections and the chat’s outbox'));
		expect(done).toBeLessThan(steps.indexOf('to sign-in'));
		expect(SIGNED_OUT_LINE).toBe('This browser has forgotten your sign-in. Your household’s records are untouched.');
	});
});
