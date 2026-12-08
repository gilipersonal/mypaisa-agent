import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminRefused, CheckStopped } from '#lib/api/admin.ts';
import { StubAdminSource } from '#lib/stub/admin.ts';
import { doorLabel, leadOf, noticeOf, waitingLead, waysNote } from './check.ts';
import { AdminNotice, TOAST_MS } from './notice.svelte.ts';
import { actWords, lastWayIn } from './people.ts';
import { gbp, money, plain, usd } from './rich.ts';
import { cellWord, nextReach, routingPreview } from './routing.ts';
import { StubSignIn } from '#lib/stub/admin-check.ts';
import { provideAdmin, useAdmin } from './context.ts';
import { provideNotice, useNotice } from './notice.svelte.ts';
import { nonAdmins } from '#lib/stub/oracle.ts';

/** The household's first member who is not the admin (the member the boards draw), and the third. */
const [MEMBER, THIRD] = nonAdmins();
if (!MEMBER || !THIRD) throw new Error('household-v5 has two members who are not the admin');

describe('MA-76 AC4: the check says what happened, and that nothing changed', () => {
	it('leads with the change, and waits for the window it opened', () => {
		expect(leadOf('replay this job')).toBe(
			'Sign in again to replay this job. The sign-in is made for this one change.'
		);
		expect(waitingLead('apple')).toBe('Apple’s window is open. Finish there; this waits for it.');
		expect(waitingLead('passkey')).toMatch(/passkey sheet/);
		expect([
			doorLabel('apple', true),
			doorLabel('google', false),
			doorLabel('passkey', false),
			doorLabel('passkey', true)
		]).toEqual(['Waiting for Apple…', 'Continue with Google', 'Use a passkey', 'Waiting for the passkey…']);
	});

	it('says where another way in can be added', () => {
		expect(waysNote(['apple', 'google'])).toMatch(/No passkey on your account yet/);
		expect(waysNote(['passkey', 'apple', 'google'])).toMatch(/Your passkey is first/);
		expect(waysNote(['google'])).toMatch(/You sign in only with Google/);
	});

	it('words each refusal as the boards do', () => {
		const acct = 'ar•••@icloud.com';
		expect(noticeOf(new CheckStopped('closed', 'apple'), 'apple', acct)).toEqual({
			tone: 'info',
			icon: 'info',
			text: 'Apple’s window closed before you signed in. Nothing has changed; try again when you’re ready.'
		});
		expect(noticeOf(new CheckStopped('closed', 'passkey'), 'passkey', acct).text).toMatch(/^The passkey sheet closed/);
		expect(noticeOf(new CheckStopped('no-passkey', 'passkey'), 'passkey', acct).text).toMatch(/holds no passkey/);
		expect(noticeOf(new CheckStopped('signed-out', 'apple'), 'apple', acct).signedOut).toBe(true);
		expect(noticeOf(new AdminRefused('another-account', 'x'), 'apple', acct).text).toBe(
			'That sign-in was another Apple account, not ar•••@icloud.com. Nothing has changed. Sign in with the account you use for MyPaisa.'
		);
		expect(noticeOf(new AdminRefused('another-account', 'x'), 'passkey', acct).text).toMatch(
			/another account’s passkey/
		);
		expect(noticeOf(new AdminRefused('stale', 'x', '10:12'), 'apple', acct)).toMatchObject({
			icon: 'clock',
			text: 'The server refused it: that sign-in, made at 10:12, was over 5 minutes old when it arrived. Nothing has changed. Sign in again.'
		});
		expect(noticeOf(new AdminRefused('stale', 'x'), 'apple', acct).text).toMatch(/made at then/);
		expect(noticeOf(new AdminRefused('invalid', 'Out of range.'), 'apple', acct).text).toBe('Out of range.');
		expect(noticeOf(new Error('boom'), 'google', acct).text).toMatch(/couldn’t be reached/);
	});
});

