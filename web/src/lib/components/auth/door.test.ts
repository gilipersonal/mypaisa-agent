import { describe, expect, it } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import {
	INVITE_WORDS,
	OWNER,
	SIGN_IN_NAMES,
	WAY_NAMES,
	atLabel,
	backLabel,
	claimOutcome,
	claimWords,
	doorWords,
	maskEmail,
	momentOfOut,
	momentOfRefusal,
	momentOfReturn,
	navyOf,
	takesFocus,
	untilLabel,
	waysLive,
	type ClaimLink,
	type ClaimMoment,
	type Moment
} from './door.ts';

const refused = (status: number, code: string, extra: Record<string, unknown> = {}) =>
	new ApiError(status, code, code, extra);
const cancel = (name: string) => Object.assign(new Error('closed'), { name });

/** Mon 14 Dec 2026, 09:12 in London (UTC in winter). */
const NOW = new Date(Date.UTC(2026, 11, 14, 9, 12));
const LINK: ClaimLink = { name: 'Mashu Dutta', hint: 'mashu.dutta@example.com', expiresAt: '2026-12-14T09:42:00Z' };

describe('MA-185 AC3: each door state comes from the api’s code (auth-design §3.8, §8.3)', () => {
	it.each([
		['google', refused(401, 'not_linked'), 'unlinked'],
		['passkey', refused(401, 'not_linked'), 'unheld'],
		['google', refused(403, 'paused'), 'paused'],
		['passkey', refused(403, 'paused'), 'paused'],
		['google', refused(401, 'session_ended'), 'ended'],
		['google', refused(503, 'sign_in_unavailable'), 'noanswer'],
		['passkey', refused(502, 'http_502'), 'noanswer'],
		['google', refused(408, 'http_408'), 'noanswer'],
		['google', refused(429, 'http_429'), 'noanswer'],
		['google', refused(401, 'proof_refused'), 'refused'],
		['passkey', refused(400, 'proof_refused'), 'refused'],
		['google', new TypeError('Failed to fetch'), 'offline'],
		['passkey', cancel('NotAllowedError'), 'ready'],
		['passkey', cancel('AbortError'), 'ready'],
		['passkey', cancel('SecurityError'), 'refused']
	] as const)('MA-185 AC3: %s, %s, is %s', (way, error, moment) => {
		expect(momentOfRefusal(error, way)).toBe(moment);
	});

	it('MA-185 AC3: the page opens on why the app sent it there', () => {
		expect(momentOfOut(undefined)).toBe('ready');
		expect(momentOfOut('none')).toBe('ready');
		expect(momentOfOut('ended')).toBe('ended');
		expect(momentOfOut('paused')).toBe('paused');
		expect(momentOfOut('noanswer')).toBe('noanswer');
		expect(momentOfOut('unreached')).toBe('noanswer'); // MA-432 a2: a sign-out the api never heard
	});
});

describe('MA-426 AC3: the sign-in page, back from Google’s sign-in page', () => {
	it('MA-426 AC3: Google’s token opens it signing in; a return that did not hold, on the proof refused', () => {
		const token = { kind: 'token', purpose: 'google_sign_in', idToken: 'eyJ.x' } as const;
		expect(momentOfReturn('ready', token)).toBe('waiting');
		expect(momentOfReturn('noanswer', token)).toBe('waiting');
		expect(momentOfReturn('ended', token)).toBe('waiting');
		expect(momentOfReturn('ready', { kind: 'refused' })).toBe('refused');
		expect(momentOfReturn('noanswer', { kind: 'refused' })).toBe('refused');
	});

	it('MA-426 AC3: nothing back, a claim’s return, or a paused member: as it would have opened', () => {
		expect(momentOfReturn('ready', undefined)).toBe('ready');
		expect(momentOfReturn('ended', undefined)).toBe('ended');
		expect(momentOfReturn('ready', { kind: 'token', purpose: 'claim', idToken: 'eyJ.x', claim: 'c' })).toBe('ready');
		expect(momentOfReturn('ready', { kind: 'cancel', purpose: 'claim', claim: 'c' })).toBe('ready');
		expect(momentOfReturn('paused', { kind: 'refused' })).toBe('paused');
		expect(momentOfReturn('paused', { kind: 'token', purpose: 'google_sign_in', idToken: 'eyJ.x' })).toBe('paused');
	});
});

