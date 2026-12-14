import { describe, expect, it } from 'vitest';
import { CLAIM, GOOGLE_RETURN, HOME, JOIN, SIGN_IN, guard, isDoor, type Guarded } from './guard.ts';

type Why = 'none' | 'ended' | 'paused' | 'noanswer';

/** A session whose check answers as told, and which keeps what the guard notes and remembers. */
function session(answer: { kind: 'in' } | { kind: 'out'; why: Why }) {
	const noted: Why[] = [];
	const kept: string[] = [];
	let checks = 0;
	const s: Guarded = {
		check: () => {
			checks += 1;
			return Promise.resolve(answer);
		},
		note: (why) => noted.push(why),
		remember: (path) => kept.push(path)
	};
	return { s, noted, kept, checks: () => checks };
}

const at = (path: string) => new URL(`https://local.dashboard-dev.mypaisapp.com${path}`);

describe('MA-185 AC4: who may open which page, by the api’s session (auth-design §8.2)', () => {
	it('MA-185 AC4: the sign-in page, an invite link and a claim link are drawn without the shell', () => {
		for (const p of ['/sign-in', '/sign-in/', '/join', '/join/', '/claim', '/claim/']) expect(isDoor(p)).toBe(true);
		for (const p of ['/', '/assets', '/join/8Kq2Xw', '/claim/x', '/sign-in/x', '/you']) expect(isDoor(p)).toBe(false);
		expect([SIGN_IN, JOIN, CLAIM, HOME]).toEqual(['/sign-in', '/join', '/claim', '/']);
	});

	it.each(['/', '/projection', '/more', '/chat', '/admin', '/assets/ppfas'])(
		'MA-185 AC4: signed out, %s goes to sign-in, and is kept to go back to',
		async (path) => {
			const g = session({ kind: 'out', why: 'none' });
			await expect(guard(at(`${path}?view=mashu`), g.s)).resolves.toBe(SIGN_IN);
			expect(g.kept).toEqual([`${path}?view=mashu`]);
			expect(g.noted).toEqual(['none']);
		}
	);

	it('MA-185 AC4: signed in, every page of the app opens, and nothing is noted', async () => {
		const g = session({ kind: 'in' });
		await expect(guard(at('/budget'), g.s)).resolves.toBeUndefined();
		expect(g.kept).toEqual([]);
		expect(g.noted).toEqual([]);
	});

	it('MA-185 AC4: no address switch lets a page in any more (?as=, ?stub=, ?state=, MA-35’s and the rest)', async () => {
		for (const q of ['?as=mashu', '?stub=empty', '?checkin=emi', '?local', '?setup=owner', '?pause=fail', '?admin=x']) {
			const g = session({ kind: 'out', why: 'none' });
			await expect(guard(at(`/${q}`), g.s)).resolves.toBe(SIGN_IN);
		}
		const g = session({ kind: 'in' });
		await expect(guard(at('/sign-in?state=paused'), g.s)).resolves.toBe(HOME);
	});

	it('MA-185 AC4: a signed-in member who opens sign-in goes Home; signed out, the page opens with why', async () => {
		await expect(guard(at('/sign-in'), session({ kind: 'in' }).s)).resolves.toBe(HOME);
		const g = session({ kind: 'out', why: 'ended' });
		await expect(guard(at('/sign-in/'), g.s)).resolves.toBeUndefined();
		expect(g.noted).toEqual(['ended']);
		expect(g.kept).toEqual([]);
	});

	it('MA-185 AC3: a session that ended, a paused member or no answer goes to sign-in with why', async () => {
		for (const why of ['ended', 'paused', 'noanswer'] as const) {
			const g = session({ kind: 'out', why });
			await expect(guard(at('/debts'), g.s)).resolves.toBe(SIGN_IN);
			expect(g.noted).toEqual([why]);
		}
	});

	it('MA-426 AC3: Google’s return opens for anyone, drawn without the shell, and asks the api nothing first', async () => {
		expect(GOOGLE_RETURN).toBe('/auth/google');
		for (const path of ['/auth/google', '/auth/google/']) {
			expect(isDoor(path)).toBe(true);
			for (const answer of [{ kind: 'out', why: 'none' }, { kind: 'in' }] as const) {
				const g = session(answer);
				await expect(guard(at(path), g.s)).resolves.toBeUndefined();
				expect(g.checks()).toBe(0);
				expect(g.kept).toEqual([]);
				expect(g.noted).toEqual([]);
			}
		}
		for (const p of ['/auth', '/auth/google/x', '/auth/googlex']) expect(isDoor(p)).toBe(false);
	});

	it('MA-416 AC1: an invite link and a claim link open for anyone, and ask the api nothing', async () => {
		for (const path of ['/join', '/claim', '/claim/']) {
			const g = session({ kind: 'out', why: 'none' });
			await expect(guard(at(path), g.s)).resolves.toBeUndefined();
			expect(g.checks()).toBe(0);
		}
	});
});
