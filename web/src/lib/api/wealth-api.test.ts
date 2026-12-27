import { describe, expect, it, vi } from 'vitest';
import { createQueryClient, shouldRetry } from '#lib/query/client.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { buildOwnOwe } from '#lib/stub/home-charts.ts';
import { buildOverview } from '#lib/stub/overview.ts';
import { HOUSEHOLD } from '#lib/stub/sums.ts';
import { ApiError, createApiClient } from './client.ts';
import {
	assetQuery,
	assetsQuery,
	debtQuery,
	debtsQuery,
	homeQuery,
	memberKeys,
	membersQuery,
	overviewQuery,
	wealthKeys
} from './queries.ts';
import { ApiWealthSource, refusedForGood, signedInMember } from './wealth-api.ts';
import { heldOverview } from './wealth-composite.ts';
import { NO_FILTERS } from '#lib/wealth/records.ts';

const json = (status: number, body: unknown, type = 'application/json') =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': type } });

/** A fetch that answers each request with the next response, and records the urls it was asked for. */
function answering(...responses: Response[]) {
	const urls: string[] = [];
	const fetchImpl = vi.fn((input: Request | string | URL) => {
		urls.push(input instanceof Request ? input.url : String(input));
		return Promise.resolve(responses.shift() ?? json(500, {}));
	});
	return { fetchImpl: fetchImpl as unknown as typeof fetch, urls };
}

const h = new StubHousehold({ me: 'akash' });

describe('ApiWealthSource', () => {
	it('MA-388 AC7: reads the overview for the view and currency, and passes the body on unchanged', async () => {
		const body = { ...heldOverview(buildOverview(h, 'mashu', 'INR')), masked: true, beyond: 'kept as it came' };
		const { fetchImpl, urls } = answering(json(200, body));
		const out = await new ApiWealthSource(createApiClient('http://api.test', fetchImpl)).overview('mashu', 'INR');
		expect(urls).toEqual(['http://api.test/v1/overview?view=mashu&currency=INR']);
		expect(out).toStrictEqual(body);
	});

	it('MA-388 AC7: reads What we own and owe, and the day’s rates', async () => {
		const ownOwe = buildOwnOwe(h, HOUSEHOLD, 'EUR');
		const { fetchImpl, urls } = answering(json(200, ownOwe), json(200, h.rates));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		await expect(api.ownOwe(HOUSEHOLD, 'EUR')).resolves.toStrictEqual(ownOwe);
		await expect(api.rates()).resolves.toStrictEqual(h.rates);
		expect(urls).toEqual(['http://api.test/v1/own-owe?view=household&currency=EUR', 'http://api.test/v1/rates']);
	});

	it('MA-185 AC1: every read carries the session cookie, same-origin, and there is no sign-in step before it', async () => {
		const seen: Request[] = [];
		const fetchImpl = vi.fn((request: Request) => {
			seen.push(request);
			return Promise.resolve(json(200, {}));
		}) as unknown as typeof fetch;
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		await api.home(HOUSEHOLD, 'GBP');
		await api.overview(HOUSEHOLD, 'GBP');
		await api.ownOwe(HOUSEHOLD, 'GBP');
		await api.rates();
		await api.assets(HOUSEHOLD, 'GBP', { kind: 'deposits', country: 'IN', matures: 'year' });
		await api.asset('home', 'GBP');
		await api.debts(HOUSEHOLD, 'GBP');
		await api.debt('hdfc', 'GBP');
		await api.members();
		expect(seen.map((r) => new URL(r.url).pathname)).toEqual([
			'/v1/home',
			'/v1/overview',
			'/v1/own-owe',
			'/v1/rates',
			'/v1/assets',
			'/v1/assets/home',
			'/v1/debts',
			'/v1/debts/hdfc',
			'/v1/members'
		]);
		expect(seen.every((r) => r.credentials === 'same-origin')).toBe(true);
	});

	it.each([
		['overview', 403, 'not_a_member'],
		['ownOwe', 401, 'unauthenticated'],
		['rates', 503, 'no_rates']
	] as const)('MA-388 AC7: a refused %s is an ApiError (%i %s)', async (read, status, code) => {
		const problem = { type: `https://mypaisapp.com/problems#${code}`, status, detail: 'Refused.' };
		const { fetchImpl } = answering(json(status, problem, 'application/problem+json'));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		const err = await (read === 'rates' ? api.rates() : api[read](HOUSEHOLD, 'GBP')).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect(err).toMatchObject({ status, code, message: 'Refused.' });
	});

	it('MA-388 AC7: a 4xx the api meant is not retried by the query', async () => {
		const { fetchImpl, urls } = answering(
			json(403, { type: 'x#not_a_member', detail: 'Not a member.' }, 'application/problem+json')
		);
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		const queries = createQueryClient();
		const source = { overview: (v: string, c: 'GBP') => api.overview(v, c) } as never;
		await expect(queries.query({ ...overviewQuery(source, HOUSEHOLD, 'GBP'), retry: shouldRetry })).rejects.toThrow(
			'Not a member.'
		);
		expect(urls).toHaveLength(1);
	});
});