describe('MA-185 AC3: the sign-in page’s words, Google and a passkey only (Real sign-in states f, a1, b1)', () => {
	it('MA-185 AC3: signing in names Google alone while Apple is hidden (OQ-4)', () => {
		for (const m of ['ready', 'waiting', 'offline', 'noanswer', 'refused'] as const) {
			expect(doorWords(m)).toEqual({
				heading: 'Sign in',
				small: false,
				alert: false,
				body: 'With the Google account you joined with.',
				foot: 'No password. A passkey works after your first sign-in with Google.',
				hair: 'New here? MyPaisa is by invite. Ask your household’s owner for a link.'
			});
		}
	});

	it('MA-185 AC3: a Google account linked to nobody is said in the heading, read first', () => {
		expect(doorWords('unlinked')).toEqual({
			heading: 'That Google account isn’t linked to MyPaisa',
			small: true,
			alert: true,
			body: 'Sign in with the Google account you joined with, or with your passkey.',
			hair: 'Not a member yet? MyPaisa is by invite. Ask your household’s owner for a link.'
		});
	});

	it('MA-185 AC3: a1, a passkey this device does not hold is said in the heading too', () => {
		expect(doorWords('unheld')).toEqual({
			heading: 'That passkey isn’t linked to MyPaisa',
			small: true,
			alert: true,
			body: 'MyPaisa doesn’t know the passkey this browser offered. Sign in with Google; then you can add a passkey for this browser.',
			hair: 'Not a member yet? MyPaisa is by invite. Ask your household’s owner for a link.'
		});
	});

	it('MA-185 AC3: b1, signed out while the app was open: what happened, and the page a sign-in goes back to', () => {
		const ended = doorWords('ended', 'Assets');
		expect(ended.heading).toBe('You’ve been signed out');
		expect(ended.alert).toBe(true);
		expect(ended.small).toBe(false);
		expect(ended.body).toBe(
			'Your sign-in on this browser has ended. That happens after a week without using MyPaisa here, after 30 days, or when you sign out everywhere from another device.'
		);
		expect(ended.foot).toBe(
			'Sign in again and you’re back on Assets. This browser has cleared what it kept: the figures, and anything typed in the chat and not sent.'
		);
		expect(ended.hair).toBeUndefined();
		expect(doorWords('ended').foot).toBe(
			'This browser has cleared what it kept: the figures, and anything typed in the chat and not sent.'
		);
	});

	it('MA-185 AC3: names the page to go back to by its place in the app', () => {
		expect(backLabel('/assets?view=household')).toBe('Assets');
		expect(backLabel('/assets/ppfas')).toBe('Assets');
		expect(backLabel('/')).toBe('Home');
		expect(backLabel('/admin/people')).toBe('Admin center');
		expect(backLabel('/nowhere')).toBeUndefined();
		expect(backLabel(undefined)).toBeUndefined();
	});

	it('MA-185 AC3: names each way as the page says it', () => {
		expect(WAY_NAMES).toEqual({ apple: 'Apple', google: 'Google', passkey: 'a passkey' });
		expect(SIGN_IN_NAMES).toEqual({ apple: 'Apple', google: 'Google', passkey: 'passkey' });
	});
});

describe('the navy half', () => {
	it.each<Moment>(['ready', 'waiting', 'offline', 'noanswer', 'refused'])(
		'%s keeps the welcome at every width',
		(m) => {
			expect(navyOf(m)).toEqual({ kind: 'welcome', slim: false });
		}
	);

	it.each(['unlinked', 'unheld', 'passkey', 'ended', 'used', 'expired', 'cancelled', 'unknown', 'offer'] as const)(
		'%s drops the welcome on a phone',
		(m) => {
			expect(navyOf(m)).toEqual({ kind: 'welcome', slim: true });
		}
	);

	it('a paused member, a claim’s refusal and a link being checked get the mark alone; a link, its own words', () => {
		for (const m of ['paused', 'checking', 'wrong', 'taken'] as const)
			expect(navyOf(m)).toEqual({ kind: 'quiet', slim: false });
		expect(navyOf('invite')).toEqual({ kind: 'invite', slim: false });
		expect(navyOf('claim')).toEqual({ kind: 'claim', slim: false });
	});
});

describe('focus and the ways in', () => {
	it('a refusal, a pause, an ended session and the offer take the focus to their message', () => {
		const all: (Moment | ClaimMoment)[] = [
			'ready',
			'waiting',
			'offline',
			'noanswer',
			'refused',
			'unlinked',
			'unheld',
			'paused',
			'ended',
			'passkey',
			'checking',
			'open',
			'wrong',
			'taken',
			'used',
			'expired',
			'unknown',
			'offer'
		];
		expect(all.filter(takesFocus).sort()).toEqual([
			'ended',
			'offer',
			'passkey',
			'paused',
			'taken',
			'unheld',
			'unlinked',
			'wrong'
		]);
	});

	it('the ways do nothing while signing in or offline', () => {
		expect(waysLive('waiting')).toBe(false);
		expect(waysLive('offline')).toBe(false);
		for (const m of ['ready', 'noanswer', 'refused', 'unlinked', 'unheld', 'ended'] as const)
			expect(waysLive(m)).toBe(true);
	});
});