describe('MA-102 AC2: each member action says what it does first', () => {
	it('pause, restore, remove and sign out everywhere, for a member', async () => {
		const d = await new StubAdminSource().devices(MEMBER.id);
		const pause = actWords('pause', d, 'member');
		expect(pause.title).toBe(`Pause ${MEMBER.name}?`);
		expect(plain(pause.cons[1]?.words ?? [], false)).toBe(
			`${MEMBER.name}’s iPhone and ${MEMBER.name}’s iPad sign out at once.`
		);
		expect(pause.what).toBe(`pause ${MEMBER.name}`);
		expect(plain(actWords('restore', d, 'member').cons[0]?.words ?? [], false)).toBe(
			`${MEMBER.name} signs in as before, with Apple or Google.`
		);
		const remove = actWords('remove', d, 'member');
		expect(plain(remove.cons[0]?.words ?? [], false)).toBe(
			'Their sign-ins with Apple and Google end at once, on their iPhone and iPad. They can’t sign in again unless you invite them again.'
		);
		expect(plain(remove.cons[1]?.words ?? [], false)).toMatch(/still marked as theirs/);
		expect(actWords('sign-out-everywhere', d, 'member').title).toBe(`Sign ${MEMBER.name} out everywhere?`);
	});

	it('signs out a member’s iPad: their iPhone stays signed in', async () => {
		const d = await new StubAdminSource().devices(MEMBER.id);
		const tablet = d.devices.find((x) => x.kind === 'tablet')?.id;
		const w = actWords('sign-out-device', d, 'member', { device: tablet });
		expect(w.title).toBe(`Sign out ${MEMBER.name}’s iPad?`);
		expect(w.cons.map((c) => plain(c.words, false))).toEqual([
			`${MEMBER.name}’s iPad signs out at once. It was last seen Thu 26 Nov.`,
			'Their iPhone stays signed in.',
			'They can sign in on it again as before: this takes access away, nothing else.'
		]);
		expect(actWords('sign-out-device', d, 'member', { device: 'gone' }).title).toBe('Sign out This device?');
	});

	it('removes Meera, a viewer who signs in with Google only', async () => {
		const d = await new StubAdminSource().devices('meera');
		const w = actWords('remove', d, 'viewer');
		expect(w.cons.map((c) => plain(c.words, false))).toEqual([
			'Their sign-in with Google ends at once, in every browser they use. They can’t sign in again unless you invite them again.',
			'Nothing in the household changes: a viewer adds no records.',
			'If they sign in, they are told their Google account isn’t linked to MyPaisa.',
			'An audit row, and a line in your chat.'
		]);
	});

	it('refuses to unlink a last way in, before any check', async () => {
		const s = new StubAdminSource();
		const meera = await s.devices('meera');
		expect(lastWayIn(meera, 'google')).toBe(
			'Google is Meera’s only way in, so it can’t be unlinked: they would be locked out. To end their access, pause or remove them from the members list.'
		);
		expect(lastWayIn(await s.devices(THIRD.id), 'google')).toMatch(
			new RegExp(`^Google is ${THIRD.name}’s only way in`)
		);
		const member = await s.devices(MEMBER.id);
		expect(lastWayIn(member, 'apple')).toBeUndefined();
		expect(actWords('unlink', member, 'member', { way: 'apple' }).cons.map((c) => plain(c.words, false))[0]).toBe(
			`Apple no longer signs ${MEMBER.name} in; they sign in with Google.`
		);
	});

	it('says plainly when nothing is signed in', async () => {
		const s = new StubAdminSource({ scenarios: ['early'] });
		const c = await s.challenge({ kind: 'sign-out-everywhere', member: MEMBER.id });
		await s.confirm(
			{ kind: 'sign-out-everywhere', member: MEMBER.id },
			{ way: 'apple', account: s.accounts().apple ?? '', nonce: c.nonce, at: s.now() }
		);
		const d = await s.devices(MEMBER.id);
		expect(plain(actWords('pause', d, 'member').cons[1]?.words ?? [], false)).toBe('Nothing is signed in to sign out.');
		expect(plain(actWords('sign-out-everywhere', d, 'member').cons[0]?.words ?? [], false)).toBe(
			'Nothing is signed in now.'
		);
		expect(plain(actWords('remove', d, 'member').cons[0]?.words ?? [], false)).toMatch(/at once, everywhere\./);
	});
});

