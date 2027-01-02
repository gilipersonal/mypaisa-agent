import { QueryClient } from '@tanstack/query-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import { memberKeys } from '#lib/api/queries.ts';
import { Outbox, type KeyValue } from '#lib/chat/outbox.ts';
import { keepLate, lateOf } from '#lib/components/search/late.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { CorrectionOutbox, type PendingCorrection } from '#lib/wealth/correct-outbox.ts';
import {
	AppSession,
	OFFERED,
	RETURN,
	appPath,
	appSession,
	browserStorage,
	outOf,
	signedInLine,
	tabStorage,
	type SessionParts
} from './session.ts';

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

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/problem+json' } });
const problem = (status: number, code: string) => json(status, { type: `about:blank#${code}`, status, detail: code });

const MEMBERS = {
	me: ADMIN.id,
	members: [
		{ id: ADMIN.id, name: ADMIN.name, role: 'owner' as const },
		{ id: MEMBER.id, name: MEMBER.name, role: 'member' as const }
	]
};

/** A session over a fake api: each call gets the next answer (or what `answer` makes), with no retries, at `here`. */
function session(answers: (Response | Error)[], parts: SessionParts & { at?: string } = {}) {
	const paths: string[] = [];
	const went: string[] = [];
	const s = new AppSession({
		queries: new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } }),
		baseUrl: 'http://api.test',
		fetch: ((request: Request) => {
			paths.push(new URL(request.url).pathname);
			const next = answers.shift() ?? json(500, {});
			return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
		}) as unknown as typeof fetch,
		store: memory(),
		tab: memory(),
		here: () => parts.at ?? '/assets?view=household',
		go: (path) => {
			went.push(path);
			return Promise.resolve();
		},
		...parts
	});
	return { s, paths, went };
}

const waiting = (id: string, member: string): PendingCorrection => ({
	id,
	member,
	key: `budget:plan:${id}`,
	at: '2026-10-26T10:05:00.000Z',
	words: '£180 → £220 a month',
	what: 'the plan',
	send: { to: 'budget', correction: { target: 'budget', id: `plan:${id}`, value: '220', seen: '180' } }
});

describe('MA-185 AC1: the session is the api’s members query (auth-design §8.2)', () => {
	it('MA-185 AC1: an answer means signed in, and it is the members query’s own entry', async () => {
		const { s, paths } = session([json(200, MEMBERS)]);
		await expect(s.check()).resolves.toEqual({ kind: 'in', members: MEMBERS });
		expect(s.me()).toEqual(MEMBERS);
		expect(s.queries.getQueryData(memberKeys.all)).toEqual(MEMBERS);
		// a second check reads the cache, not the api
		await expect(s.check()).resolves.toMatchObject({ kind: 'in' });
		expect(paths).toEqual(['/v1/members']);
	});

	it.each([
		[problem(401, 'unauthenticated'), 'none'],
		[problem(401, 'session_ended'), 'ended'],
		[problem(403, 'paused'), 'paused'],
		[problem(403, 'not_a_member'), 'noanswer'],
		[problem(503, 'unavailable'), 'noanswer'],
		[new TypeError('Failed to fetch'), 'noanswer']
	] as const)('MA-185 AC3: anything but an answer is the door, with why (%#: %s)', async (answer, why) => {
		const { s } = session([answer]);
		await expect(s.check()).resolves.toEqual({ kind: 'out', why });
	});

	it('MA-185 AC3: reads a refusal’s why from its status and code', () => {
		expect(outOf(new ApiError(401, 'unauthenticated', ''))).toBe('none');
		expect(outOf(new ApiError(401, 'session_ended', ''))).toBe('ended');
		expect(outOf(new ApiError(403, 'paused', ''))).toBe('paused');
		expect(outOf(new ApiError(403, 'origin_refused', ''))).toBe('noanswer');
		expect(outOf(new Error('x'))).toBe('noanswer');
	});

	it('MA-185 AC1: a sign-in clears whatever the cache held, so the next check asks the api', async () => {
		const { s, paths } = session([json(200, MEMBERS), json(200, { ...MEMBERS, me: MEMBER.id })]);
		await s.check();
		s.signedIn();
		expect(s.me()).toBeUndefined();
		await expect(s.check()).resolves.toMatchObject({ kind: 'in', members: { me: MEMBER.id } });
		expect(paths).toEqual(['/v1/members', '/v1/members']);
	});
});