describe('ApiWealthSource on Home', () => {
	it('MA-477 AC1: reads Home for the view and the currency, and passes the body on unchanged', async () => {
		const body = { empty: true, head: 'Household · Mon 26 Oct', view: 'mashu', views: [], beyond: 'kept as it came' };
		const { fetchImpl, urls } = answering(json(200, body));
		const out = await new ApiWealthSource(createApiClient('http://api.test', fetchImpl)).home('mashu', 'INR');
		expect(urls).toEqual(['http://api.test/v1/home?view=mashu&currency=INR']);
		expect(out).toStrictEqual(body);
	});

	it.each([
		[401, 'unauthenticated'],
		[403, 'not_a_member'],
		[503, 'no_rates'],
		[503, 'record_unreadable']
	] as const)('MA-477 AC6: a refused Home is an ApiError (%i %s)', async (status, code) => {
		const problem = { type: `https://mypaisapp.com/problems#${code}`, status, detail: 'Refused.' };
		const { fetchImpl } = answering(json(status, problem, 'application/problem+json'));
		const err = await new ApiWealthSource(createApiClient('http://api.test', fetchImpl))
			.home(HOUSEHOLD, 'GBP')
			.catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect(err).toMatchObject({ status, code, message: 'Refused.' });
	});

	it('MA-477 AC1: a change confirmed in the chat reads Home again: its key is under the wealth’s', async () => {
		const { fetchImpl, urls } = answering(json(200, { foot: 'before' }), json(200, { foot: 'after' }));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		const queries = createQueryClient();
		const query = homeQuery({ home: (v: string, c: 'GBP') => api.home(v, c) } as never, HOUSEHOLD, 'GBP');
		await expect(queries.query(query)).resolves.toMatchObject({ foot: 'before' });
		await queries.invalidateQueries({ queryKey: wealthKeys.all });
		await expect(queries.query(query)).resolves.toMatchObject({ foot: 'after' });
		expect(urls).toHaveLength(2);
	});
});

describe('ApiWealthSource on the household’s members', () => {
	const answer = {
		me: 'mashu',
		members: [
			{ id: 'akash', name: 'Akash', role: 'owner' as const },
			{ id: 'mashu', name: 'Mashu', role: 'member' as const }
		]
	};

	it('MA-412: reads who is signed in and the household’s members, as the api answers them', async () => {
		const { fetchImpl, urls } = answering(json(200, answer));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		const queries = createQueryClient();
		await expect(queries.query(membersQuery(api))).resolves.toStrictEqual(answer);
		expect(membersQuery(api).queryKey).toBe(memberKeys.all);
		expect(urls).toEqual(['http://api.test/v1/members']);
	});

	it('MA-412: the signed-in member is their own entry, and nobody while the answer is not there', () => {
		expect(signedInMember(answer)).toStrictEqual({ id: 'mashu', name: 'Mashu', role: 'member' });
		expect(signedInMember(undefined)).toBeUndefined();
		expect(signedInMember({ me: 'gone', members: answer.members })).toBeUndefined();
	});

	it('MA-412: a refused members read is an ApiError', async () => {
		const problem = { type: 'https://mypaisapp.com/problems#not_a_member', status: 403, detail: 'Not a member.' };
		const { fetchImpl } = answering(json(403, problem, 'application/problem+json'));
		const err = await new ApiWealthSource(createApiClient('http://api.test', fetchImpl))
			.members()
			.catch((e: unknown) => e);
		expect(err).toMatchObject({ status: 403, code: 'not_a_member' });
	});
});

