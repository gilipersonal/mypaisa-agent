import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { buildAssets } from './assets.ts';
import { buildDebts, buildDebtSheet } from './debts.ts';
import { StubHousehold, type StubAsset, type StubDebt } from './household.ts';
import { HOUSEHOLD } from './sums.ts';

/** A household of records shaped unlike the figure set's: the pages must say what they hold, and no more. */
class Shapes extends StubHousehold {
	readonly #a: StubAsset[];
	readonly #d: StubDebt[];
	constructor(assets: StubAsset[], debts: StubDebt[], me?: string) {
		super(me ? { me } : {});
		this.#a = assets;
		this.#d = debts;
	}
	override get assets(): readonly StubAsset[] {
		return this.#a;
	}
	override get debts(): readonly StubDebt[] {
		return this.#d;
	}
}

/** The record with this id, which the figure set holds. */
function one<T extends { id: string }>(list: readonly T[], id: string): T {
	const found = list.find((r) => r.id === id);
	if (!found) throw new Error(`the figure set holds ${id}`);
	return found;
}

/** A copy of a record without the fields named: terms the record does not hold. */
function without<T extends object>(record: T, ...keys: (keyof T)[]): T {
	const names = new Set<PropertyKey>(keys);
	return Object.fromEntries(Object.entries(record).filter(([k]) => !names.has(k))) as T;
}

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K, n = 0) =>
	s.sections.filter((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind)[n];
const stats = (s: RecordSheet, n = 0) =>
	section(s, 'stats', n)?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note]);
const real = new StubHousehold();
const asset = (id: string): StubAsset => one(real.assets, id);
const debt = (id: string): StubDebt => one(real.debts, id);

const loan = (over: Partial<StubDebt> & { id: string }): StubDebt => ({
	kind: 'personal_loan',
	name: 'Personal loan · Lender',
	country: 'UK',
	ccy: 'GBP',
	owners: [['asha', 100]],
	principal: 12000,
	rate: 0.06,
	term_months: 24,
	first_payment: '2026-03-02',
	payment_day: 2,
	payment: 531.85,
	payments_made: 8,
	balance: 8000,
	ends: '2028-02-02',
	autopay: true,
	...over
});

