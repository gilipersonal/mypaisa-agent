import { describe, expect, it } from 'vitest';
import { portfolioQuery } from '#lib/api/queries.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { StubHousehold } from './household.ts';
import { buildPortfolio, portfolioTabs } from './portfolio.ts';
import { StubWealthSource } from './source.ts';

const shown = (f: { amount: string; currency: Parameters<typeof formatMoney>[1] }) =>
	formatMoney(f.amount, f.currency, { whole: true });

describe('MA-36 AC1: a compact list of the holdings, valued from the stub figures', () => {
	it('MA-36 AC1: the household’s 32 investments, largest first, £181,267 and ▼ £7 on Tuesday', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(p.over).toBe('Portfolio · Tue 1 Dec close');
		expect(shown(p.total)).toBe('£181,267');
		expect(p.day.tone).toBe('down');
		expect(p.day.fig && shown(p.day.fig)).toBe('£7');
		expect(p.dayWord).toBe('on Tuesday');
		expect(p.count).toBe('32 holdings · funds, shares and ETFs');
		expect(p.fold).toBe(4);
		expect(p.rows.map((r) => [r.name, r.note, shown(r.fig), r.own ? shown(r.own) : '', r.move?.pct ?? '—'])).toEqual([
			['Stocks and shares ISA', 'Akash · ISA', '£37,065', '', '—'],
			['Balanced', 'Akash · ISA · Monzo', '£22,925', '', '0.01%'],
			['Websol', 'Akash · India', '£15,949', '₹17,57,273', '—'],
			['TCS', 'Joint · India', '£10,977', '₹12,09,408', '—'],
			['Adani Ports & SEZ', 'Akash · India', '£10,702', '₹11,79,201', '—'],
			['Infosys', 'Joint · India', '£8,982', '₹9,89,634', '—'],
			['Cipla', 'Akash · India', '£7,577', '₹8,34,874', '—'],
			['Tata Steel', 'Joint · India', '£6,871', '₹7,57,018', '—'],
			['Mutual funds · Akash', 'Akash · India', '£5,775', '₹6,36,274', '—'],
			['Parag Parikh Flexi Cap', 'Mashu · India · XIRR 10.7%', '£5,101', '₹5,61,995', '—'],
			['Axis Bank', 'Akash · India', '£5,026', '₹5,53,743', '—'],
			['Laurus Labs', 'Akash · India', '£4,971', '₹5,47,689', '—'],
			['Aurobindo Pharma', 'Joint · India', '£4,517', '₹4,97,642', '—'],
			['Biocon', 'Akash · India', '£4,175', '₹4,59,949', '—'],
			['UTI AMC', 'Akash · India', '£3,678', '₹4,05,251', '—'],
			['Mutual funds · Mashu', 'Mashu · India', '£3,511', '₹3,86,808', '—'],
			['Fixed deposits · HDFC', 'Akash · India', '£3,158', '₹3,48,000', '—'],
			['Suzlon', 'Akash · India', '£3,127', '₹3,44,571', '—'],
			['Reliance', 'Joint · India', '£3,074', '₹3,38,739', '—'],
			['IRCTC', 'Akash · India', '£2,822', '₹3,10,910', '—'],
			['Vodafone Idea', 'Akash · India', '£2,554', '₹2,81,349', '—'],
			['HDFC Bank', 'Joint · India', '£2,344', '₹2,58,290', '—'],
			['Tenancy deposit · Scotland safe deposit scheme', 'Akash', '£2,050', '', '—'],
			['Infosys', 'Akash · India', '£1,612', '₹1,77,660', '—'],
			['Larsen & Toubro', 'Akash · India', '£1,304', '₹1,43,719', '—'],
			['NASDAQ 100 ETF', 'Mashu · ISA', '£512', '', '0.91%'],
			['Robotics ETF', 'Akash · GIA', '£304', '', '2.10%'],
			['Lupin', 'Akash · India', '£212', '₹23,369', '—'],
			['ICICI Bank', 'Akash · India', '£190', '₹20,918', '—'],
			['Silver ETC', 'Akash · GIA', '£188', '', '1.40%'],
			['URJA Global', 'Akash · India', '£13', '₹1,486', '—'],
			['UJAAS', 'Akash · India', '£0', '₹0', '—']
		]);
		// The four the figures hold a day's move for, and their arrows; every other row says "—".
		expect(p.rows.flatMap((r) => (r.move ? [[r.id, r.move.tone]] : []))).toEqual([
			['balanced', 'down'],
			['nasdaq', 'up'],
			['robotics', 'down'],
			['silver', 'down']
		]);
		expect(p.rows.find((r) => r.id === 'infosys')?.chip).toMatchObject({ text: 'No buy history', tone: 'pause' });
		expect(p.rows.find((r) => r.id === 'ppfas')?.chip).toBeUndefined();
	});

	it('MA-36 AC1: pensions and the SIPP stay off the card: they are Assets’ records, not holdings', () => {
		const h = new StubHousehold();
		const ids = buildPortfolio(h, 'household', 'GBP').rows.map((r) => r.id);
		const pensions = h.assets.filter((a) => a.unlocks_at !== undefined).map((a) => a.id);
		expect(pensions).toEqual(['workplace_pension_1', 'workplace_pension_2', 'nps_1', 'pension_arun', 'sipp_asha']);
		for (const id of pensions) expect(ids).not.toContain(id);
		expect(ids).toEqual([
			'share_1',
			'balanced',
			'share_14',
			'share_11',
			'share_18',
			'share_7',
			'share_5',
			'share_17',
			'mutual_fund_1',
			'ppfas',
			'share_3',
			'share_22',
			'share_2',
			'share_4',
			'share_20',
			'mutual_fund_2',
			'fixed_deposit_21',
			'share_10',
			'share_9',
			'share_8',
			'share_19',
			'share_6',
			'rent_deposit_1',
			'infosys',
			'share_15',
			'nasdaq',
			'robotics',
			'share_16',
			'share_21',
			'silver',
			'share_13',
			'share_12'
		]);
	});

	it('MA-36 AC1: in rupees each holding is shown in rupees with its own pounds under it, ₹1,99,71,957 ▼ ₹757', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'INR');
		expect(shown(p.total)).toBe('₹1,99,71,957');
		expect(p.day.fig && shown(p.day.fig)).toBe('₹757');
		const [isa, balanced] = p.rows;
		expect(isa && [shown(isa.fig), isa.own && shown(isa.own)]).toEqual(['₹40,83,822', '£37,065']);
		expect(balanced && [shown(balanced.fig), balanced.own && shown(balanced.own)]).toEqual(['₹25,25,877', '£22,925']);
		const ppfas = p.rows.find((r) => r.id === 'ppfas');
		expect(ppfas && [shown(ppfas.fig), ppfas.own]).toEqual(['₹5,61,995', undefined]);
	});

	it('MA-36 AC1: the Technical fold says where each figure comes from, the engine’s Tuesday sum included', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(p.tech).toEqual([
			{ label: 'Prices', value: 'units × the Tue 1 Dec close · registry ✓' },
			{ label: 'Rate', value: '£1 = ₹110.18 · ECB, Tue 1 Dec' },
			{ label: 'Tuesday', value: '−£2.29 + £4.61 − £6.52 − £2.67 = −£6.87' },
			{ label: 'XIRR', value: 'the engine’s, on dated flows: Parag Parikh 10.69% on 46 SIPs' }
		]);
		const mashu = buildPortfolio(new StubHousehold(), 'mashu', 'GBP');
		expect(mashu.tech.find((t) => t.label === 'Tuesday')?.value).toBe('+£4.61 on NASDAQ 100 ETF');
		const dollars = buildPortfolio(new StubHousehold(), 'household', 'USD');
		expect(dollars.tech.find((t) => t.label === 'Rate')?.value).toBe('£1 = ₹110.18, £1 = $1.2485 · ECB, Tue 1 Dec');
	});
});

