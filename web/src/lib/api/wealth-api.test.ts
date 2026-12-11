import type { ResolvedConfig } from 'vite';
import { describe, expect, it, vi } from 'vitest';
import { wealthSourceGuard } from '../../../vite.config.ts';
import { createQueryClient, shouldRetry } from '#lib/query/client.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { buildOwnOwe } from '#lib/stub/home-charts.ts';
import { buildOverview } from '#lib/stub/overview.ts';
import { HOUSEHOLD } from '#lib/stub/sums.ts';
import { ApiError, createApiClient } from './client.ts';
import { assetQuery, assetsQuery, memberKeys, membersQuery, overviewQuery } from './queries.ts';
import { ApiWealthSource, signedInMember, viewerRefusal } from './wealth-api.ts';
import { heldOverview } from './wealth-composite.ts';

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

	it('MA-388 AC7: signs in before every read', async () => {
		const order: string[] = [];
		const fetchImpl = vi.fn(() => {
			order.push('read');
			return Promise.resolve(json(200, {}));
		}) as unknown as typeof fetch;
		const ready = () => {
			order.push('sign in');
			return Promise.resolve();
		};
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl), ready);
		await api.overview(HOUSEHOLD, 'GBP');
		await api.ownOwe(HOUSEHOLD, 'GBP');
		await api.rates();
		expect(order).toEqual(['sign in', 'read', 'sign in', 'read', 'sign in', 'read']);
	});

	it('MA-388 AC7: a refused sign-in reads nothing', async () => {
		const { fetchImpl, urls } = answering();
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl), () =>
			Promise.reject(new Error('answered 401'))
		);
		await expect(api.overview(HOUSEHOLD, 'GBP')).rejects.toThrow('answered 401');
		expect(urls).toEqual([]);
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

describe('ApiWealthSource on the household’s members', () => {
	const answer = {
		me: 'mashu',
		members: [
			{ id: 'akash', name: 'Akash', role: 'owner' as const },
			{ id: 'mashu', name: 'Mashu', role: 'member' as const }
		]
	};

	it('MA-412: reads who is signed in and the household’s members, signed in first, as the api answers them', async () => {
		const { fetchImpl, urls } = answering(json(200, answer));
		const ready = vi.fn(() => Promise.resolve());
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl), ready);
		const queries = createQueryClient();
		await expect(queries.query(membersQuery(api))).resolves.toStrictEqual(answer);
		expect(membersQuery(api).queryKey).toBe(memberKeys.all);
		expect(urls).toEqual(['http://api.test/v1/members']);
		expect(ready).toHaveBeenCalledOnce();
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
	const viewer = () =>
		json(
			403,
			{
				type: 'https://mypaisapp.com/problems#not_for_viewers',
				status: 403,
				detail: 'Assets are not shown to a viewer yet.'
			},
			'application/problem+json'
		);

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

	it('MA-217 AC8: signs in before each read, and a refused sign-in reads nothing', async () => {
		const order: string[] = [];
		const fetchImpl = vi.fn(() => {
			order.push('read');
			return Promise.resolve(json(200, {}));
		}) as unknown as typeof fetch;
		const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl), () => {
			order.push('sign in');
			return Promise.resolve();
		});
		await api.assets(HOUSEHOLD, 'GBP', filters);
		await api.asset('home', 'GBP');
		expect(order).toEqual(['sign in', 'read', 'sign in', 'read']);
		const none = answering();
		const refused = new ApiWealthSource(createApiClient('http://api.test', none.fetchImpl), () =>
			Promise.reject(new Error('answered 401'))
		);
		await expect(refused.asset('home', 'GBP')).rejects.toThrow('answered 401');
		expect(none.urls).toEqual([]);
	});

	it.each(['assets', 'asset'] as const)(
		'MA-217 AC6: a viewer’s %s is a 403 not_for_viewers ApiError, said in place and never retried',
		async (read) => {
			const { fetchImpl, urls } = answering(viewer(), viewer());
			const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl));
			const err = await (read === 'assets' ? api.assets(HOUSEHOLD, 'GBP', filters) : api.asset('home', 'GBP')).catch(
				(e: unknown) => e
			);
			expect(err).toBeInstanceOf(ApiError);
			expect(err).toMatchObject({ status: 403, code: 'not_for_viewers' });
			expect(viewerRefusal(err)).toBe('Assets are not shown to a viewer yet.');
			const queries = createQueryClient();
			const source = {
				assets: (v: string, c: 'GBP', f: typeof filters) => api.assets(v, c, f),
				asset: (id: string, c: 'GBP') => api.asset(id, c)
			} as never;
			const asking =
				read === 'assets'
					? queries.query({ ...assetsQuery(source, HOUSEHOLD, 'GBP', filters), retry: shouldRetry })
					: queries.query({ ...assetQuery(source, 'home', 'GBP'), retry: shouldRetry });
			await expect(asking).rejects.toThrow('Assets are not shown to a viewer yet.');
			expect(urls).toHaveLength(2);
		}
	);

	it('MA-217 AC6: only a viewer’s refusal is said in place; any other error is could not be read', () => {
		expect(viewerRefusal(new ApiError(403, 'not_a_member', 'Not a member.'))).toBeUndefined();
		expect(viewerRefusal(new ApiError(503, 'not_for_viewers', 'x'))).toBeUndefined();
		expect(viewerRefusal(new Error('Assets are not shown to a viewer yet.'))).toBeUndefined();
		expect(viewerRefusal(null)).toBeUndefined();
	});
});

describe('the build guard', () => {
	const run = (command: 'build' | 'serve', env: Record<string, string>) => {
		const plugin = wealthSourceGuard();
		const hook = plugin.configResolved as (config: ResolvedConfig) => void;
		hook.call(plugin, { command, env } as unknown as ResolvedConfig);
	};

	it('MA-388 AC7: a build refuses api mode until MA-75', () => {
		expect(() => {
			run('build', { VITE_WEALTH_SOURCE: 'api' });
		}).toThrow(/a build reads the stub until MA-75/);
	});

	it('MA-388 AC7: the dev server takes api mode, and a build takes the stub', () => {
		expect(() => {
			run('serve', { VITE_WEALTH_SOURCE: 'api' });
			run('build', { VITE_WEALTH_SOURCE: 'stub' });
			run('build', {});
		}).not.toThrow();
	});
});
