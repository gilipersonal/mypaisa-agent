import { describe, expect, it } from 'vitest';
import { INVITE_WORDS, SWITCHED, WAY_NAMES, momentOf, navyOf, takesFocus, waysLive, type Moment } from './door.ts';

describe('the review switches', () => {
	it.each(SWITCHED)('?state=%s shows that moment', (m) => {
		expect(momentOf(`?state=${m}`)).toBe(m);
	});

	it('anything else is the sign-in page itself', () => {
		expect(momentOf('')).toBe('ready');
		expect(momentOf('?state=ready')).toBe('ready');
		expect(momentOf('?state=nonsense')).toBe('ready');
	});

	it('names the six moments the board draws beside signing in', () => {
		expect([...SWITCHED].sort()).toEqual(['noanswer', 'offline', 'passkey', 'paused', 'unlinked', 'waiting']);
	});
});

describe('the navy half', () => {
	it.each<Moment>(['ready', 'waiting', 'offline', 'noanswer'])('%s keeps the welcome at every width', (m) => {
		expect(navyOf(m)).toEqual({ kind: 'welcome', slim: false });
	});

	it.each(['unlinked', 'passkey', 'used', 'expired', 'cancelled'] as const)('%s drops the welcome on a phone', (m) => {
		expect(navyOf(m)).toEqual({ kind: 'welcome', slim: true });
	});

	it('a paused member gets the mark alone; an invite, the invitation', () => {
		expect(navyOf('paused')).toEqual({ kind: 'quiet', slim: false });
		expect(navyOf('invite')).toEqual({ kind: 'invite', slim: false });
	});
});

describe('focus and the ways in', () => {
	it('a refusal, a pause and the offer take the focus to their message', () => {
		expect(SWITCHED.filter(takesFocus).sort()).toEqual(['passkey', 'paused', 'unlinked']);
		expect(takesFocus('ready')).toBe(false);
	});

	it('the ways do nothing while signing in or offline', () => {
		expect(waysLive('waiting')).toBe(false);
		expect(waysLive('offline')).toBe(false);
		expect(waysLive('ready')).toBe(true);
		expect(waysLive('noanswer')).toBe(true);
		expect(waysLive('unlinked')).toBe(true);
	});

	it('names each way as the page says it', () => {
		expect(WAY_NAMES).toEqual({ apple: 'Apple', google: 'Google', passkey: 'a passkey' });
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
