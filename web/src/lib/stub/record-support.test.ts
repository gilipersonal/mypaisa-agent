import { describe, expect, it } from 'vitest';
import { stubRates } from './rates.ts';
import { buildAssets, SHOW_NARROW, SHOW_WIDE, maturesOf } from './assets.ts';
import { at, scaleLabel, up } from './charts.ts';
import { StubHousehold, type StubAsset } from './household.ts';
import { quarters, schedule, xirr } from './loans.ts';
import { correctRecord, fieldValue } from './record-correct.ts';
import {
	adminName,
	besideFig,
	exact,
	grouped,
	kindWord,
	leadOf,
	listWords,
	nameOf,
	totalIn,
	viewWords,
	whoseWords
} from './record-parts.ts';
import { HOUSEHOLD } from './sums.ts';

const at9 = new Date(2026, 9, 26, 9, 52);
const fund = (id: string, value: number): StubAsset => ({
	id,
	kind: 'etf',
	name: `Fund ${id}`,
	account: 'ISA',
	country: 'UK',
	ccy: 'GBP',
	owners: [['arun', 100]],
	value,
	liquidity: 'liquid'
});

describe('a correction refused, with its reason', () => {
	it('MA-217 AC3: each kind of figure refuses a value it cannot take, in the field’s own words', () => {
		const h = new StubHousehold();
		const refuse = (recordId: string, field: string, value: string, seen: string) => () => {
			correctRecord(h, { recordId, field, value, seen }, at9);
		};
		expect(refuse('sbi_fd', 'rate', '101', '7.1')).toThrow('Type a rate from 0 to 100, with up to two decimals: 4.8');
		expect(refuse('sbi_fd', 'opened', '31 Feb 2026', '2026-03-10')).toThrow('Type a day as it is written: 12 Mar 2026');
		expect(refuse('robotics', 'units', '1.23456', '24.0506')).toThrow(
			'Type a number above nothing, with up to four decimals: 24.0506'
		);
		expect(refuse('nowhere', 'value', '1', '1')).toThrow('this figure cannot be corrected here.');
		expect(refuse('home', 'colour', '1', '1')).toThrow('this figure cannot be corrected here.');
		expect(refuse('pot', 'rate', '1', '1')).toThrow('this figure cannot be corrected here.');
		expect(h.recordCorrections).toEqual([]);
	});

	it('MA-217 AC3: a figure that moved since the screen showed it is named as it now is, in its own form', () => {
		const h = new StubHousehold();
		correctRecord(h, { recordId: 'sbi_fd', field: 'rate', value: '7.25', seen: '7.1' }, at9);
		expect(() => {
			correctRecord(h, { recordId: 'sbi_fd', field: 'rate', value: '7.5', seen: '7.1' }, at9);
		}).toThrow('It was 7.1% here and is 7.25% now, corrected by Arun on Mon 26 Oct at 09:52.');
		const fresh = new StubHousehold();
		expect(() => {
			correctRecord(fresh, { recordId: 'sbi_fd', field: 'opened', value: '12 Mar 2026', seen: '2026-03-11' }, at9);
		}).toThrow('It was Wed 11 Mar 2026 here and is Tue 10 Mar 2026 now. Check the new figure');
	});

	it('MA-217 AC3: what each figure is as it stands, and a holding priced by its price when it has no units of record', () => {
		const h = new StubHousehold();
		const fd = h.assets.find((a) => a.id === 'sbi_fd');
		const card = h.debts.find((d) => d.id === 'card');
		const infosys = h.assets.find((a) => a.id === 'infosys');
		if (!fd || !card || !infosys) throw new Error('the figure set has these records');
		expect([
			fieldValue(fd, 'principal'),
			fieldValue(fd, 'opened'),
			fieldValue(fd, 'bought'),
			fieldValue(card, 'value')
		]).toEqual(['500000', '2026-03-10', undefined, undefined]);
		expect([fieldValue(card, 'rate'), fieldValue(card, 'principal'), fieldValue(fd, 'other')]).toEqual([
			undefined,
			undefined,
			undefined
		]);
		expect(fieldValue(h.assets.find((a) => a.id === 'robotics') ?? fd, 'units')).toBe('24.0506');
		correctRecord(h, { recordId: 'infosys', field: 'units', value: '130', seen: '120' }, at9);
		expect(h.assets.find((a) => a.id === 'infosys')?.value).toBe(192465);
	});
});