describe('MA-185 AC3: a session that ends while the app is open (b1, picked 14 Dec 2026)', () => {
	it('MA-185 AC3: any call’s 401 session_ended forgets what this browser kept, keeps the page and goes to the door', async () => {
		const store = memory();
		const tab = memory();
		const { s, went } = session([json(200, MEMBERS), problem(401, 'session_ended')], { store, tab });
		await s.check();
		const box = new CorrectionOutbox(store);
		box.add(waiting('a', ADMIN.id));
		box.add(waiting('b', 'priya'));
		new Outbox(store).add({ id: 'm1', text: 'Paid the plumber £120', at: '2026-10-26T10:06:00.000Z' });
		s.queries.setQueryData(['wealth', 'rates'], { kept: true });
		const { response } = await s.api.GET('/v1/rates');
		expect(response.status).toBe(401);
		// the figures, the member's waiting corrections and the chat's outbox are gone; another member's corrections stay
		expect(s.queries.getQueryData(['wealth', 'rates'])).toBeUndefined();
		expect(s.me()).toBeUndefined();
		expect(box.list().map((p) => p.member)).toEqual(['priya']);
		expect(new Outbox(store).list()).toEqual([]);
		expect(s.takeNotice()).toBe('ended');
		expect(s.takeNotice()).toBeUndefined();
		expect(tab.data.get(RETURN)).toBe('/assets?view=household');
		expect(went).toEqual(['/sign-in']);
	});

	it('MA-185 AC3: a 403 paused goes to the door with the paused line', async () => {
		const { s, went } = session([problem(403, 'paused')]);
		await s.api.GET('/v1/overview', { params: { query: { view: 'household', currency: 'GBP' } } });
		expect(s.takeNotice()).toBe('paused');
		expect(went).toEqual(['/sign-in']);
	});

	it('MA-185 AC3: many calls refused at once go to the door once', async () => {
		const { s, went } = session([problem(401, 'session_ended'), problem(401, 'session_ended')]);
		await Promise.all([s.api.GET('/v1/rates'), s.api.GET('/v1/rates')]);
		expect(went).toEqual(['/sign-in']);
	});

	it('MA-185 AC3: while the guard is checking, or on a door already, it notes why and leaves the going to them', async () => {
		const store = memory();
		new Outbox(store).add({ id: 'm1', text: 'unsent', at: '2026-10-26T10:06:00.000Z' });
		const checking = session([problem(401, 'session_ended')], { store });
		checking.s.queries.setQueryData(['wealth', 'rates'], { kept: true });
		await expect(checking.s.check()).resolves.toEqual({ kind: 'out', why: 'ended' });
		expect(checking.went).toEqual([]);
		expect(checking.s.takeNotice()).toBe('ended');
		// forgotten once the check had its answer, not before, so the refusal itself was read
		expect(checking.s.queries.getQueryData(['wealth', 'rates'])).toBeUndefined();
		expect(new Outbox(store).list()).toEqual([]);
		const door = session([problem(401, 'session_ended')], { at: '/claim' });
		await door.s.api.GET('/v1/rates');
		expect(door.went).toEqual([]);
		expect(door.s.returnTo()).toBeUndefined();
	});

	it('MA-185 AC3: a reason already noted is kept over “no session”, and a stronger one replaces it', () => {
		const { s } = session([]);
		s.note('ended');
		s.note('none');
		expect(s.takeNotice()).toBe('ended');
		s.note('none');
		expect(s.takeNotice()).toBe('none');
		s.note('paused');
		s.note('noanswer');
		expect(s.takeNotice()).toBe('noanswer');
	});
});

describe('MA-502: what the search looked at lately goes with the session', () => {
	const looked = () => {
		const store = memory();
		keepLate(store, 'assets', 'pune');
		keepLate(store, 'debts', 'home_loan_1');
		const none = () => lateOf(store, 'assets').length === 0 && lateOf(store, 'debts').length === 0;
		expect(none()).toBe(false);
		return { store, none };
	};

	it('MA-502: a sign-out drops it, signed in or with no answer of who is', async () => {
		const { store, none } = looked();
		const { s } = session([json(200, MEMBERS)], { store });
		await s.check();
		s.forget();
		expect(none()).toBe(true);
		const unknown = looked();
		session([], { store: unknown.store }).s.forget();
		expect(unknown.none()).toBe(true);
	});

	it.each([problem(401, 'session_ended'), problem(403, 'paused')])(
		'MA-502: a session that ends drops it, in a call and at the guard’s check (%#)',
		async (refusal) => {
			const call = looked();
			await session([refusal.clone()], { store: call.store }).s.api.GET('/v1/rates');
			expect(call.none()).toBe(true);
			const check = looked();
			await session([refusal.clone()], { store: check.store }).s.check();
			expect(check.none()).toBe(true);
		}
	);

	it('MA-502 R1-f703: a cookie that ran out with no page open leaves none of it for whoever signs in next', async () => {
		const { store, none } = looked();
		const { s } = session([problem(401, 'unauthenticated')], { store });
		await expect(s.check()).resolves.toEqual({ kind: 'out', why: 'none' });
		s.signedIn();
		expect(none()).toBe(true);
	});
});

