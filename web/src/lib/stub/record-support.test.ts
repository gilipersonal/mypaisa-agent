import { describe, expect, it } from 'vitest';
import { stubRates } from './rates.ts';
import {
	buildAssets,
	jointShare,
	maturesOf,
	shareNoun,
	shareWord,
	SHOW_NARROW,
	SHOW_WIDE,
	viewShare,
	whoseSplit
} from './assets.ts';
import { at, scaleLabel, up } from './charts.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold, type StubAsset } from './household.ts';
import { V5, adminOf, expectAt, nonAdmins } from './oracle.ts';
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
	viewWords
} from './record-parts.ts';
import { HOUSEHOLD } from './sums.ts';

const at9 = new Date(SCENES.correction.at);
const ADMIN = adminOf();
const MEMBER = nonAdmins()[0] ?? ADMIN;
const [A, B, C] = V5.members;
const RATE = SCENES.clock.gbp_inr;
const fund = (id: string, value: number): StubAsset => ({
	id,
	kind: 'etf',
	name: `Fund ${id}`,
	account: 'ISA',
	country: 'UK',
	ccy: 'GBP',
	owners: [[ADMIN.id, 100]],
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
		}).toThrow(
			`It was 7.1% here and is 7.25% now, corrected by ${ADMIN.name} on ${dayLabel(SCENES.clock.today)} at 09:52.`
		);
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
		expect([viewWords(h, HOUSEHOLD).own, viewWords(h, ADMIN.id).owe, viewWords(h, MEMBER.id).own]).toEqual([
			'What we own',
			'What I owe',
			`What ${MEMBER.name} owns`
		]);
		expect(adminName(h)).toBe(ADMIN.name);
		expect([grouped(6437.512), grouped(1000000), listWords(['A', 'B'])]).toEqual(['6,437.512', '1,000,000', 'A and B']);
		expect(exact(18.57, 'GBP', '+')).toEqual({ amount: '18.57', currency: 'GBP', pre: '+' });
		expect(besideFig(100, 'GBP', 'GBP', h.rates)).toBeUndefined();
		expect(besideFig(100, 'GBP', 'INR', h.rates)).toEqual({ amount: String(Math.round(100 * RATE)), currency: 'INR' });
		expect([totalIn(10.4, 10.4, 'GBP', h.rates), totalIn(0, 100, 'EUR', h.rates)]).toEqual([10, 117]);
	});

	it('MA-380 AC2: a share is said from the owners’ percentages, so a third reads as a third and no split as half', () => {
		const h = new StubHousehold();
		expect([shareNoun(50), shareNoun(33.34), shareNoun(33.33), shareNoun(25), shareNoun(74.51)]).toEqual([
			'half',
			'third',
			'third',
			'quarter',
			'74.51%'
		]);
		expect([shareWord(50), shareWord(100 / 3), shareWord(60)]).toEqual(['half', 'a third', '60%']);
		expect(whoseSplit(h, [['nobody', 100]])).toBe('Someone’s');
		expect(whoseSplit(h, [[A?.id ?? '', 100]])).toBe(`${A?.name ?? ''}’s`);
		expect(
			whoseSplit(h, [
				[A?.id ?? '', 50],
				[B?.id ?? '', 50]
			])
		).toBe(`${A?.name ?? ''} and ${B?.name ?? ''}, half each`);
		expect(
			whoseSplit(h, [
				[A?.id ?? '', 33.34],
				[B?.id ?? '', 33.33],
				[C?.id ?? '', 33.33]
			])
		).toBe(`${A?.name ?? ''}, ${B?.name ?? ''} and ${C?.name ?? ''}, a third each`);
		const split: [string, number][] = [
			[A?.id ?? '', 70],
			[B?.id ?? '', 30]
		];
		expect(whoseSplit(h, split)).toBe(`${A?.name ?? ''} 70% and ${B?.name ?? ''} 30%`);
		expect([viewShare(h, h.me, split), viewShare(h, B?.id ?? '', split)]).toEqual([
			'Your 70%',
			`${B?.name ?? ''}’s 30%`
		]);
		const halves = { owners: split.map(([id]) => [id, 50] as const) };
		expect([
			jointShare(h, h.me, [halves]),
			jointShare(h, B?.id ?? '', [halves, { owners: split }]),
			jointShare(h, C?.id ?? '', [halves])
		]).toEqual(['your half', `${B?.name ?? ''}’s share of each`, '']);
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
		const h = new StubHousehold();
		const p = buildAssets(h, HOUSEHOLD, 'USD');
		const usd = SCENES.clock.usd_per_gbp;
		expect(p.summary.hero.total).toEqual({
			amount: String(Math.round(expectAt('start').own_gbp * usd)),
			currency: 'USD'
		});
		expect(p.summary.hero.line).toBe(
			`UK and India, in dollars at £1 = $${String(usd)} (ECB, ${dayLabel(SCENES.clock.rate_day)})`
		);
		expect(buildAssets(h, ADMIN.id, 'USD').summary.hero.total.currency).toBe('USD');
		expect(stubRates(SCENES.clock).perPound.USD).toBe(String(usd));
	});

	it('MA-381 AC2: an opened kind shows its eight largest (five on a phone), then the rest in one line that adds up', () => {
		const h = new StubHousehold({ empty: true });
		for (let i = 1; i <= 10; i++) h.add(fund(`f${String(i)}`, i * 10), at9, 'confirmed in the chat');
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
		const ukLater = h.assets.filter((a) => a.country === 'UK' && maturesOf(a, h.today) === 'later');
		expect(ukLater.every((a) => a.unlocks_at !== undefined)).toBe(true);
		expect([later.summary.hero.under, later.matching]).toEqual([
			'UK · matures or unlocks after 5 years',
			`${String(ukLater.length)} of ${String(h.assets.length)} records`
		]);
		expect(later.summary.hero.line).toBe(
			`In pounds at £1 = ₹${RATE.toFixed(2)} (ECB, ${dayLabel(SCENES.clock.rate_day)})`
		);
		expect(later.summary.hero.parts.map((s) => s.note)).toEqual(['none', 'none', `all ${String(ukLater.length)}`]);
		const none = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'property', country: 'all', matures: 'none' });
		expect(none.summary.hero.under).toBe('Property · nothing matures or unlocks');
		expect(none.summary.hero.parts.slice(0, 2).map((s) => s.note)).toEqual(['none', 'none']);
		const year = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'pensions', country: 'all', matures: 'year' });
		expect(year.noMatch).toEqual({
			line: 'No record is both Pensions and maturing within a year.',
			text: 'Kind is Pensions and Matures is Within a year. The filters only change the view; nothing here changes a record.'
		});
		const cash = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'cash', country: 'all', matures: 'later' });
		expect(cash.noMatch?.line).toBe('No record is both Cash and maturing or unlocking after 5 years.');
	});

	it('MA-217 AC1: a household in one country says so, and a joint record alone is at its member’s share', () => {
		const h = new StubHousehold({ empty: true });
		h.add(
			{
				...fund('pot', 181),
				kind: 'cash',
				name: 'Monzo pot',
				owners: [
					[ADMIN.id, 50],
					[MEMBER.id, 50]
				]
			},
			at9,
			'x'
		);
		const p = buildAssets(h, ADMIN.id, 'GBP');
		expect(p.head).toBe('Me · 1 asset in the UK · Illustrative figures');
		expect(p.summary.whose?.foot).toBe(
			'A joint record counts at this member’s share: the Monzo pot is half theirs. The household’s view shows them whole.'
		);
		expect(p.summary.hero.line.endsWith('. Joint records at your half.')).toBe(true);
		expect(p.summary.hero.parts[2]?.note).toBe('0 records');
		const india = new StubHousehold({ empty: true });
		india.add({ ...fund('nre', 1000), country: 'IN', ccy: 'INR' }, at9, 'x');
		expect(buildAssets(india, HOUSEHOLD, 'GBP').head).toBe('1 asset in India · Illustrative figures');
		expect(buildAssets(india, HOUSEHOLD, 'GBP').menus[2]?.options[3]?.sub).toBe('nothing yet');
	});
});