describe('ApiWealthSource on Assets', () => {
	const filters = { kind: 'deposits', country: 'IN', matures: 'year' } as const;

	it('MA-217 AC8: reads Assets for the view, the currency and every filter, and passes the body on unchanged', async () => {
		const body = { empty: false, head: '87 assets in the UK and India', beyond: 'kept as it came', groups: [] };
		const { fetchImpl, urls } = answering(json(200, body));
		const out = await new ApiWealthSource(createApiClient('http://api.test', fetchImpl)).assets(
			'mashu',
			'INR',
			filters
		);
		expect(urls).toEqual(['http://api.test/v1/assets?view=mashu&currency=INR&kind=deposits&country=IN&matures=year']);
		expect(out).toStrictEqual(body);
	});

	it('MA-217 AC8: reads one asset’s sheet in a currency, the missing sheet as a document, not an error', async () => {
		const sheet = { id: 'ppfas', kind: 'asset', title: 'Parag Parikh Flexi Cap', xirr: { method: 'xirr' } };
		const missing = { id: 'gone', kind: 'asset', missing: true };
		const { fetchImpl, urls } = answering(json(200, sheet), json(200, missing));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		await expect(api.asset('ppfas', 'USD')).resolves.toStrictEqual(sheet);
		await expect(api.asset('gone', 'GBP')).resolves.toStrictEqual(missing);
		expect(urls).toEqual([
			'http://api.test/v1/assets/ppfas?currency=USD',
			'http://api.test/v1/assets/gone?currency=GBP'
		]);
	});

	it('MA-396 AC2: a viewer’s Assets and asset’s sheet are read like anyone’s, masked as the api sends them', async () => {
		const page = { empty: false, head: '87 assets in the UK and India', admin: false, groups: [], masked: true };
		const sheet = { id: 'home', kind: 'asset', value: { amount: '0', currency: 'GBP' }, sections: [], masked: true };
		const { fetchImpl } = answering(json(200, page), json(200, sheet));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		await expect(api.assets(HOUSEHOLD, 'GBP', filters)).resolves.toStrictEqual(page);
		await expect(api.asset('home', 'GBP')).resolves.toStrictEqual(sheet);
	});

	it.each([
		['assets', 403, 'not_a_member'],
		['asset', 403, 'not_a_member'],
		['assets', 503, 'no_rates']
	] as const)(
		'MA-217 AC6: a refused %s read is an ApiError (%i %s), a 4xx never retried',
		async (read, status, code) => {
			const refused = () =>
				json(
					status,
					{ type: `https://mypaisapp.com/problems#${code}`, status, detail: 'Refused.' },
					'application/problem+json'
				);
			const { fetchImpl, urls } = answering(refused(), refused());
			const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
			const err = await (read === 'assets' ? api.assets(HOUSEHOLD, 'GBP', filters) : api.asset('home', 'GBP')).catch(
				(e: unknown) => e
			);
			expect(err).toBeInstanceOf(ApiError);
			expect(err).toMatchObject({ status, code, message: 'Refused.' });
			if (status >= 500) return;
			const source = {
				assets: (v: string, c: 'GBP', f: typeof filters) => api.assets(v, c, f),
				asset: (id: string, c: 'GBP') => api.asset(id, c)
			} as never;
			const queries = createQueryClient();
			const asking =
				read === 'assets'
					? queries.query({ ...assetsQuery(source, HOUSEHOLD, 'GBP', filters), retry: shouldRetry })
					: queries.query({ ...assetQuery(source, 'home', 'GBP'), retry: shouldRetry });
			await expect(asking).rejects.toThrow('Refused.');
			expect(urls).toHaveLength(2);
		}
	);
});

