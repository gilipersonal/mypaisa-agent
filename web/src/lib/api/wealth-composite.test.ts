import { describe, expect, it } from 'vitest';
import { CURRENCIES } from '#lib/formatting/money.ts';
import { StubHousehold, assertV5, v5Figures } from '#lib/stub/household.ts';
import v5json from '#lib/stub/household-v5.json';
import { buildOverview } from '#lib/stub/overview.ts';
import { HOUSEHOLD } from '#lib/stub/sums.ts';
import type { Overview, WealthCard } from '#lib/wealth/overview.ts';
import type { WealthSource } from './wealth.ts';
import {
	CompositeWealthSource,
	INVESTED_OWED_WAITS,
	WAITING_CARDS,
	heldCard,
	heldOverview,
	hideWaiting
} from './wealth-composite.ts';

/** Each row's columns as card ids. */
const layout = (o: Overview) =>
	o.rows.map((r) => ({ layout: r.layout, columns: r.columns.map((c) => c.map((x) => x.id)) }));
const cards = (o: Overview): WealthCard[] => o.rows.flatMap((r) => r.columns.flat());

/** §11.1's cases: the admin, every view and currency, and the empty household. */
function cases(): { name: string; stub: Overview }[] {
	const h = new StubHousehold({ me: 'akash' });
	const out = [] as { name: string; stub: Overview }[];
	for (const view of [HOUSEHOLD, 'akash', 'mashu', 'mani'])
		for (const currency of CURRENCIES)
			out.push({ name: `${view} ${currency}`, stub: buildOverview(h, view, currency) });
	out.push({ name: 'empty', stub: buildOverview(new StubHousehold({ empty: true, me: 'akash' }), HOUSEHOLD, 'GBP') });
	return out;
}

describe('heldOverview', () => {
	const h = new StubHousehold({ me: 'akash' });

	it('MA-388 AC7: holds the five waiting cards in their places and drops the rows they fill alone', () => {
		expect(WAITING_CARDS).toEqual(['due', 'cash-flow', 'moved', 'saving', 'invested-owed']);
		const held = heldOverview(buildOverview(h, HOUSEHOLD, 'GBP'));
		expect(layout(held)).toEqual([
			{ layout: 'one', columns: [['own-owe']] },
			{
				layout: 'two',
				columns: [
					['cash-flow', 'by-country', 'by-member'],
					['liquidity', 'due', 'runoff']
				]
			},
			{ layout: 'two', columns: [['maturing'], ['largest']] }
		]);
		const byId = new Map(cards(held).map((c) => [c.id, c]));
		expect(byId.get('cash-flow')).toStrictEqual(heldCard('cash-flow'));
		expect(byId.get('due')).toStrictEqual({ id: 'due', title: '', aside: '', parts: [] });
	});

	it('MA-388 AC7: a member’s view has no By member, and the empty household keeps what it says', () => {
		expect(layout(heldOverview(buildOverview(h, 'mashu', 'INR')))[1]?.columns[0]).toEqual(['cash-flow', 'by-country']);
		const empty = heldOverview(buildOverview(new StubHousehold({ empty: true, me: 'akash' }), HOUSEHOLD, 'GBP'));
		expect(layout(empty)).toEqual([
			{ layout: 'one', columns: [['own-owe']] },
			{ layout: 'one', columns: [['say-it', 'start']] }
		]);
	});

	it('MA-388 AC7: changes nothing but the rows', () => {
		const stub = buildOverview(h, 'akash', 'EUR');
		const { rows: _held, ...rest } = heldOverview(stub);
		const { rows: _rows, ...was } = stub;
		expect(rest).toStrictEqual(was);
		const stubCards = new Map(cards(stub).map((c) => [c.id, c]));
		for (const card of cards(heldOverview(stub)))
			if (!(WAITING_CARDS as readonly string[]).includes(card.id)) expect(card).toBe(stubCards.get(card.id));
	});
});