describe('MA-416 AC1: the claim page (c1, d and e, picked 14 Dec 2026)', () => {
	it.each([
		[refused(410, 'claim_used'), 'used'],
		[refused(410, 'claim_expired'), 'expired'],
		[refused(404, 'claim_unknown'), 'unknown'],
		[refused(409, 'already_linked'), 'taken'],
		[refused(409, 'member_already_linked'), 'used'],
		[refused(403, 'claim_wrong_account'), 'wrong'],
		[refused(403, 'paused'), 'paused'],
		[refused(403, 'origin_refused'), 'refused'],
		[refused(401, 'proof_refused'), 'refused'],
		[refused(503, 'sign_in_unavailable'), 'noanswer'],
		[new TypeError('Failed to fetch'), 'offline'],
		[cancel('NotAllowedError'), 'open'],
		[new Error('script'), 'refused']
	] as const)('MA-416 AC1: %s is %s', (error, outcome) => {
		expect(claimOutcome(error)).toBe(outcome);
	});

	it('MA-416 AC1: c1 names the owner who made the link, when the api says who (MA-185 round 2)', () => {
		const owned = { ...LINK, owner: 'Akash Dutta' };
		expect(claimWords('open', owned, NOW)).toMatchObject({
			foot: 'Use the Google account Akash named for you. This link works once, until 09:42 today.',
			hair: 'Not Mashu? Close this page and tell Akash.'
		});
		expect(claimWords('wrong', owned, NOW).body).toBe(
			'Akash made this link for ma•••@example.com. Continue with that account; if it isn’t yours, ask Akash for a new link.'
		);
	});

	it('MA-416 AC1: c1, the invite’s twin: who the link is for, Continue with Google, and when it ends', () => {
		const w = claimWords('open', LINK, NOW);
		expect(w).toEqual({
			say: 'You’ve been added to your household in MyPaisa',
			sub: 'You are Mashu in MyPaisa. Link your Google account once, and it signs you in from then on.',
			heading: 'Sign in as Mashu',
			foot: 'Use the Google account your household’s owner named for you. This link works once, until 09:42 today.',
			hair: 'Not Mashu? Close this page and tell your household’s owner.',
			way: 'google',
			alert: false,
			small: false
		});
		expect(claimWords('waiting', LINK, NOW).way).toBe('google');
	});

	it('MA-416 AC1: while the link is checked the slot is still, and nothing is saved', () => {
		expect(claimWords('checking', undefined, NOW)).toMatchObject({
			heading: 'Checking your link…',
			foot: 'This takes a moment. Nothing is saved until you continue with Google.',
			way: 'none',
			sub: 'Link your Google account once, and it signs you in from then on.'
		});
		expect(claimWords('open', undefined, NOW)).toMatchObject({ heading: 'Sign in', way: 'google' });
		expect(claimWords('open', undefined, NOW).foot).toBeUndefined();
	});

	it('MA-416 AC1: d, the wrong Google account names the address the link is for, masked, and keeps Google’s button', () => {
		const w = claimWords('wrong', LINK, NOW);
		expect(w.heading).toBe('That isn’t the Google account this link is for');
		expect(w.body).toBe(
			'Your household’s owner made this link for ma•••@example.com. Continue with that account; if it isn’t yours, ask your household’s owner for a new link.'
		);
		expect(w).toMatchObject({ way: 'google', alert: true, small: true });
		expect(claimWords('wrong', undefined, NOW).body).toContain('Continue with the account this link was made for');
	});

	it('MA-416 AC1: d, an account that already signs in someone here offers Sign in, never Google', () => {
		expect(claimWords('taken', LINK, NOW)).toMatchObject({
			heading: 'That Google account already signs in someone in the household',
			body: `One Google account signs in one member, so this link can’t finish with it. Ask ${OWNER} for a new link with your own Google address.`,
			foot: 'If you’re already in the household with this account, sign in instead.',
			way: 'signin',
			alert: true
		});
	});

	it('MA-416 AC1: e, a link expired, used or unknown reads as the used page, with its time when the api gives one', () => {
		expect(claimWords('expired', LINK, NOW)).toMatchObject({
			heading: 'This link has expired',
			body: 'Each sign-in link lasts 30 minutes. This one ended today at 09:42.',
			sub2: 'Ask your household’s owner for a new one. They make it on their laptop, and it lasts 30 minutes.',
			hair: 'Already signed in to MyPaisa before?',
			way: 'signin-link'
		});
		const expiredAt = refused(410, 'claim_expired', { expires_at: '2026-12-13T21:30:00Z' });
		expect(claimWords('expired', undefined, NOW, expiredAt).body).toBe(
			'Each sign-in link lasts 30 minutes. This one ended on Sun 13 Dec at 21:30.'
		);
		expect(claimWords('expired', undefined, NOW).body).toBe('Each sign-in link lasts 30 minutes.');
		const usedAt = refused(410, 'claim_used', { used_at: '2026-12-14T09:20:00Z' });
		expect(claimWords('used', undefined, NOW, usedAt)).toMatchObject({
			heading: 'This link has been used',
			body: 'Each sign-in link works once. This one was used today at 09:20.',
			sub2: 'If that was you, sign in with the same Google account. If it wasn’t, tell your household’s owner.',
			way: 'signin'
		});
		expect(claimWords('used', undefined, NOW, refused(410, 'claim_used', { used_at: 'not a time' })).body).toBe(
			'Each sign-in link works once.'
		);
		expect(claimWords('unknown', undefined, NOW)).toMatchObject({
			heading: 'This link doesn’t work',
			body: 'MyPaisa doesn’t know it. It may have been copied with a part missing.',
			sub2: 'Open it again from the message it came in, or ask your household’s owner for a new one.',
			way: 'signin-link'
		});
	});

	it('MA-416 AC1: a paused member gets the one line, and nothing to press', () => {
		expect(claimWords('paused', LINK, NOW)).toMatchObject({
			heading: 'The household’s owner has paused your access to MyPaisa.',
			way: 'none',
			alert: true
		});
	});

	it('MA-416 AC1: masks every address but its first two letters', () => {
		expect(maskEmail('asha@gmail.com')).toBe('as•••@gmail.com');
		expect(maskEmail('ab@x.com')).toBe('a•••@x.com');
		expect(maskEmail('a@x.com')).toBe('a•••@x.com');
		expect(maskEmail('no-at-sign')).toBe('•••');
		expect(maskEmail('@x.com')).toBe('•••');
	});

	it('MA-416 AC1: times are the household’s, on London’s clock, whatever the viewer’s', () => {
		expect(untilLabel('2026-12-14T09:42:00Z', NOW)).toBe('09:42 today');
		expect(untilLabel('2026-12-15T00:10:00Z', NOW)).toBe('Tue 15 Dec 00:10');
		expect(atLabel('2026-12-14T09:20:00Z', NOW)).toBe('today at 09:20');
		// summer: London is an hour ahead of UTC
		const july = new Date(Date.UTC(2026, 6, 1, 8, 0));
		expect(untilLabel('2026-07-01T08:30:00Z', july)).toBe('09:30 today');
		expect(atLabel('2026-06-30T22:30:00Z', july)).toBe('on Tue 30 Jun at 23:30');
	});
});