describe('MA-137 AC2: where alerts go, being changed', () => {
	it('steps a cell through what its channel can take', async () => {
		const routes = (await new StubAdminSource().alerts()).routes;
		const holding = routes.find((r) => r.id === 'holding');
		const claude = routes.find((r) => r.id === 'claude');
		if (!holding || !claude) throw new Error('routes');
		expect(nextReach(holding, 'email')).toBe('Own');
		expect(nextReach({ ...holding, email: 'Own' }, 'email')).toBe('Off');
		expect(nextReach(claude, 'push')).toBe('Off');
		expect(cellWord('Own')).toBe('Their own');
	});

	it('names the changed cell, with values when the switch is on', async () => {
		const was = (await new StubAdminSource().alerts()).routes;
		const next = was.map((r) => (r.id === 'holding' ? { ...r, email: 'Own' as const } : r));
		const p = routingPreview(next, was, true, false);
		expect([...p.changed]).toEqual(['holding:email']);
		expect(p.ba).toEqual([{ was: 'Email for holding alerts: off', now: 'their own, with values' }]);
		expect(p.off).toBeUndefined();
		expect(routingPreview(was, was, true, false).ba).toEqual([{ was: 'Holding values in email: off', now: 'on' }]);
		expect(routingPreview(was, was, false, true).ba).toEqual([{ was: 'Holding values in email: on', now: 'off' }]);
		expect(routingPreview(was, was, false, false).off).toMatch(/until a channel changes/);
		const push = was.map((r) => (r.id === 'claude' ? { ...r, push: 'Off' as const } : r));
		expect(routingPreview(push, was, false, false).ba[0]).toEqual({ was: 'Push for claude spend: all', now: 'off' });
		expect(routingPreview([{ ...was[0], id: 'other' } as (typeof was)[number]], was, false, false).changed.size).toBe(
			0
		);
	});
});

describe('the words and the notice', () => {
	it('writes dollars and pounds, masked when hidden', () => {
		expect(money(usd(18.02, true))).toBe('$18.02');
		expect(money(usd(160))).toBe('$160');
		expect(money(gbp(3))).toBe('£3');
		expect(money(gbp(3.2))).toBe('£3.20');
		expect(plain(['a ', usd(1), { b: 'b' }, { mono: 'q' }], true)).toBe('a hiddenbq');
	});

	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('shows a toast for four seconds, and always says the change', () => {
		const n = new AdminNotice();
		n.tell({ toast: 'Invite cancelled.', said: 'Invite cancelled.' });
		expect([n.toast, n.said]).toEqual(['Invite cancelled.', 'Invite cancelled.']);
		n.tell({ toast: 'Again.', said: 'Again.' });
		vi.advanceTimersByTime(TOAST_MS);
		expect(n.toast).toBe('');
		n.tell({ said: 'Meera paused.' });
		expect([n.toast, n.said]).toEqual(['', 'Meera paused.']);
	});

	it('is provided only inside the Admin center', () => {
		expect(() => useAdmin()).toThrow();
		expect(() => useNotice()).toThrow();
		const source = new StubAdminSource();
		expect(() => {
			provideAdmin({
				source,
				signIn: new StubSignIn(
					() => source.accounts(),
					() => source.now()
				)
			});
		}).toThrow();
		expect(() => provideNotice(new AdminNotice())).toThrow();
	});
});