describe('hideWaiting', () => {
	const h = new StubHousehold({ me: 'akash' });

	it('MA-185 AC5: hides the five waiting cards and closes the page up around them (Home charts, block 7)', () => {
		const out = hideWaiting(heldOverview(buildOverview(h, HOUSEHOLD, 'GBP')));
		expect(layout(out)).toEqual([
			{ layout: 'one', columns: [['own-owe']] },
			{
				layout: 'two',
				columns: [
					['by-country', 'by-member'],
					['liquidity', 'runoff']
				]
			},
			{ layout: 'two', columns: [['maturing'], ['largest']] }
		]);
		for (const id of WAITING_CARDS) expect(cards(out).some((c) => c.id === id)).toBe(false);
	});

	it.each(cases())(
		'MA-185 AC5: no waiting card is ever drawn, and every other card keeps its order ($name)',
		({ stub }) => {
			const out = hideWaiting(heldOverview(stub));
			const kept = cards(stub).filter((c) => !(WAITING_CARDS as readonly string[]).includes(c.id));
			expect(cards(out)).toStrictEqual(kept);
		}
	);

	it('MA-185 AC5: a row of waiting cards goes, an empty column goes, and a two-column row left with one is one', () => {
		const stub = buildOverview(h, 'mashu', 'GBP');
		const extra: WealthCard = { id: 'new-card', title: 'New', aside: '', parts: [] };
		const api: Overview = {
			...heldOverview(stub),
			rows: [
				{ layout: 'one', columns: [[extra]] },
				{ layout: 'two', columns: [[heldCard('moved')], [heldCard('saving')]] },
				{ layout: 'two', columns: [[extra], [heldCard('due'), heldCard('cash-flow')]] },
				{ layout: 'two', columns: [[], [extra]] }
			]
		};
		expect(layout(hideWaiting(api))).toEqual([
			{ layout: 'one', columns: [['new-card']] },
			{ layout: 'one', columns: [['new-card']] },
			{ layout: 'one', columns: [['new-card']] }
		]);
	});

	it('MA-185 AC5: takes every field beside the rows from the api', () => {
		const held = heldOverview(buildOverview(h, HOUSEHOLD, 'GBP'));
		const api: Overview = {
			...held,
			head: 'Household · Wed 2 Dec',
			hero: { ...held.hero, line: 'from the api' },
			masked: true
		};
		const { rows: _rows, ...rest } = hideWaiting(api);
		const { rows: _held, ...was } = api;
		expect(rest).toStrictEqual(was);
	});
});

/** A source that records each call and answers with its name. */
function recording(): { source: WealthSource; calls: [string, unknown[]][] } {
	const calls: [string, unknown[]][] = [];
	const source = new Proxy({} as WealthSource, {
		get:
			(_t, name: string) =>
			(...args: unknown[]) => {
				calls.push([name, args]);
				return Promise.resolve(name);
			}
	});
	return { source, calls };
}