describe('ApiWealthSource on Debts', () => {
	it('MA-447 AC1: reads Debts for the view and the currency, and passes the body on unchanged', async () => {
		const body = { empty: false, head: '9 debts in the UK and India', beyond: 'kept as it came', groups: [] };
		const { fetchImpl, urls } = answering(json(200, body));
		const out = await new ApiWealthSource(createApiClient('http://api.test', fetchImpl)).debts('mashu', 'INR');
		expect(urls).toEqual(['http://api.test/v1/debts?view=mashu&currency=INR']);
		expect(out).toStrictEqual(body);
	});

	it('MA-447 AC2: reads one debt’s sheet in a currency, the missing sheet as a document, not an error', async () => {
		const sheet = { id: 'hdfc', kind: 'debt', title: 'Home loan · HDFC', sections: [] };
		const missing = { id: 'ppfas', kind: 'debt', missing: true };
		const { fetchImpl, urls } = answering(json(200, sheet), json(200, missing));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		await expect(api.debt('hdfc', 'USD')).resolves.toStrictEqual(sheet);
		await expect(api.debt('ppfas', 'GBP')).resolves.toStrictEqual(missing);
		expect(urls).toEqual(['http://api.test/v1/debts/hdfc?currency=USD', 'http://api.test/v1/debts/ppfas?currency=GBP']);
	});

	it.each([
		['debts', 401, 'unauthenticated'],
		['debts', 503, 'no_rates'],
		['debt', 403, 'not_a_member'],
		['debt', 503, 'record_unreadable']
	] as const)('MA-447 AC1: a refused %s read is an ApiError (%i %s), never retried', async (read, status, code) => {
		const problem = { type: `https://mypaisapp.com/problems#${code}`, status, detail: 'Refused.' };
		const { fetchImpl, urls } = answering(json(status, problem, 'application/problem+json'));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		const err = await (read === 'debts' ? api.debts(HOUSEHOLD, 'GBP') : api.debt('hdfc', 'GBP')).catch(
			(e: unknown) => e
		);
		expect(err).toBeInstanceOf(ApiError);
		expect(err).toMatchObject({ status, code, message: 'Refused.' });
		if (status >= 500) return;
		const again = answering(json(status, problem, 'application/problem+json'));
		const retried = new ApiWealthSource(createApiClient('http://api.test', again.fetchImpl));
		const source = {
			debts: (v: string, c: 'GBP') => retried.debts(v, c),
			debt: (id: string, c: 'GBP') => retried.debt(id, c)
		} as never;
		const queries = createQueryClient();
		const asking =
			read === 'debts'
				? queries.query({ ...debtsQuery(source, HOUSEHOLD, 'GBP'), retry: shouldRetry })
				: queries.query({ ...debtQuery(source, 'hdfc', 'GBP'), retry: shouldRetry });
		await expect(asking).rejects.toThrow('Refused.');
		expect(again.urls).toHaveLength(1);
		expect(urls).toHaveLength(1);
	});

	it('MA-447 AC3: a viewer is shown Debts and a debt’s sheet as the api answers them, with no refusal (the owner, 20 Dec 2026)', async () => {
		const page = { empty: false, head: 'What the household owes', admin: false, groups: [] };
		const sheet = { id: 'hdfc', kind: 'debt', title: 'Home loan · HDFC', admin: false, sections: [] };
		const { fetchImpl, urls } = answering(json(200, page), json(200, sheet));
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
		await expect(api.debts(HOUSEHOLD, 'GBP')).resolves.toStrictEqual(page);
		await expect(api.debt('hdfc', 'GBP')).resolves.toStrictEqual(sheet);
		expect(urls).toEqual([
			'http://api.test/v1/debts?view=household&currency=GBP',
			'http://api.test/v1/debts/hdfc?currency=GBP'
		]);
	});
});