describe('loans and cards shaped unlike the figure set’s', () => {
	it('MA-214 AC2: a loan paid on the 2nd, the 3rd or the 11th says so, and one with no payment of record is listed without one', () => {
		const h = new Shapes(
			[],
			[
				loan({ id: 'two' }),
				loan({ id: 'three', payment_day: 3, first_payment: '2026-03-03' }),
				loan({ id: 'eleven', payment_day: 11, first_payment: '2026-03-11', autopay: false }),
				without(loan({ id: 'none', payment_day: 30 }), 'payment', 'ends')
			]
		);
		const notes = (id: string) => section(buildDebtSheet(h, id, 'GBP'), 'stats')?.stats[0]?.note;
		expect([notes('two'), notes('three'), notes('eleven')]).toEqual([
			'on the 2nd · autopay',
			'on the 3rd · autopay',
			'on the 11th · not autopay'
		]);
		const page = buildDebts(h, HOUSEHOLD, 'GBP');
		expect(page.groups[0]?.rows.find((r) => r.id === 'none')?.note).toBe('Asha');
		expect(page.comingUp.map((r) => r.id)).toEqual(['two', 'three', 'eleven']);
		expect(page.comingUp[2]?.note).toBe('MyPaisa asks Asha: was November’s EMI paid?');
	});

	it('MA-214 AC1: a joint loan that is not a mortgage reads as “the loan” in a member’s view and By member', () => {
		const joint = loan({
			id: 'joint',
			owners: [
				['arun', 50],
				['asha', 50]
			]
		});
		const mine = buildDebts(new Shapes([], [joint], 'asha'), 'asha', 'GBP');
		expect(mine.summary.joint?.title).toBe('The joint loan');
		expect(mine.summary.hero.line).toBe('After the loan’s last payment, at your half. No other debt is yours.');
		const hers = buildDebts(new Shapes([], [joint]), 'asha', 'GBP');
		expect(hers.summary.hero.line).toBe('After the loan’s last payment, at her half. No other debt is hers.');
		const house = buildDebts(new Shapes([], [joint, loan({ id: 'own', owners: [['arun', 100]] })]), HOUSEHOLD, 'GBP');
		expect(house.summary.byMember?.note).toBe(
			'Arun’s are his Personal loan · Lender and half the loan; Asha’s are her half of the loan. Each figure is rounded so the two members add to the household.'
		);
		expect(house.summary.hero.parts[2]?.note).toBe('the Personal loan · Lender ends');
	});

	it('MA-214 AC2: cards with no statement on record, two of them, and nothing to say about either', () => {
		const card = (id: string): StubDebt => ({
			id,
			kind: 'credit_card',
			name: `Card ${id}`,
			country: 'UK',
			ccy: 'GBP',
			owners: [['arun', 100]],
			balance: 0,
			autopay: false
		});
		const h = new Shapes([], [card('a'), card('b')]);
		const p = buildDebts(h, HOUSEHOLD, 'GBP');
		expect(p.head).toBe('2 cards · Mon 26 Oct · Illustrative figures');
		expect(p.comingUp).toEqual([]);
		expect([p.summary.card?.rows, p.summary.card?.text]).toEqual([[], '£0 is on the statement.']);
		const s = buildDebtSheet(h, 'a', 'GBP');
		expect([s.sub, s.chips.map((c) => c.text), section(s, 'stats')?.stats]).toEqual([
			'Clear today',
			['Paid in full'],
			[]
		]);
		expect(p.groups[0]?.rows[0]?.note).toBe('Arun · paid in full');
	});

	it('MA-214 AC2: the HDFC loan with no savings or deposit to put in has no what-ifs to offer from them', () => {
		const s = buildDebtSheet(new Shapes([], [debt('hdfc')]), 'hdfc', 'GBP');
		expect(section(s, 'whatifs')?.rows).toEqual([]);
	});
});

