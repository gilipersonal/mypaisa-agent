import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetLocalSessions, localMember, signInLocal } from './session.ts';

function answering(...statuses: number[]) {
	const queue = [...statuses];
	return vi.fn((_url: RequestInfo | URL, _init?: RequestInit) =>
		Promise.resolve(new Response('{}', { status: queue.shift() ?? 200 }))
	);
}

afterEach(() => {
	forgetLocalSessions();
});

describe('signInLocal', () => {
	it('MA-388 AC7: posts the member to the local sign-in once a page, and the cookie carries the session', async () => {
		const fake = answering(200);
		await Promise.all([signInLocal('akash', fake), signInLocal('akash', fake)]);
		await signInLocal('akash', fake);
		expect(fake).toHaveBeenCalledTimes(1);
		const [url, init] = fake.mock.calls[0] ?? [];
		expect(url).toBe('/v1/auth/local');
		expect(init?.method).toBe('POST');
		expect(init?.credentials).toBe('same-origin');
		expect(JSON.parse(init?.body as string)).toEqual({ member: 'akash' });
	});

	it('MA-388 AC7: signs each member in by themself', async () => {
		const fake = answering(200, 200);
		await signInLocal('akash', fake);
		await signInLocal('mashu', fake);
		expect(fake).toHaveBeenCalledTimes(2);
	});

	it('MA-388 AC7: a refused sign-in rejects, and the next read tries again', async () => {
		const fake = answering(401, 200);
		await expect(signInLocal('akash', fake)).rejects.toThrow('answered 401');
		await expect(signInLocal('akash', fake)).resolves.toBeUndefined();
		expect(fake).toHaveBeenCalledTimes(2);
	});

	it('uses the page’s fetch when none is given', async () => {
		const fake = answering(200);
		vi.stubGlobal('fetch', fake);
		try {
			await signInLocal('mani');
			expect(fake).toHaveBeenCalledTimes(1);
		} finally {
			vi.unstubAllGlobals();
		}
	});
});

describe('localMember', () => {
	it('MA-414 AC1: signs in as the member this browser named, though the stub does not hold them', () => {
		expect(localMember('owner_arun', 'akash')).toBe('owner_arun');
	});

	it('MA-414 AC2: with no member named, or a blank one, signs in as the stub member', () => {
		expect(localMember(undefined, 'akash')).toBe('akash');
		expect(localMember('', 'akash')).toBe('akash');
		expect(localMember('  ', 'akash')).toBe('akash');
	});

	it('MA-414 AC1: the shell signs in through it, with the session member first', async () => {
		const { readFileSync } = await import('node:fs');
		const shell = readFileSync(new URL('../components/shell/AppShell.svelte', import.meta.url), 'utf8');
		expect(shell).toContain('signInLocal(localMember(signedIn, household.me))');
		expect(shell).not.toContain('signInLocal(household.me)');
	});
});