describe('ApiWealthSource on investments and a correction in place', () => {
	const correction = { recordId: 'isa', field: 'event.17.amount', value: '512.37', seen: '500', id: 'save-1' };
	/** A fetch that keeps each request it was given. */
	function keeping(...responses: Response[]) {
		const asked: Request[] = [];
		const fetchImpl = (input: Request) => {
			asked.push(input);
			return Promise.resolve(responses.shift() ?? json(500, {}));
		};
		return { api: new ApiWealthSource(createApiClient('http://api.test', fetchImpl as typeof fetch)), asked };
	}

	it('MA-459 AC23: a correction is sent once, as four fields with this Save’s own id, and answers who and when', async () => {
		const answer = { version: 47, changed: true, by: 'Akash', day: 'Mon 21 Dec', time: '09:52' };
		const { api, asked } = keeping(json(200, { recordId: 'isa', ...answer }));
		await expect(api.correctRecord(correction)).resolves.toStrictEqual(answer);
		expect(asked).toHaveLength(1);
		const [sent] = asked;
		expect(sent?.method).toBe('PATCH');
		expect(sent?.url).toBe('http://api.test/v1/records/isa');
		await expect(sent?.json()).resolves.toStrictEqual({
			field: 'event.17.amount',
			value: '512.37',
			seen: '500',
			requestId: 'save-1'
		});
	});

	it.each([
		[400, 'figure_follows', true],
		[404, 'not_found', true],
		[409, 'figure_moved', true],
		[401, 'session_ended', false],
		[503, 'record_unreadable', false]
	] as const)('MA-459 AC27: a %i %s is an ApiError with its code; refused for good: %s', async (status, code, good) => {
		const problem = { type: `https://mypaisapp.com/problems#${code}`, status, detail: 'Refused.' };
		const { api } = keeping(json(status, problem, 'application/problem+json'));
		const err = await api.correctRecord(correction).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(ApiError);
		expect(err).toMatchObject({ status, code });
		expect(refusedForGood(err)).toBe(good);
	});

	it('MA-459 AC22: a correction goes through the one client every read uses: each of its fetch options is a read’s', async () => {
		const { api, asked } = keeping(json(200, {}), json(200, { recordId: 'isa', version: 1 }), json(200, {}));
		await api.overview(HOUSEHOLD, 'GBP');
		await api.correctRecord(correction);
		await api.assets(HOUSEHOLD, 'GBP', NO_FILTERS);
		/** Every option a request carries as words, by its name, but what differs between any two calls. */
		const own = new Set(['url', 'method', 'duplex']);
		const names = Object.getOwnPropertyNames(Request.prototype).filter((n) => !own.has(n));
		const options = asked.map((r) => {
			const kept: Record<string, unknown> = {};
			for (const n of names) {
				const v: unknown = Reflect.get(r, n);
				if (n !== 'bodyUsed' && (typeof v === 'string' || typeof v === 'boolean')) kept[n] = v;
			}
			return kept;
		});
		const [read, write, page] = options;
		expect(Object.keys(read ?? {}).length).toBeGreaterThan(5);
		expect(write).toEqual(read);
		expect(page).toEqual(read);
		// the session's cookie rides on the app's own origin alone
		expect(Object.values(write ?? {})).toContain('same-origin');
	});

	it('MA-459 AC22: a correction whose session has ended tells the page, as any call does', async () => {
		const told: string[] = [];
		const problem = { type: 'x#session_ended', detail: 'Signed out.' };
		const fetchImpl = () => Promise.resolve(json(401, problem, 'application/problem+json'));
		const client = createApiClient('http://api.test', fetchImpl, (refusal) => told.push(refusal.code));
		await expect(new ApiWealthSource(client).correctRecord(correction)).rejects.toThrow('Signed out.');
		expect(told).toEqual(['session_ended']);
	});

	it('MA-459 AC27: no answer is not a refusal, so what waits is kept', async () => {
		const down = () => Promise.reject(new TypeError('Failed to fetch'));
		const api = new ApiWealthSource(createApiClient('http://api.test', down));
		const err = await api.correctRecord(correction).catch((e: unknown) => e);
		expect(err).toBeInstanceOf(TypeError);
		expect(refusedForGood(err)).toBe(false);
	});
});