describe('the words and sums the sheets share', () => {
	it('MA-217: names, kinds, whose and views as the board writes them', () => {
		const h = new StubHousehold();
		expect([leadOf('new', 'Gold sovereigns'), leadOf('home', 'x')]).toEqual(['GO', 'HM']);
		expect([kindWord('premium_bond'), kindWord('etf')]).toEqual(['Premium bond', 'ETF']);
		expect(nameOf({ id: 'hdfc', name: 'Home loan · HDFC (Pune flat)' })).toBe('Home loan · HDFC');
		expect(whoseWords(h, [['nobody', 100]])).toBe('Someone’s');
		expect(
			whoseWords(h, [
				['arun', 70],
				['asha', 30]
			])
		).toBe('Arun and Asha');
		expect([viewWords(h, HOUSEHOLD).own, viewWords(h, 'arun').owe, viewWords(h, 'asha').half]).toEqual([
			'What we own',
			'What I owe',
			'her half'
		]);
		expect(adminName(h)).toBe('Arun');
		expect([grouped(6437.512), grouped(1000000), listWords(['A', 'B'])]).toEqual(['6,437.512', '1,000,000', 'A and B']);
		expect(exact(18.57, 'GBP', '+')).toEqual({ amount: '18.57', currency: 'GBP', pre: '+' });
		expect(besideFig(100, 'GBP', 'GBP', h.rates)).toBeUndefined();
		expect(besideFig(100, 'GBP', 'INR', h.rates)).toEqual({ amount: '11250', currency: 'INR' });
		expect([totalIn(10.4, 10.4, 'GBP', h.rates), totalIn(0, 100, 'EUR', h.rates)]).toEqual([10, 117]);
	});

	it('MA-217 AC2: a chart’s scale is written in lakh, crore, thousands and millions', () => {
		expect([scaleLabel(10_000_000, 'INR'), scaleLabel(550_000, 'INR'), scaleLabel(50_000, 'INR')]).toEqual([
			'₹1 crore',
			'₹5.5 lakh',
			'₹50k'
		]);
		expect([scaleLabel(2_000_000, 'GBP'), scaleLabel(400_000, 'USD')]).toEqual(['£2m', '$400k']);
		const flat = { from: '2026-01-01', to: '2026-01-01', min: 5, max: 5 };
		expect([at(flat, '2026-06-01'), up(flat, 9)]).toEqual([0, 0]);
		expect(at({ from: '2026-01', to: '2027-01', min: 0, max: 1 }, '2026-07')).toBeCloseTo(0.5, 1);
	});

	it('MA-217 AC2: XIRR falls back to bisection where Newton’s step would leave the range; a lump paid shortens a loan', () => {
		const lost = xirr([
			{ day: '2025-01-01', amount: -100 },
			{ day: '2026-01-01', amount: 2 }
		]);
		// Newton's first step from 8% lands far below -99%; bisection brings it back to the root, -98% a year.
		expect(lost.rate).toBeCloseTo(-0.98, 3);
		expect(lost.steps.length).toBeGreaterThan(2);
		const lump = schedule(1000, 0.12, 100, '2026-01', new Map([['2026-02', 500]]));
		expect(lump.length).toBeLessThan(schedule(1000, 0.12, 100, '2026-01').length);
		expect(lump[1]?.principal).toBeGreaterThan(500);
		expect(quarters(100, 0.04, '2026-01-10', '2026-01-10')).toEqual([]);
	});
});