describe('MA-36 AC2: the tabs follow the head’s whose-view pill', () => {
	it('MA-36 AC2: an admin has Household, Me and a tab per member; Mashu’s tab is her nine holdings, ▲ £5', () => {
		const h = new StubHousehold();
		expect(portfolioTabs(h)).toEqual([
			{ id: 'household', label: 'Household' },
			{ id: 'akash', label: 'Me' },
			{ id: 'mashu', label: 'Mashu' },
			{ id: 'mani', label: 'Mani' }
		]);
		const mashu = buildPortfolio(h, 'mashu', 'GBP');
		expect(mashu.view).toBe('mashu');
		expect(shown(mashu.total)).toBe('£16,798');
		expect(mashu.day).toMatchObject({ tone: 'up', fig: { amount: '5', currency: 'GBP' } });
		expect(mashu.count).toBe('9 holdings');
		expect(mashu.rows.map((r) => [r.name, r.note, shown(r.fig)])).toEqual([
			['Parag Parikh Flexi Cap', 'India · XIRR 10.7%', '£5,101'],
			['Mutual funds · Mashu', 'India', '£3,511'],
			['Tata Steel', 'Mashu’s 26.68% · India', '£1,833'],
			['Infosys', 'Mashu’s 20.02% · India', '£1,798'],
			['TCS', 'Mashu’s 14.87% · India', '£1,632'],
			['Aurobindo Pharma', 'Mashu’s 25.49% · India', '£1,151'],
			['Reliance', 'Mashu’s 26.94% · India', '£828'],
			['NASDAQ 100 ETF', 'ISA', '£512'],
			['HDFC Bank', 'Mashu’s 18.41% · India', '£432']
		]);
	});

	it('MA-36 AC2: Me is the signed-in member’s own 29, ▼ £11', () => {
		const h = new StubHousehold();
		const me = buildPortfolio(h, 'akash', 'GBP');
		expect(shown(me.total)).toBe('£164,469');
		expect(me.day).toMatchObject({ tone: 'down', fig: { amount: '11' } });
		expect(me.count).toBe('29 holdings');
		expect(me.rows.slice(0, 4).map((r) => [r.name, r.note, shown(r.fig)])).toEqual([
			['Stocks and shares ISA', 'ISA', '£37,065'],
			['Balanced', 'ISA · Monzo', '£22,925'],
			['Websol', 'India', '£15,949'],
			['Adani Ports & SEZ', 'India', '£10,702']
		]);
		// Every holding Akash has a share of, and no other: the household's less Mashu's own three.
		const household = buildPortfolio(h, 'household', 'GBP').rows.map((r) => r.id);
		expect(me.rows.map((r) => r.id).sort()).toEqual(
			household.filter((id) => !['ppfas', 'mutual_fund_2', 'nasdaq'].includes(id)).sort()
		);
		expect(me.tech.find((t) => t.label === 'Tuesday')?.value).toBe('−£2.29 − £6.52 − £2.67 = −£11.48');
	});

	it('MA-36 AC2: a member who is not an admin has Household and Me only; a view she has no tab for is the household’s', () => {
		const h = new StubHousehold({ me: 'mashu' });
		expect(h.member(h.me)?.admin).toBe(false);
		expect(portfolioTabs(h)).toEqual([
			{ id: 'household', label: 'Household' },
			{ id: 'mashu', label: 'Me' }
		]);
		expect(buildPortfolio(h, 'akash', 'GBP').view).toBe('household');
		expect(shown(buildPortfolio(h, 'mashu', 'GBP').total)).toBe('£16,798');
	});

	it('MA-36 AC2: the card reads through the wealth source, one entry per view and currency', async () => {
		const source = new StubWealthSource(new StubHousehold());
		const q = portfolioQuery(source, 'mashu', 'INR');
		expect(q.queryKey).toEqual(['wealth', 'portfolio', 'mashu', 'INR']);
		const p = await q.queryFn();
		expect(p.view).toBe('mashu');
		expect(p.currency).toBe('INR');
	});
});

