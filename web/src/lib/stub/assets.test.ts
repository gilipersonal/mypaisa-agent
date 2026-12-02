import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import type { AssetsPage } from '#lib/wealth/records.ts';
import { buildAssets, SHOW_WIDE } from './assets.ts';
import { buildOwnOwe } from './home-charts.ts';
import { StubHousehold } from './household.ts';
import { monzoSavings } from './records.ts';
import { HOUSEHOLD } from './sums.ts';

/** The household as the boards draw it: the figure set's records with the Monzo savings the chat confirmed at 09:41. */
function boards(options: { me?: string } = {}): StubHousehold {
	const h = new StubHousehold(options);
	h.add(monzoSavings('5000', 'arun'), new Date(2026, 9, 26, 9, 41), 'confirmed in the chat');
	return h;
}

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const group = (p: AssetsPage, id: string) => p.groups.find((g) => g.id === id);

describe('the Assets page on stub data', () => {
	it('MA-217 AC1: what we own is £691,694 across 17 records, split liquid, fixed and locked as the board draws', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP');
		expect(p.head).toBe('17 assets in the UK and India · Illustrative figures');
		expect(amount(p.summary.hero.total)).toBe('GBP 691694');
		expect(p.summary.hero.aside).toBe('17 records');
		expect(p.summary.hero.parts.map((s) => [amount(s.fig), s.note])).toEqual([
			['GBP 37596', '9 records'],
			['GBP 23670', '4 pay out at maturity'],
			['GBP 630428', '2 homes, 2 pensions']
		]);
		expect(p.summary.hero.line).toBe('UK and India, in pounds at £1 = ₹112.50 (ECB, Fri 23 Oct)');
	});

	it('MA-217 AC1: the list groups Home’s five kinds, largest first, each with its total', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP');
		expect(p.groups.map((g) => [g.label, amount(g.total)])).toEqual([
			['Property · 2', 'GBP 512778'],
			['Pensions · 2', 'GBP 117650'],
			['Investments · 6', 'GBP 30504'],
			['Deposits · 4', 'GBP 23670'],
			['Cash · 3', 'GBP 7092']
		]);
		const inv = group(p, 'investments');
		expect(inv?.rows.map((r) => r.name)).toEqual([
			'Balanced (BlackRock MyMap 5)',
			'Parag Parikh Flexi Cap',
			'Infosys',
			'NASDAQ 100 ETF',
			'Robotics ETF',
			'Silver ETC'
		]);
		const pune = group(p, 'property')?.rows[1];
		expect([pune?.note, pune?.chip?.text, amount(pune?.fig), amount(pune?.alt)]).toEqual([
			'Joint · India',
			'Valuation overdue since 15 Jul',
			'INR 11000000',
			'GBP 97778'
		]);
		const ppfas = inv?.rows[1];
		expect(ppfas?.note).toBe('Asha · India · XIRR 10.7%');
		expect(group(p, 'property')?.rows[0]?.chip?.text).toBe('Valuation due Fri 30 Oct');
		expect(inv?.rows[2]?.chip?.text).toBe('No buy history');
		expect(group(p, 'cash')?.rows[0]?.chip?.text).toBe('Added today, 09:41');
		expect(group(p, 'deposits')?.rows.map((r) => r.note)).toEqual([
			'Asha · matures Mon 14 Dec',
			'Arun · India · matures Mar 2031',
			'Arun · India · matures Mar 2029',
			'Asha · India · matures Mar 2031'
		]);
		// The household's largest kind has six, under the eight an opened kind shows before its rest line.
		expect(p.groups.every((g) => g.rest?.wide === undefined && g.rows.length <= SHOW_WIDE)).toBe(true);
	});

	it('MA-217 AC1: By kind and Whose and where hold Home’s ring and its member split', () => {
		const h = boards();
		const p = buildAssets(h, HOUSEHOLD, 'GBP');
		const ring = buildOwnOwe(h, HOUSEHOLD, 'GBP');
		expect(p.summary.byKind?.map((k) => [k.label, amount(k.fig), k.shareText])).toEqual(
			ring.kinds.map((k) => [k.label, amount(k.fig), k.shareText])
		);
		expect(p.summary.byKind?.map((k) => k.shareText)).toEqual(['74.1%', '17.0%', '4.4%', '3.4%', '1.0%']);
		expect(p.summary.whose?.members.map((m) => [m.label, amount(m.fig), m.note])).toEqual([
			['Arun', 'GBP 385435', '55.7% · his own, and half of each joint record'],
			['Asha', 'GBP 306259', '44.3% · her own, and half of each joint record']
		]);
		expect(p.summary.whose?.places.map((m) => [amount(m.fig), m.note])).toEqual([
			['GBP 571760', '82.7% · 10 records'],
			['GBP 119934', '17.3% · 7 records · ₹1,34,92,563']
		]);
	});

	it('MA-217 AC1: Maturing next lists the four fixed terms, soonest first, as the board words them', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP');
		expect(p.summary.maturing.rows.map((r) => [r.title, r.note, amount(r.fig), r.subText ?? amount(r.sub)])).toEqual([
			['Fixed-rate saver · Nationwide', 'Mon 14 Dec · Asha · MyPaisa asks then', 'GBP 10460', 'at maturity'],
			['Fixed deposit · SBI', 'Sat 10 Mar 2029 · Arun · outcome still to be asked', 'INR 617538', 'GBP 5489'],
			['LIC Jeevan Anand', 'Fri 28 Mar 2031 · Asha · premium ₹42,000 a year', 'INR 1000000', 'sum assured'],
			['PPF · SBI', 'Mon 31 Mar 2031 · Arun · 7.1%', 'INR 680000', 'today']
		]);
	});

	it('MA-217 AC1: the filters narrow the list and the summary to India, maturing in 1 to 5 years', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP', { kind: 'all', country: 'IN', matures: 'five' });
		expect(p.matching).toBe('3 of 17 records');
		expect(p.groups.map((g) => [g.label, amount(g.total)])).toEqual([['Deposits · 3', 'GBP 13670']]);
		expect(p.summary.hero.over).toBe('Matching · 3 of 17 records');
		expect(p.summary.hero.under).toBe('India · matures in 1 to 5 years');
		expect([amount(p.summary.hero.total), amount(p.summary.hero.alt)]).toEqual(['GBP 13670', 'INR 1537908']);
		expect(p.summary.hero.parts.map((s) => [amount(s.fig), s.note])).toEqual([
			['GBP 0', 'none'],
			['GBP 13670', 'all 3'],
			['GBP 0', 'none']
		]);
		const matures = p.menus.find((m) => m.id === 'matures');
		expect(matures?.options.map((o) => [o.title, o.sub ?? '', o.count])).toEqual([
			['Any time', '', 17],
			['Within a year', 'by Tue 26 Oct 2027', 1],
			['1 to 5 years', 'by Sun 26 Oct 2031', 3],
			['After 5 years', 'the two pensions, at 57', 2],
			['No date', 'nothing matures or unlocks', 11]
		]);
		expect(p.menus.find((m) => m.id === 'country')?.options.map((o) => o.count)).toEqual([17, 10, 7]);
	});

	it('MA-217 AC1: filters that leave nothing say which, and change no record', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP', { kind: 'cash', country: 'all', matures: 'year' });
		expect(p.groups).toEqual([]);
		expect(p.matching).toBe('0 of 17 records');
		expect(p.noMatch).toEqual({
			line: 'No record is both Cash and maturing within a year.',
			text: 'Kind is Cash and Matures is Within a year. The filters only change the view; nothing here changes a record.'
		});
	});

	it('MA-217 AC1: whose view shows a member’s records and their half of the joint ones, Home’s totals', () => {
		const me = buildAssets(boards(), 'arun', 'GBP');
		expect(me.head).toBe('Me · 12 assets in the UK and India · Illustrative figures');
		expect(amount(me.summary.hero.total)).toBe('GBP 385435');
		expect(me.summary.hero.over).toBe('What I own');
		expect(me.groups.map((g) => [g.label, amount(g.total)])).toEqual([
			['Property · 2', 'GBP 256389'],
			['Pensions · 1', 'GBP 86400'],
			['Investments · 4', 'GBP 24996'],
			['Deposits · 2', 'GBP 10648'],
			['Cash · 3', 'GBP 7002']
		]);
		expect(me.groups[0]?.rows[0]?.note).toBe('Your half · UK');
		expect(me.groups[4]?.rows[0]?.note).toBe('Yours');
		expect(me.summary.whose?.title).toBe('Where');
		expect(me.summary.whose?.places.map((s) => [amount(s.fig), s.note])).toEqual([
			['GBP 322408', '83.6% · 7 records'],
			['GBP 63027', '16.4% · 5 records · ₹70,90,568']
		]);
		const asha = buildAssets(boards(), 'asha', 'GBP');
		expect(amount(asha.summary.hero.total)).toBe('GBP 306259');
		expect(asha.summary.hero.parts.map((s) => amount(s.fig))).toEqual(['GBP 5598', 'GBP 13022', 'GBP 287639']);
		expect(asha.groups[4]?.rows[0]?.note).toBe('Asha’s half');
	});

	it('MA-217 AC1: in rupees each record keeps its own currency first, and every total is at £1 = ₹112.50', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'INR');
		expect(amount(p.summary.hero.total)).toBe('INR 77815563');
		expect(p.summary.hero.parts.map((s) => amount(s.fig))).toEqual(['INR 4229530', 'INR 2662908', 'INR 70923125']);
		const home = p.groups[0]?.rows[0];
		expect([amount(home?.fig), amount(home?.alt)]).toEqual(['GBP 415000', 'INR 46687500']);
		expect(p.groups.map((g) => amount(g.total))).toEqual([
			'INR 57687500',
			'INR 13235625',
			'INR 3431668',
			'INR 2662908',
			'INR 797862'
		]);
	});

	it('MA-217 AC1: three prices a close behind are valued at Thursday’s close and labelled', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP', undefined, true);
		expect(amount(p.summary.hero.total)).toBe('GBP 691699');
		expect(amount(group(p, 'investments')?.total)).toBe('GBP 30509');
		const rows = group(p, 'investments')?.rows.slice(3);
		expect(rows?.map((r) => [amount(r.fig), r.chip?.text])).toEqual([
			['GBP 507', 'Thu 22 Oct close'],
			['GBP 311', 'Thu 22 Oct close'],
			['GBP 191', 'Thu 22 Oct close']
		]);
		expect(p.summary.whose?.members.map((m) => amount(m.fig))).toEqual(['GBP 385445', 'GBP 306254']);
		expect(p.summary.stale?.title).toBe('Three prices are a close behind');
	});

	it('MA-217 AC1: with no records the page says so, and names the admin to a member', () => {
		const p = buildAssets(new StubHousehold({ empty: true, me: 'asha' }), HOUSEHOLD, 'GBP');
		expect(p.empty).toBe(true);
		expect(p.head).toBe('No assets yet · Illustrative figures');
		expect([p.admin, p.adminName]).toEqual([false, 'Arun']);
	});
});