describe('CompositeWealthSource', () => {
	it('MA-185 AC5: reads the overview from the api alone, with the waiting cards hidden; the stub is not asked', async () => {
		const h = new StubHousehold({ me: 'akash' });
		const stubPage = buildOverview(h, HOUSEHOLD, 'USD');
		const asked: string[] = [];
		const api = {
			home: () => Promise.reject(new Error('unused')),
			overview: (view: string) => {
				asked.push(view);
				return Promise.resolve(heldOverview(stubPage));
			},
			ownOwe: () => Promise.reject(new Error('unused')),
			rates: () => Promise.reject(new Error('unused')),
			assets: () => Promise.reject(new Error('unused')),
			asset: () => Promise.reject(new Error('unused')),
			debts: () => Promise.reject(new Error('unused')),
			debt: () => Promise.reject(new Error('unused')),
			investments: () => Promise.reject(new Error('unused')),
			correctRecord: () => Promise.reject(new Error('unused'))
		};
		const stub = recording();
		const out = await new CompositeWealthSource(api, stub.source).overview('someone-else', 'USD');
		expect(asked).toEqual(['someone-else']);
		expect(out).toStrictEqual(hideWaiting(heldOverview(stubPage)));
		expect(stub.calls).toEqual([]);
	});

	it('MA-185 AC5: Invested against owed is hidden, and asking for it reaches neither source', async () => {
		const api = recording();
		const stub = recording();
		const c = new CompositeWealthSource(api.source, stub.source);
		await expect(c.investedOwed()).rejects.toThrow(INVESTED_OWED_WAITS);
		expect([...api.calls, ...stub.calls]).toEqual([]);
	});

	it('MA-388 AC7, MA-217 AC8, MA-447 AC1: own and owe, the rates, Assets and one asset, Debts and one debt are the api’s; every other read is the stub’s', async () => {
		const api = recording();
		const stub = recording();
		const c = new CompositeWealthSource(api.source, stub.source);
		await expect(c.ownOwe('mashu', 'INR')).resolves.toBe('ownOwe');
		await expect(c.rates()).resolves.toBe('rates');
		const filters = { kind: 'all', country: 'all', matures: 'any' } as never;
		await expect(c.assets('mashu', 'EUR', filters)).resolves.toBe('assets');
		await expect(c.asset('ppfas', 'INR')).resolves.toBe('asset');
		await expect(c.debts('mashu', 'USD')).resolves.toBe('debts');
		await expect(c.debt('hdfc', 'INR')).resolves.toBe('debt');
		expect(api.calls).toEqual([
			['ownOwe', ['mashu', 'INR']],
			['rates', []],
			['assets', ['mashu', 'EUR', filters]],
			['asset', ['ppfas', 'INR']],
			['debts', ['mashu', 'USD']],
			['debt', ['hdfc', 'INR']]
		]);
		const correction = { id: 'x' } as never;
		await Promise.all([
			c.projection(10, 'today', 'GBP'),
			c.correctProjection(correction),
			c.plans(10, 'today', 'GBP'),
			c.changePlan(correction),
			c.budgetForecast(10, 'today', 'GBP', 2030),
			c.portfolio('household', 'GBP'),
			c.budgetMonth('GBP'),
			c.undoWay('w1'),
			c.budget({ view: 'household', currency: 'GBP' }),
			c.correctBudget(correction),
			c.undoBudget('b1')
		]);
		expect(stub.calls.map(([name]) => name)).toEqual([
			'projection',
			'correctProjection',
			'plans',
			'changePlan',
			'budgetForecast',
			'portfolio',
			'budgetMonth',
			'undoWay',
			'budget',
			'correctBudget',
			'undoBudget'
		]);
		expect(stub.calls[4]).toEqual(['budgetForecast', [10, 'today', 'GBP', 2030]]);
		expect(api.calls).toHaveLength(6);
	});

	it('MA-477 AC1: Home is read from the api alone; the stub is never asked for it', async () => {
		const api = recording();
		const stub = recording();
		const c = new CompositeWealthSource(api.source, stub.source);
		await expect(c.home('mashu', 'INR')).resolves.toBe('home');
		expect(api.calls).toEqual([['home', ['mashu', 'INR']]]);
		expect(stub.calls).toEqual([]);
	});

	it('MA-447 AC1: Debts and one debt are read from the api alone; the stub is never asked for them', async () => {
		const api = recording();
		const stub = recording();
		const c = new CompositeWealthSource(api.source, stub.source);
		await expect(c.debts(HOUSEHOLD, 'GBP')).resolves.toBe('debts');
		await expect(c.debt('hdfc', 'EUR')).resolves.toBe('debt');
		expect(api.calls).toEqual([
			['debts', [HOUSEHOLD, 'GBP']],
			['debt', ['hdfc', 'EUR']]
		]);
		expect(stub.calls).toEqual([]);
	});

	it('MA-459 AC27: a correction in place is the api’s; the stub is never asked', async () => {
		const api = recording();
		const stub = recording();
		const c: WealthSource = new CompositeWealthSource(api.source, stub.source);
		const correction = { recordId: 'home', field: 'value', value: '1', seen: '2', id: 'r1' };
		await expect(c.correctRecord(correction)).resolves.toBe('correctRecord');
		expect(api.calls).toEqual([['correctRecord', [correction]]]);
		expect(stub.calls).toEqual([]);
	});
});

describe('the stub beside the api', () => {
	it('MA-388 AC2: Home never says its figures are illustrative (D2)', () => {
		for (const { stub } of cases()) {
			expect(stub.head).not.toMatch(/illustrative/i);
			expect(stub.foot).toBe('Figures from the engine and the price registry; nothing here can trade.');
		}
	});

	it('MA-388 AC3: the stub’s euro rate is the figure set’s GBPEUR, as the api’s is (D1)', () => {
		const set = assertV5({ ...v5json, fx: { ...v5json.fx, rates: { ...v5json.fx.rates, GBPEUR: 1.2 } } });
		expect(new StubHousehold({ figures: v5Figures(set) }).rates.perPound.EUR).toBe('1.2');
		expect(new StubHousehold().rates.perPound.EUR).toBe('1.17');
	});
});