describe('MA-32 AC3: the invitation by its role', () => {
	it('MA-32 AC3: a member’s invite keeps MA-185’s words', () => {
		expect(INVITE_WORDS.member.sub).toBe(
			'As a member you see the household’s whole wealth and can ask the chat anything about it; the admins add and correct the records.'
		);
		expect(INVITE_WORDS.member.money).toBe(
			'Everything the household owns and owes, in pounds and rupees, in one place.'
		);
		expect(INVITE_WORDS.member.chat).toBe('A chat that answers your questions about it, in plain words.');
	});

	it('MA-32 AC3: a viewer’s invite speaks of the overview and what members share', () => {
		expect(INVITE_WORDS.viewer).toEqual({
			sub: 'As a viewer you see the household’s overview and what its members share with you; the admins add and correct the records.',
			money: 'The household’s overview, in pounds and rupees, in one place.',
			chat: 'A chat that answers your questions about what you can see, in plain words.',
			privacy: 'Privacy mode, to hide every amount when someone is looking.'
		});
		expect(INVITE_WORDS.viewer.sub).not.toContain('whole wealth');
	});

	it('MA-32 AC3: a cancelled link reads as a used one, with the welcome slim on a phone', () => {
		expect(navyOf('cancelled')).toEqual(navyOf('used'));
	});
});
