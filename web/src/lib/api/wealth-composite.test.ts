import { describe, expect, it } from 'vitest';
import { CURRENCIES } from '#lib/formatting/money.ts';
import { StubHousehold, assertV5, v5Figures } from '#lib/stub/household.ts';
import v5json from '#lib/stub/household-v5.json';
import { buildOverview } from '#lib/stub/overview.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { HOUSEHOLD } from '#lib/stub/sums.ts';
import type { Overview, WealthCard } from '#lib/wealth/overview.ts';
import type { WealthSource } from './wealth.ts';
import {
	CompositeWealthSource,
	SAVE_WAITS,
	STUBBED_CARDS,
	composeOverview,
	heldCard,
	heldOverview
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

	it('MA-388 AC7: holds the five stubbed cards in their places and drops the rows they fill alone', () => {
		expect(STUBBED_CARDS).toEqual(['due', 'cash-flow', 'moved', 'saving', 'invested-owed']);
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
			if (!(STUBBED_CARDS as readonly string[]).includes(card.id)) expect(card).toBe(stubCards.get(card.id));
	});
});

describe('composeOverview', () => {
	it.each(cases())('MA-388 AC7: the api’s held page with the stub beside it is the stub’s page ($name)', ({ stub }) => {
		expect(composeOverview(heldOverview(stub), stub)).toStrictEqual(stub);
	});

	it('MA-388 AC7: takes every field beside the rows from the api, and its cards in the stub’s places', () => {
		const stub = buildOverview(new StubHousehold({ me: 'akash' }), HOUSEHOLD, 'GBP');
		const held = heldOverview(stub);
		const api: Overview = {
			...held,
			head: 'Household · Wed 2 Dec',
			hero: { ...held.hero, line: 'from the api' },
			masked: true,
			rows: held.rows.map((r) => ({
				...r,
				columns: r.columns.map((c) => c.map((card) => (card.id === 'largest' ? { ...card, aside: 'api' } : card)))
			}))
		};
		const out = composeOverview(api, stub);
		expect(out.masked).toBe(true);
		expect(out.head).toBe('Household · Wed 2 Dec');
		expect(out.hero.line).toBe('from the api');
		expect(cards(out).find((c) => c.id === 'largest')?.aside).toBe('api');
		expect(cards(out).find((c) => c.id === 'moved')).toBe(cards(stub).find((c) => c.id === 'moved'));
		expect(layout(out)).toEqual(layout(stub));
	});

	it('MA-388 AC7: when the cards differ, the api’s rows lead and the stub fills the held places', () => {
		const stub = buildOverview(new StubHousehold({ me: 'akash' }), 'mashu', 'GBP');
		const extra: WealthCard = { id: 'new-card', title: 'New', aside: '', parts: [] };
		const api: Overview = {
			...heldOverview(stub),
			rows: [
				{ layout: 'one', columns: [[extra]] },
				{ layout: 'two', columns: [[heldCard('cash-flow')], [heldCard('due'), heldCard('saving')]] },
				// a held card the stub lacks leaves an empty column, then an empty row
				{ layout: 'two', columns: [[heldCard('moved')], []] }
			]
		};
		const lacking: Overview = {
			...stub,
			rows: stub.rows.filter((r) => !r.columns.flat().some((c) => c.id === 'moved'))
		};
		const out = composeOverview(api, lacking);
		expect(layout(out)).toEqual([
			{ layout: 'one', columns: [['new-card']] },
			{ layout: 'two', columns: [['cash-flow'], ['due']] }
		]);
		expect(cards(out)[1]).toBe(cards(stub).find((c) => c.id === 'cash-flow'));
		const one = composeOverview(
			{ ...api, rows: [{ layout: 'two', columns: [[extra], [heldCard('saving')]] }] },
			lacking
		);
		expect(layout(one)).toEqual([{ layout: 'one', columns: [['new-card']] }]);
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
	it('MA-388 AC7: reads the overview from the api, then the stub’s for the view the api answered', async () => {
		const h = new StubHousehold({ me: 'akash' });
		const stub = new StubWealthSource(h);
		const stubPage = buildOverview(h, HOUSEHOLD, 'USD');
		const asked: string[] = [];
		const api = {
			overview: (view: string) => {
				asked.push(view);
				return Promise.resolve(heldOverview(stubPage));
			},
			ownOwe: () => Promise.reject(new Error('unused')),
			rates: () => Promise.reject(new Error('unused')),
			assets: () => Promise.reject(new Error('unused')),
			asset: () => Promise.reject(new Error('unused'))
		};
		const out = await new CompositeWealthSource(api, stub).overview('someone-else', 'USD');
		expect(asked).toEqual(['someone-else']);
		expect(out).toStrictEqual(stubPage);
	});

	it('MA-388 AC7, MA-217 AC8: own and owe, the rates, Assets and one asset are the api’s; every other read is the stub’s', async () => {
		const api = recording();
		const stub = recording();
		const c = new CompositeWealthSource(api.source, stub.source);
		await expect(c.ownOwe('mashu', 'INR')).resolves.toBe('ownOwe');
		await expect(c.rates()).resolves.toBe('rates');
		const filters = { kind: 'all', country: 'all', matures: 'any' } as never;
		await expect(c.assets('mashu', 'EUR', filters)).resolves.toBe('assets');
		await expect(c.asset('ppfas', 'INR')).resolves.toBe('asset');
		expect(api.calls).toEqual([
			['ownOwe', ['mashu', 'INR']],
			['rates', []],
			['assets', ['mashu', 'EUR', filters]],
			['asset', ['ppfas', 'INR']]
		]);
		const correction = { id: 'x' } as never;
		await Promise.all([
			c.investedOwed('household', 'GBP'),
			c.projection(10, 'today', 'GBP'),
			c.correctProjection(correction),
			c.plans(10, 'today', 'GBP'),
			c.changePlan(correction),
			c.budgetForecast(10, 'today', 'GBP', 2030),
			c.portfolio('household', 'GBP'),
			c.debts('household', 'GBP'),
			c.debt('d1', 'GBP'),
			c.budgetMonth('GBP'),
			c.undoWay('w1'),
			c.budget({ view: 'household', currency: 'GBP' }),
			c.correctBudget(correction),
			c.undoBudget('b1')
		]);
		expect(stub.calls.map(([name]) => name)).toEqual([
			'investedOwed',
			'projection',
			'correctProjection',
			'plans',
			'changePlan',
			'budgetForecast',
			'portfolio',
			'debts',
			'debt',
			'budgetMonth',
			'undoWay',
			'budget',
			'correctBudget',
			'undoBudget'
		]);
		expect(stub.calls[5]).toEqual(['budgetForecast', [10, 'today', 'GBP', 2030]]);
		expect(api.calls).toHaveLength(4);
	});

	it('MA-388 AC7: a correction in place is refused until MA-28, and reaches neither source (D4)', async () => {
		const api = recording();
		const stub = recording();
		const c: WealthSource = new CompositeWealthSource(api.source, stub.source);
		await expect(c.correctRecord({ recordId: 'home', field: 'value', value: '1', seen: '2' })).rejects.toThrow(
			SAVE_WAITS
		);
		expect(SAVE_WAITS).toBe(
			'Saving a correction here comes with MA-28. Nothing has changed; your figure is still here.'
		);
		expect([...api.calls, ...stub.calls]).toEqual([]);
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