describe('MA-36 AC3: Hide amounts and the plain line', () => {
	it('MA-36 AC3: the plain line names the total and the move, and its hidden twin names no amount', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP');
		expect(p.plain).toBe(
			'Portfolio, Tue 1 Dec close: £181,267 across 32 holdings, down £7 on Tuesday. Open Assets for each one.'
		);
		expect(p.plainHidden).toBe('Portfolio, Tue 1 Dec close: amounts hidden, 32 holdings.');
		expect(p.plainHidden).not.toMatch(/[£₹$€]|\d,\d/);
		expect(buildPortfolio(new StubHousehold(), 'mashu', 'GBP').plain).toContain('up £5 on Tuesday');
	});
});

describe('MA-36 AC4: the states the board draws', () => {
	it('MA-36 AC4: stale prices: the London three at Monday’s close, £181,272, ▼ £2, with the note', () => {
		const p = buildPortfolio(new StubHousehold(), 'household', 'GBP', true);
		expect(shown(p.total)).toBe('£181,272');
		expect(p.day.fig && shown(p.day.fig)).toBe('£2');
		expect(p.behindNote).toBe(
			'NASDAQ 100 ETF, Robotics ETF and Silver ETC are valued at the Mon 30 Nov close: Tuesday’s London prices have not arrived. MyPaisa keeps asking its sources, and these move on their own when the prices come.'
		);
		const nasdaq = p.rows.find((r) => r.id === 'nasdaq');
		expect(nasdaq && [shown(nasdaq.fig), nasdaq.behind, nasdaq.move]).toEqual(['£507', 'Mon 30 Nov close', undefined]);
		expect(p.rows.find((r) => r.id === 'balanced')?.move?.pct).toBe('0.01%');
		expect(p.tech[0]?.value).toBe('units × the Tue 1 Dec close, 3 at the Mon 30 Nov close · registry ✓');
		expect(p.tech.find((t) => t.label === 'Tuesday')?.value).toBe('−£2.29 on Balanced');
		const mashu = buildPortfolio(new StubHousehold(), 'mashu', 'GBP', true);
		expect(mashu.behindNote).toMatch(/^NASDAQ 100 ETF is valued .* it moves on its own/);
	});

	it('MA-36 AC4: empty: no holdings yet, and its plain line says so', () => {
		const p = buildPortfolio(new StubHousehold({ empty: true }), 'household', 'GBP');
		expect(p.empty).toBe(true);
		expect(p.rows).toEqual([]);
		expect(p.plain).toBe('Portfolio: no holdings yet.');
		expect(p.plainHidden).toBe('Portfolio: no holdings yet.');
		expect(p.day.tone).toBe('flat');
		expect(p.tech.find((t) => t.label === 'Tuesday')?.value).toBe('no move in these figures');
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
		h.add({ ...balanced, value: 23125 }, new Date(2026, 11, 2, 9, 31), 'logged in the chat');
		expect(shown(buildPortfolio(h, 'household', 'GBP').total)).toBe('£181,467');
		const silver = h.assets.find((a) => a.id === 'silver');
		if (!silver) throw new Error('no Silver');
		// A value that moves a hair: under half a basis point it rounds to no move, drawn with no arrow.
		h.add({ ...silver, value: 999999 }, new Date(2026, 11, 2, 9, 32), 'revalued');
		expect(buildPortfolio(h, 'household', 'GBP').rows.find((r) => r.id === 'silver')?.move).toEqual({
			tone: 'flat',
			pct: '0.00%'
		});
	});
});