describe('MA-185 AC3: back to the page after signing in again (b1: its address only, for this tab)', () => {
	it('MA-185 AC3: keeps an app page once, and gives Home when none is kept', () => {
		const { s } = session([]);
		expect(s.takeReturn()).toBe('/');
		s.remember('/assets/ppfas?currency=INR');
		expect(s.returnTo()).toBe('/assets/ppfas?currency=INR');
		expect(s.takeReturn()).toBe('/assets/ppfas?currency=INR');
		expect(s.takeReturn()).toBe('/');
	});

	it('MA-185 AC3: never keeps a door, another host or anything but this app’s path', () => {
		for (const path of [
			'/sign-in',
			'/claim',
			'/join?x',
			'//evil.example/x',
			'/\\evil',
			'https://evil.example/',
			'',
			null
		])
			expect(appPath(path)).toBeUndefined();
		expect(appPath('/')).toBe('/');
		expect(appPath('/projection#plans')).toBe('/projection#plans');
		const { s } = session([]);
		s.remember('//evil.example/x');
		expect(s.takeReturn()).toBe('/');
	});

	it('MA-185 AC3: a kept page that was changed by hand to another host is never followed', () => {
		const tab = memory();
		tab.setItem(RETURN, 'https://evil.example/');
		const { s } = session([], { tab });
		expect(s.returnTo()).toBeUndefined();
		expect(s.takeReturn()).toBe('/');
	});
});

describe('MA-185 AC2: the passkey offer, once per browser (auth-design §3.1 step 11)', () => {
	it('MA-185 AC2: is due until it is made, and stays made for every later session on this browser', () => {
		const store = memory();
		const { s } = session([], { store });
		expect(s.offerDue()).toBe(true);
		s.markOffered();
		expect(s.offerDue()).toBe(false);
		expect(store.data.get(OFFERED)).toBe('1');
		expect(session([], { store }).s.offerDue()).toBe(false);
		expect(OFFERED).toBe('mp.passkey.offered');
	});

	it('MA-185 AC2: works with storage blocked, for the life of the page', () => {
		const { s } = session([], { store: blocked, tab: blocked });
		expect(s.offerDue()).toBe(true);
		s.markOffered();
		expect(s.offerDue()).toBe(false);
		s.remember('/budget');
		expect(s.takeReturn()).toBe('/budget');
	});
});

describe('MA-185 AC4: the stub has left the normal path', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('MA-185 AC4: keeps nothing of a session in this browser: no member, no token, only the offer and the page to go back to', async () => {
		const store = memory();
		const tab = memory();
		const { s } = session([json(200, MEMBERS)], { store, tab });
		await s.check();
		s.markOffered();
		s.remember('/budget');
		expect([...store.data.keys()]).toEqual([OFFERED]);
		expect([...tab.data.keys()]).toEqual([RETURN]);
	});

	it('MA-185 AC4: the browser’s own storage, the address and the navigation, when the page runs in a browser', () => {
		expect(browserStorage()).toBeUndefined();
		expect(tabStorage()).toBeUndefined();
		const local = memory();
		const tab = memory();
		const assign = vi.fn();
		vi.stubGlobal('window', { localStorage: local, sessionStorage: tab });
		vi.stubGlobal('location', { pathname: '/debts', search: '?view=mashu', assign });
		expect(browserStorage()).toBe(local);
		expect(tabStorage()).toBe(tab);
		const s = new AppSession();
		expect(s.here()).toBe('/debts?view=mashu');
		s.go('/sign-in');
		expect(assign).toHaveBeenCalledWith('/sign-in');
		expect(appSession()).toBe(appSession());
	});
});

describe('the line at the sidebar’s foot', () => {
	it('says who is signed in, by name and role', () => {
		expect(signedInLine({ name: ADMIN.name, role: 'owner' })).toEqual({ name: ADMIN.name, role: 'Owner' });
		expect(signedInLine({ name: MEMBER.name, role: 'member' })).toEqual({ name: MEMBER.name, role: 'Member' });
	});

	it('says “Signed in” until the member is known', () => {
		expect(signedInLine(undefined)).toEqual({ name: 'Signed in', role: '' });
		expect(signedInLine({ name: 'Ravi', role: ' ' })).toEqual({ name: 'Ravi', role: '' });
	});
});
