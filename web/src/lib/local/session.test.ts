import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetLocalSessions, signInLocal } from './session.ts';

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
