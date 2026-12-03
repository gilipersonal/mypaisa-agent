import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminRefused, CheckStopped, type AdminAction } from '#lib/api/admin.ts';
import { StubCheck, StubSignIn, checkScriptOf } from './admin-check.ts';
import { SCENES } from './figures-v5.ts';
import { adminOf, nonAdmins } from './oracle.ts';

/** The household's admin, who confirms, and its first member who is not one, whom the actions are about. */
const ADMIN = adminOf().id;
const MEMBER = nonAdmins()[0]?.id ?? '';
const TODAY = SCENES.clock.today;

const PAUSE: AdminAction = { kind: 'pause', member: MEMBER };
const REMOVE: AdminAction = { kind: 'remove', member: MEMBER };
const NOW = `${TODAY}T10:07:00`;
const MINE = [`apple:${ADMIN}`, `google:${ADMIN}`];

function refusal(fn: () => void): AdminRefused {
	try {
		fn();
	} catch (e) {
		if (e instanceof AdminRefused) return e;
		throw e;
	}
	throw new Error('not refused');
}

describe('MA-76 AC1: the second check is bound to its one action', () => {
	it('takes a fresh sign-in of the member’s own that answers this action’s challenge', () => {
		const check = new StubCheck();
		const c = check.issue(PAUSE, NOW);
		expect(() => {
			check.verify(PAUSE, { way: 'apple', account: `apple:${ADMIN}`, nonce: c.nonce, at: NOW }, MINE, NOW);
		}).not.toThrow();
	});

	it('refuses a sign-in made for another change, even the same kind for another member', () => {
		const check = new StubCheck();
		const c = check.issue(PAUSE, NOW);
		expect(
			refusal(() => {
				check.verify(REMOVE, { way: 'apple', account: `apple:${ADMIN}`, nonce: c.nonce, at: NOW }, MINE, NOW);
			}).reason
		).toBe('not-this-change');
		const d = check.issue(PAUSE, NOW);
		expect(
			refusal(() => {
				check.verify(
					{ kind: 'pause', member: 'meera' },
					{ way: 'apple', account: `apple:${ADMIN}`, nonce: d.nonce, at: NOW },
					MINE,
					NOW
				);
			}).reason
		).toBe('not-this-change');
	});

	it('refuses a nonce it never issued', () => {
		const check = new StubCheck();
		expect(
			refusal(() => {
				check.verify(PAUSE, { way: 'apple', account: `apple:${ADMIN}`, nonce: 'forged', at: NOW }, MINE, NOW);
			}).reason
		).toBe('not-this-change');
	});

	it('uses a sign-in once: the same one again is refused', () => {
		const check = new StubCheck();
		const c = check.issue(PAUSE, NOW);
		const a = { way: 'apple' as const, account: `apple:${ADMIN}`, nonce: c.nonce, at: NOW };
		check.verify(PAUSE, a, MINE, NOW);
		expect(
			refusal(() => {
				check.verify(PAUSE, a, MINE, NOW);
			}).reason
		).toBe('used');
	});
});

describe('MA-76 AC2: a sign-in that is not the member’s, or is stale, is refused', () => {
	it('refuses another account', () => {
		const check = new StubCheck();
		const c = check.issue(PAUSE, NOW);
		expect(
			refusal(() => {
				check.verify(PAUSE, { way: 'apple', account: 'apple:someone-else', nonce: c.nonce, at: NOW }, MINE, NOW);
			}).reason
		).toBe('another-account');
	});

	it('refuses a sign-in five minutes old or more, and says when it was made', () => {
		const check = new StubCheck();
		const c = check.issue(PAUSE, NOW);
		const r = refusal(() => {
			check.verify(
				PAUSE,
				{ way: 'apple', account: `apple:${ADMIN}`, nonce: c.nonce, at: `${TODAY}T10:02:00` },
				MINE,
				NOW
			);
		});
		expect(r.reason).toBe('stale');
		expect(r.madeAt).toBe('10:02');
	});

	it('takes one four minutes and fifty-nine seconds old', () => {
		const check = new StubCheck();
		const c = check.issue(PAUSE, NOW);
		expect(() => {
			check.verify(
				PAUSE,
				{ way: 'google', account: `google:${ADMIN}`, nonce: c.nonce, at: `${TODAY}T10:02:01` },
				MINE,
				NOW
			);
		}).not.toThrow();
	});
});

describe('the simulated Apple, Google and passkey sign-in', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});
	const challenge = { nonce: 'n1', for: 'x', at: NOW };
	const accounts = () => ({ apple: `apple:${ADMIN}`, google: `google:${ADMIN}` });

	it('answers with the member’s account and the challenge’s nonce, after a moment', async () => {
		const p = new StubSignIn(accounts, () => NOW).signIn('apple', challenge);
		vi.advanceTimersByTime(1200);
		await expect(p).resolves.toEqual({ way: 'apple', account: `apple:${ADMIN}`, nonce: 'n1', at: NOW });
	});

	it('plays each scripted outcome', async () => {
		const run = (script: Parameters<typeof checkScriptOf>[0], way: 'apple' | 'passkey' = 'apple') => {
			const p = new StubSignIn(accounts, () => NOW, checkScriptOf(`?check=${script}`), 10).signIn(way, challenge);
			vi.advanceTimersByTime(10);
			return p;
		};
		await expect(run('cancelled')).rejects.toBeInstanceOf(CheckStopped);
		await expect(run('signed-out')).rejects.toMatchObject({ reason: 'signed-out' });
		await expect(run('no-passkey', 'passkey')).rejects.toMatchObject({ reason: 'no-passkey' });
		await expect(run('no-passkey', 'apple')).resolves.toMatchObject({ account: `apple:${ADMIN}` });
		await expect(run('other')).resolves.toMatchObject({ account: 'apple:someone-else' });
		await expect(run('stale')).resolves.toMatchObject({ at: `${TODAY}T10:01:00` });
		await expect(run('passkey', 'passkey')).resolves.toMatchObject({ account: 'passkey:unlinked' });
	});

	it('reads its script from the address, passing by default', () => {
		expect(checkScriptOf('')).toBe('pass');
		expect(checkScriptOf('?check=nonsense')).toBe('pass');
		expect(checkScriptOf(`?as=${MEMBER}&check=stale`)).toBe('stale');
	});
});
