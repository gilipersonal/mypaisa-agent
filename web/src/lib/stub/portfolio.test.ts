import { describe, expect, it } from 'vitest';
import { portfolioQuery } from '#lib/api/queries.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { StubHousehold } from './household.ts';
import { buildPortfolio, portfolioTabs } from './portfolio.ts';
import { StubWealthSource } from './source.ts';

const shown = (f: { amount: string; currency: Parameters<typeof formatMoney>[1] }) =>
	formatMoney(f.amount, f.currency, { whole: true });

describe('MA-36 AC1: a compact list of the holdings, valued from the stub figures', () => {
	it('MA-36 AC1: the household’s six investments, largest first, £30,504 and ▼ £7 on Friday', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(p.over).toBe('Portfolio · Fri 23 Oct close');
		expect(shown(p.total)).toBe('£30,504');
		expect(p.day.tone).toBe('down');
		expect(p.day.fig && shown(p.day.fig)).toBe('£7');
		expect(p.dayWord).toBe('on Friday');
		expect(p.count).toBe('6 holdings · funds, shares and ETFs');
		expect(p.fold).toBe(4);
		expect(p.rows.map((r) => [r.name, r.note, shown(r.fig), r.own ? shown(r.own) : '', r.move?.pct ?? '—'])).toEqual([
			['Balanced', 'Arun · ISA · Monzo', '£22,925', '', '0.01%'],
			['Parag Parikh Flexi Cap', 'Asha · India · XIRR 10.7%', '£4,996', '₹5,61,995', '—'],
			['Infosys', 'Arun · India', '£1,579', '₹1,77,660', '—'],
			['NASDAQ 100 ETF', 'Asha · ISA', '£512', '', '0.91%'],
			['Robotics ETF', 'Arun · GIA', '£304', '', '2.10%'],
			['Silver ETC', 'Arun · GIA', '£188', '', '1.40%']
		]);
		expect(p.rows.map((r) => r.move?.tone)).toEqual(['down', undefined, undefined, 'up', 'down', 'down']);
		expect(p.rows.find((r) => r.id === 'infosys')?.chip).toMatchObject({ text: 'No buy history', tone: 'pause' });
	});

	it('MA-36 AC1: pensions and the SIPP stay off the card: they are Assets’ records, not holdings', () => {
		const ids = buildPortfolio(new StubHousehold(), 'household', 'GBP').rows.map((r) => r.id);
		expect(ids).not.toContain('pension_arun');
		expect(ids).not.toContain('sipp_asha');
		expect(ids).toEqual(['balanced', 'ppfas', 'infosys', 'nasdaq', 'robotics', 'silver']);
	});

	it('MA-36 AC1: in rupees each holding is shown in rupees with its own pounds under it, ₹34,31,668 ▼ ₹773', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'INR');
		expect(shown(p.total)).toBe('₹34,31,668');
		expect(p.day.fig && shown(p.day.fig)).toBe('₹773');
		const [balanced, ppfas] = p.rows;
		expect(balanced && [shown(balanced.fig), balanced.own && shown(balanced.own)]).toEqual(['₹25,79,063', '£22,925']);
		expect(ppfas && [shown(ppfas.fig), ppfas.own]).toEqual(['₹5,61,995', undefined]);
	});

	it('MA-36 AC1: the Technical fold says where each figure comes from, the engine’s Friday sum included', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(p.tech).toEqual([
			{ label: 'Prices', value: 'units × the Fri 23 Oct close · registry ✓' },
			{ label: 'Rate', value: '£1 = ₹112.50 · ECB, Fri 23 Oct' },
			{ label: 'Friday', value: '−£2.29 + £4.61 − £6.52 − £2.67 = −£6.87' },
			{ label: 'XIRR', value: 'the engine’s, on dated flows: Parag Parikh 10.69% on 46 SIPs' }
		]);
		const asha = buildPortfolio(new StubHousehold(), 'asha', 'GBP');
		expect(asha.tech.find((t) => t.label === 'Friday')?.value).toBe('+£4.61 on NASDAQ 100 ETF');
		const dollars = buildPortfolio(new StubHousehold(), 'household', 'USD');
		expect(dollars.tech.find((t) => t.label === 'Rate')?.value).toBe('£1 = ₹112.50, £1 = $1.30 · ECB, Fri 23 Oct');
	});
});

