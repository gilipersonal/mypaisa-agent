import { afterEach, describe, expect, it, vi } from 'vitest';
import { Outbox, type KeyValue } from '#lib/chat/outbox.ts';
import { CorrectionOutbox, type PendingCorrection } from '#lib/wealth/correct-outbox.ts';
import { DEFAULT_MEMBER as HOUSEHOLD_ADMIN } from '#lib/stub/household.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { DEFAULT_MEMBER, StubSession, browserSession, browserStorage, signedInLine } from './session.ts';

/** The household's admin and a member who is not one, from the figure set. */
const ADMIN = adminOf();
const [MEMBER = ADMIN] = nonAdmins();

function memory(): KeyValue & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (k) => data.get(k) ?? null,
		setItem: (k, v) => void data.set(k, v),
		removeItem: (k) => void data.delete(k)
	};
}

const blocked: KeyValue = {
	getItem: () => {
		throw new Error('blocked');
	},
	setItem: () => {
		throw new Error('blocked');
	},
	removeItem: () => {
		throw new Error('blocked');
	}
};

const at = new Date('2026-10-26T09:30:00Z');

describe('the stubbed session', () => {
	it('starts signed out, and signs in with the member, the way and the time', () => {
		const store = memory();
		const s = new StubSession(store);
		expect(s.signedIn).toBe(false);
		expect(s.current()).toBeUndefined();
		s.signIn('apple', ADMIN.id, at);
		expect(s.signedIn).toBe(true);
		expect(s.current()).toEqual({ member: ADMIN.id, way: 'apple', at: at.toISOString() });
		// kept in the browser, so a new page finds it
		expect(new StubSession(store).current()?.member).toBe(ADMIN.id);
	});

	it('MA-380 AC1: signs in as the household’s admin when no member is named', () => {
		const s = new StubSession(memory());
		s.signIn('google');
		expect(s.current()?.member).toBe(ADMIN.id);
		expect(DEFAULT_MEMBER).toBe(ADMIN.id);
		expect(DEFAULT_MEMBER).toBe(HOUSEHOLD_ADMIN);
	});

	it('makes the passkey offer once per browser, after the first Apple or Google sign-in', () => {
		const store = memory();
		const s = new StubSession(store);
		expect(s.signIn('apple', ADMIN.id, at)).toEqual({ offer: true });
		expect(s.offered()).toBe(true);
		s.signOut();
		// a second sign-in skips it, on a new page too
		expect(new StubSession(store).signIn('google', ADMIN.id, at)).toEqual({ offer: false });
	});

	it('never offers a passkey to a passkey sign-in, and does not use the offer up', () => {
		const s = new StubSession(memory());
		expect(s.signIn('passkey', ADMIN.id, at)).toEqual({ offer: false });
		expect(s.offered()).toBe(false);
		expect(s.signIn('apple', ADMIN.id, at)).toEqual({ offer: true });
	});

	it('signs out, and keeps the offer made', () => {
		const store = memory();
		const s = new StubSession(store);
		s.signIn('apple', ADMIN.id, at);
		s.signOut();
		expect(s.signedIn).toBe(false);
		expect(store.data.has('mp.session')).toBe(false);
		expect(s.offered()).toBe(true);
	});

	it('MA-201 S1: signing out discards what the member queued offline and did not send, and only theirs', () => {
		const store = memory();
		const box = new CorrectionOutbox(store);
		const waiting = (id: string, member: string): PendingCorrection => ({
			id,
			member,
			key: `budget:plan:${id}`,
			at: '2026-10-26T10:05:00.000Z',
			words: '£180 → £220 a month',
			what: 'the plan',
			send: { to: 'budget', correction: { target: 'budget', id: `plan:${id}`, value: '220', seen: '180' } }
		});
		box.add(waiting('a', ADMIN.id));
		box.add(waiting('b', 'priya'));
		new Outbox(store).add({ id: 'm1', text: 'Paid the plumber £120', at: '2026-10-26T10:06:00.000Z' });
		const s = new StubSession(store);
		s.signIn('apple', ADMIN.id, at);
		s.signOut();
		expect(box.list().map((p) => p.member)).toEqual(['priya']);
		expect(store.data.has('mp.chat.outbox')).toBe(false);
		// signed out already, or let in on a dev switch: no member's corrections go
		s.signOut();
		expect(box.list().map((p) => p.member)).toEqual(['priya']);
	});

	it('lets a page in on a dev switch without storing a session, until sign-out', () => {
		const store = memory();
		const s = new StubSession(store);
		s.passForPage();
		expect(s.signedIn).toBe(true);
		expect(s.current()).toBeUndefined();
		expect(store.data.size).toBe(0);
		expect(new StubSession(store).signedIn).toBe(false);
		s.signOut();
		expect(s.signedIn).toBe(false);
	});

	it('still works when storage is blocked, for the life of the page', () => {
		const s = new StubSession(blocked);
		expect(s.signedIn).toBe(false);
		expect(s.signIn('apple', ADMIN.id, at)).toEqual({ offer: true });
		expect(s.current()?.way).toBe('apple');
		expect(s.signIn('apple', ADMIN.id, at)).toEqual({ offer: false });
		s.signOut();
		expect(s.current()).toBeUndefined();
	});

	it('works with no storage at all', () => {
		const s = new StubSession();
		s.signIn('google', MEMBER.id, at);
		expect(s.current()?.member).toBe(MEMBER.id);
	});

	it.each([
		['not JSON', '{'],
		['not an object', JSON.stringify(ADMIN.id)],
		['null', 'null'],
		['no member', JSON.stringify({ member: '', way: 'apple', at: 'x' })],
		['an unknown way', JSON.stringify({ member: ADMIN.id, way: 'password', at: 'x' })],
		['no time', JSON.stringify({ member: ADMIN.id, way: 'apple' })]
	])('reads a stored session that is %s as signed out', (_name, raw) => {
		const store = memory();
		store.setItem('mp.session', raw);
		expect(new StubSession(store).current()).toBeUndefined();
		expect(new StubSession(store).signedIn).toBe(false);
	});
});

describe("the browser's session", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('uses the window’s storage', () => {
		const store = memory();
		vi.stubGlobal('window', { localStorage: store });
		expect(browserStorage()).toBe(store);
	});

	it('has no storage when reading it throws', () => {
		vi.stubGlobal('window', {
			get localStorage(): Storage {
				throw new Error('blocked');
			}
		});
		expect(browserStorage()).toBeUndefined();
	});

	it('is one session for the page', () => {
		vi.stubGlobal('window', { localStorage: memory() });
		expect(browserSession()).toBe(browserSession());
	});
});

describe("the sidebar's signed-in line", () => {
	it('names the member and their role, capitalised', () => {
		expect(signedInLine({ name: ADMIN.name, role: 'owner' })).toEqual({ name: ADMIN.name, role: 'Owner' });
		expect(signedInLine({ name: MEMBER.name, role: 'member' })).toEqual({ name: MEMBER.name, role: 'Member' });
	});

	it('says only that someone is signed in when the member is unknown, and leaves a blank role out', () => {
		expect(signedInLine(undefined)).toEqual({ name: 'Signed in', role: '' });
		expect(signedInLine({ name: 'Ravi', role: ' ' })).toEqual({ name: 'Ravi', role: '' });
	});
});