describe('the Assets page in other views', () => {
	it('MA-217 AC1: in dollars every total is the pound total at the day’s rate', () => {
		const p = buildAssets(new StubHousehold(), HOUSEHOLD, 'USD');
		expect(p.summary.hero.total).toEqual({ amount: '892702', currency: 'USD' });
		expect(p.summary.hero.line).toBe('UK and India, in dollars at £1 = $1.30 (ECB, Fri 23 Oct)');
		expect(buildAssets(new StubHousehold(), 'arun', 'USD').summary.hero.total.currency).toBe('USD');
		expect(stubRates(112.5).perPound.USD).toBe('1.30');
	});

	it('MA-381 AC2: an opened kind shows its eight largest (five on a phone), then the rest in one line that adds up', () => {
		const h = new StubHousehold();
		for (let i = 1; i <= 4; i++) h.add(fund(`f${String(i)}`, i * 10), at9, 'confirmed in the chat');
		const folded = buildAssets(h, HOUSEHOLD, 'GBP').groups.find((g) => g.id === 'investments');
		expect([folded?.rows.length, folded?.count, folded?.rest?.wide?.label, folded?.rest?.narrow?.label]).toEqual([
			10,
			10,
			'The other 2 investments',
			'The other 5 investments'
		]);
		// The two smallest are the funds of £10 and £20: what the rest line says they hold.
		expect(folded?.rest?.wide?.total).toEqual({ amount: '30', currency: 'GBP' });
		expect([SHOW_WIDE, SHOW_NARROW, folded?.all?.label, folded?.all?.href]).toEqual([
			8,
			5,
			'Show all 10 investments',
			'/assets/kind/investments'
		]);
	});

	it('MA-217 AC1: each Matures choice, and a single filter that leaves nothing, in words', () => {
		const h = new StubHousehold();
		const fd = h.assets.find((a) => a.id === 'sbi_fd');
		const pension = h.assets.find((a) => a.id === 'pension_arun');
		const late = fd ? { ...fd, matures: '2035-01-01' } : undefined;
		expect([late && maturesOf(late, h.today), pension && maturesOf(pension, h.today)]).toEqual(['later', 'later']);
		const later = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'all', country: 'UK', matures: 'later' });
		expect([later.summary.hero.under, later.matching]).toEqual([
			'UK · matures or unlocks after 5 years',
			'2 of 16 records'
		]);
		expect(later.summary.hero.line).toBe('In pounds at £1 = ₹112.50 (ECB, Fri 23 Oct)');
		expect(later.summary.hero.parts.map((s) => s.note)).toEqual(['none', 'none', 'all 2']);
		const none = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'property', country: 'all', matures: 'none' });
		expect(none.summary.hero.under).toBe('Property · nothing matures or unlocks');
		expect(none.summary.hero.parts.map((s) => s.note)).toEqual(['none', 'none', 'all 2']);
		const year = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'all', country: 'IN', matures: 'year' });
		expect(year.noMatch).toEqual({
			line: 'No record is both held in India and maturing within a year.',
			text: 'Country is India and Matures is Within a year. The filters only change the view; nothing here changes a record.'
		});
		const pensions = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'pensions', country: 'IN', matures: 'any' });
		expect(pensions.noMatch?.line).toBe('No record is both Pensions and held in India.');
		const uk = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'all', country: 'UK', matures: 'none' });
		expect(uk.summary.hero.parts.map((s) => s.note)).toEqual(['5 records', 'none', '1 record']);
	});

	it('MA-217 AC1: a household in one country says so, and a joint record alone is “is half each”', () => {
		const h = new StubHousehold({ empty: true });
		h.add(
			{
				...fund('pot', 181),
				kind: 'cash',
				name: 'Monzo pot',
				owners: [
					['arun', 50],
					['asha', 50]
				]
			},
			at9,
			'x'
		);
		const p = buildAssets(h, 'arun', 'GBP');
		expect(p.head).toBe('Me · 1 asset in the UK · Illustrative figures');
		expect(p.summary.whose?.foot).toBe(
			'A joint record counts at this member’s share: the Monzo pot is half each. The household’s view shows them whole.'
		);
		expect(p.summary.hero.parts[2]?.note).toBe('0 records');
		const india = new StubHousehold({ empty: true });
		india.add({ ...fund('nre', 1000), country: 'IN', ccy: 'INR' }, at9, 'x');
		expect(buildAssets(india, HOUSEHOLD, 'GBP').head).toBe('1 asset in India · Illustrative figures');
		expect(buildAssets(india, HOUSEHOLD, 'GBP').menus[2]?.options[3]?.sub).toBe('nothing yet');
	});
});