describe('assets shaped unlike the figure set’s', () => {
	it('MA-217 AC2: a property with no price paid, no mortgage, a third share and no valuation due', () => {
		const flat: StubAsset = without(
			{
				...asset('home'),
				id: 'flat',
				name: 'Flat, Leeds',
				ccy: 'USD',
				owners: [
					['arun', 70],
					['asha', 30]
				]
			},
			'bought',
			'valued',
			'valuation_due'
		);
		const h = new Shapes([flat], []);
		const s = buildAssetSheet(h, 'flat', 'GBP');
		expect([s.chips.map((c) => c.text), s.valueEdit?.lead]).toEqual([['Locked'], '$']);
		expect(stats(s)).toEqual([
			['Bought', 'USD 415000', 'Mon 26 Oct 2026'],
			['Gain on paper', 'USD 0', '▲ 0.0% on the price'],
			['Mortgage on it', 'USD 0', 'none on record'],
			['Equity', 'USD 415000', 'value less the mortgage'],
			['Last valued', 'Mon 26 Oct', 'the one valuation on record']
		]);
		expect(section(s, 'events')?.rows.map((r) => r.title)).toEqual([
			'Valuation · Mon 26 Oct 2026',
			'Bought · Mon 26 Oct 2026'
		]);
		expect(buildAssetSheet(new Shapes([{ ...flat, ccy: 'EUR' }], []), 'flat', 'GBP').valueEdit?.lead).toBe('€');
	});

	it('MA-217 AC2: a deposit in pounds before its first quarter, and one past its fifth, and one that has matured', () => {
		const fd = asset('sbi_fd');
		const fresh = without(
			{ ...fd, id: 'fresh', ccy: 'GBP' as const, opened: '2026-10-01', matures: '2027-10-01' },
			'compounding'
		);
		const old = { ...fd, id: 'old', opened: '2025-01-10', matures: '2028-01-10' };
		const done = { ...fd, id: 'done', opened: '2023-01-10', matures: '2026-01-10' };
		const h = new Shapes([fresh, old, done], []);
		const f = buildAssetSheet(h, 'fresh', 'GBP');
		expect(f.line).toBe('£500,000 at 7.1%, compounded each quarter since Thu 1 Oct 2026.');
		expect(section(f, 'events')?.rows.map((r) => r.title)).toEqual(['Opened · Thu 1 Oct 2026']);
		expect(section(f, 'stats', 1)?.stats[0]?.edit?.lead).toBe('£');
		expect(section(f, 'stats', 1)?.stats[1]?.note).toBe('a year, compounded quarterly');
		const o = buildAssetSheet(h, 'old', 'GBP');
		// Seven quarters added: the fifth and later are "a quarter", the first four are named.
		expect(
			section(o, 'events')
				?.rows.slice(2, 4)
				.map((r) => r.note)
		).toEqual(['a quarter', 'fourth quarter']);
		expect(section(buildAssetSheet(h, 'done', 'GBP'), 'events')?.foot).toBeUndefined();
	});

	it('MA-217 AC2: a pension whose holder’s birth year is not on record, and holdings held jointly, with no account, at a NAV', () => {
		const pension = { ...asset('sipp_asha'), id: 'p2', owners: [['nobody', 100]] as const };
		const held: StubAsset = without(
			{
				...asset('balanced'),
				id: 'units',
				owners: [
					['arun', 50],
					['asha', 50]
				],
				units: 10,
				nav: 2.5
			},
			'account'
		);
		const h = new Shapes([pension, held], []);
		expect(stats(buildAssetSheet(h, 'p2', 'GBP'))?.[0]).toEqual(['Unlocks', 'At 57', 'at the age the scheme sets']);
		const u = buildAssetSheet(h, 'units', 'GBP');
		expect(stats(u)?.map((x) => x[2])).toEqual(['in the account', 'the Fri 23 Oct close', 'shared']);
		expect(stats(u)?.[1]?.[1]).toBe('GBP 2.50');
	});

	it('MA-217 AC2: a policy with no premium date, and a dated record with no rate or payout, in Maturing next', () => {
		const policy = without({ ...asset('lic'), id: 'pol' }, 'premium_due');
		const bond: StubAsset = {
			id: 'bond',
			kind: 'bond',
			name: 'Bond',
			country: 'UK',
			ccy: 'GBP',
			owners: [['asha', 100]],
			value: 500,
			liquidity: 'locked until 1 Jun 2027',
			matures: '2027-06-01'
		};
		const h = new Shapes([policy, bond], []);
		expect(stats(buildAssetSheet(h, 'pol', 'GBP'))?.[1]).toEqual(['Premium', 'INR 42000', 'each year']);
		const p = buildAssets(h, HOUSEHOLD, 'GBP');
		expect(p.summary.maturing.rows.find((r) => r.id === 'bond')).toMatchObject({
			icon: 'calendar',
			note: 'Tue 1 Jun · Asha',
			subText: 'today'
		});
	});

	it('MA-217 AC1: a record of Asha’s with nothing else to say reads “Asha’s” in her view, and one home is “the home”', () => {
		const cash: StubAsset = { ...asset('nre'), id: 'c', country: 'UK', ccy: 'GBP', owners: [['asha', 100]] };
		const home = { ...asset('home'), id: 'h1' };
		const h = new Shapes([cash, home], [], 'arun');
		expect(buildAssets(h, 'asha', 'GBP').groups.find((g) => g.id === 'cash')?.rows[0]?.note).toBe('Asha’s');
		expect(buildAssets(h, 'asha', 'GBP').summary.whose?.foot).toBe(
			'A joint record counts at this member’s share: the home is half each. The household’s view shows them whole.'
		);
		const uk = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'all', country: 'UK', matures: 'year' });
		expect(uk.noMatch).toEqual({
			line: 'No record is both held in the UK and maturing within a year.',
			text: 'Country is the UK and Matures is Within a year. The filters only change the view; nothing here changes a record.'
		});
		const one = buildAssets(h, HOUSEHOLD, 'GBP', { kind: 'all', country: 'all', matures: 'five' });
		expect(one.noMatch?.line).toBe('No record is maturing in 1 to 5 years.');
	});
});