describe('MA-36 AC2: the tabs follow the head’s whose-view pill', () => {
	it('MA-36 AC2: an admin has Household, Me and a tab per member; Asha’s tab is her two holdings, ▲ £5', () => {
		const h = new StubHousehold();
		expect(portfolioTabs(h)).toEqual([
			{ id: 'household', label: 'Household' },
			{ id: 'arun', label: 'Me' },
			{ id: 'asha', label: 'Asha' }
		]);
		const asha = buildPortfolio(h, 'asha', 'GBP');
		expect(asha.view).toBe('asha');
		expect(shown(asha.total)).toBe('£5,508');
		expect(asha.day).toMatchObject({ tone: 'up', fig: { amount: '5', currency: 'GBP' } });
		expect(asha.count).toBe('2 holdings');
		expect(asha.rows.map((r) => [r.name, r.note])).toEqual([
			['Parag Parikh Flexi Cap', 'India · XIRR 10.7%'],
			['NASDAQ 100 ETF', 'ISA']
		]);
	});

	it('MA-36 AC2: Me is the signed-in member’s own four, ▼ £11', () => {
		const me = buildPortfolio(new StubHousehold(), 'arun', 'GBP');
		expect(shown(me.total)).toBe('£24,996');
		expect(me.day).toMatchObject({ tone: 'down', fig: { amount: '11' } });
		expect(me.rows.map((r) => r.name)).toEqual(['Balanced', 'Infosys', 'Robotics ETF', 'Silver ETC']);
		expect(me.count).toBe('4 holdings');
	});

	it('MA-36 AC2: a member who is not an admin has Household and Me only; a view she has no tab for is the household’s', () => {
		const h = new StubHousehold({ me: 'asha' });
		expect(portfolioTabs(h)).toEqual([
			{ id: 'household', label: 'Household' },
			{ id: 'asha', label: 'Me' }
		]);
		expect(buildPortfolio(h, 'arun', 'GBP').view).toBe('household');
		expect(shown(buildPortfolio(h, 'asha', 'GBP').total)).toBe('£5,508');
	});

	it('MA-36 AC2: the card reads through the wealth source, one entry per view and currency', async () => {
		const source = new StubWealthSource(new StubHousehold());
		const q = portfolioQuery(source, 'asha', 'INR');
		expect(q.queryKey).toEqual(['wealth', 'portfolio', 'asha', 'INR']);
		const p = await q.queryFn();
		expect(p.view).toBe('asha');
		expect(p.currency).toBe('INR');
	});
});

describe('MA-36 AC3: Hide amounts and the plain line', () => {
	it('MA-36 AC3: the plain line names the total and the move, and its hidden twin names no amount', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(p.plain).toBe(
			'Portfolio, Fri 23 Oct close: £30,504 across 6 holdings, down £7 on Friday. Open Assets for each one.'
		);
		expect(p.plainHidden).toBe('Portfolio, Fri 23 Oct close: amounts hidden, 6 holdings.');
		expect(p.plainHidden).not.toMatch(/[£₹$€]|\d,\d/);
		expect(buildPortfolio(new StubHousehold(), 'asha', 'GBP').plain).toContain('up £5 on Friday');
	});
});

describe('MA-36 AC4: the states the board draws', () => {
	it('MA-36 AC4: stale prices: the London three at Thursday’s close, £30,509, ▼ £2, with the note', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP', true);
		expect(shown(p.total)).toBe('£30,509');
		expect(p.day.fig && shown(p.day.fig)).toBe('£2');
		expect(p.behindNote).toBe(
			'NASDAQ 100 ETF, Robotics ETF and Silver ETC are valued at the Thu 22 Oct close: Friday’s London prices have not arrived. MyPaisa keeps asking its sources, and these move on their own when the prices come.'
		);
		const nasdaq = p.rows.find((r) => r.id === 'nasdaq');
		expect(nasdaq && [shown(nasdaq.fig), nasdaq.behind, nasdaq.move]).toEqual(['£507', 'Thu 22 Oct close', undefined]);
		expect(p.rows.find((r) => r.id === 'balanced')?.move?.pct).toBe('0.01%');
		expect(p.tech[0]?.value).toBe('units × the Fri 23 Oct close, 3 at the Thu 22 Oct close · registry ✓');
		expect(p.tech.find((t) => t.label === 'Friday')?.value).toBe('−£2.29 on Balanced');
		const asha = buildPortfolio(new StubHousehold(), 'asha', 'GBP', true);
		expect(asha.behindNote).toMatch(/^NASDAQ 100 ETF is valued .* it moves on its own/);
	});

	it('MA-36 AC4: empty: no holdings yet, and its plain line says so', () => {
		const p = buildPortfolio(new StubHousehold({ empty: true }), 'household', 'GBP');
		expect(p.empty).toBe(true);
		expect(p.rows).toEqual([]);
		expect(p.plain).toBe('Portfolio: no holdings yet.');
		expect(p.plainHidden).toBe('Portfolio: no holdings yet.');
		expect(p.day.tone).toBe('flat');
		expect(p.tech.find((t) => t.label === 'Friday')?.value).toBe('no move in these figures');
	});

	it('MA-36 AC4: loading and could not load: the read is slow or refused as the records’ are', async () => {
		const failing = new StubWealthSource(new StubHousehold(), undefined, 'R1', {}, 'fail');
		await expect(failing.portfolio('household', 'GBP')).rejects.toThrow('could not be read');
		const behind = new StubWealthSource(new StubHousehold(), undefined, 'R1', {}, 'behind');
		expect((await behind.portfolio('household', 'GBP')).behindNote).toBeDefined();
	});

	it('MA-36 AC1: a holding with no move at all says so flat, and the card moves with a Confirm', () => {
		const h = new StubHousehold();
		const balanced = h.assets.find((a) => a.id === 'balanced');
		if (!balanced) throw new Error('no Balanced');
		h.add({ ...balanced, value: 23125 }, new Date(2026, 9, 26, 9, 31), 'logged in the chat');
		expect(shown(buildPortfolio(h, 'household', 'GBP').total)).toBe('£30,704');
		const silver = h.assets.find((a) => a.id === 'silver');
		if (!silver) throw new Error('no Silver');
		// A value that moves a hair: under half a basis point it rounds to no move, drawn with no arrow.
		h.add({ ...silver, value: 999999 }, new Date(2026, 9, 26, 9, 32), 'revalued');
		expect(buildPortfolio(h, 'household', 'GBP').rows.find((r) => r.id === 'silver')?.move).toEqual({
			tone: 'flat',
			pct: '0.00%'
		});
	});
});
