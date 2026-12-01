import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildDebts, buildDebtSheet, loanOf } from './debts.ts';
import { StubHousehold, type StubDebt } from './household.ts';
import { correctRecord } from './record-correct.ts';
import { HOUSEHOLD } from './sums.ts';

/** The record with this id, which the figure set holds. */
function one<T extends { id: string }>(list: readonly T[], id: string): T {
	const found = list.find((r) => r.id === id);
	if (!found) throw new Error(`the figure set holds ${id}`);
	return found;
}

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K, n = 0) =>
	s.sections.filter((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind)[n];
const at = new Date(2026, 9, 26, 9, 52);
const debt = (h: StubHousehold, id: string): StubDebt => one(h.debts, id);

describe('every debt’s sheet', () => {
	it('MA-214 AC2: each sheet shows the balance in its own currency, and the head’s beside it only when they differ', () => {
		const h = new StubHousehold();
		for (const d of h.debts) {
			for (const head of ['GBP', 'INR', 'USD', 'EUR'] as const) {
				const s = buildDebtSheet(h, d.id, head);
				expect([s.kind, s.value.currency, s.alt === undefined]).toEqual(['debt', d.ccy, d.ccy === head]);
				expect(s.valueNote).toBe(d.kind === 'credit_card' ? 'owed today' : 'left to pay');
			}
		}
	});

	it('MA-214 AC2: in pounds a rupee loan’s EMI and interest left carry their pounds; in rupees they do not', () => {
		const inr = buildDebtSheet(new StubHousehold(), 'hdfc', 'INR');
		expect(
			section(inr, 'stats')
				?.stats.map((x) => x.note)
				.slice(0, 4)
		).toEqual(['on the 5th · not autopay', 'a year', 'the 180th EMI, Fri 5 Jul 2030', 'at 8.5%']);
	});

	it('MA-214 AC2: the car loan’s chart is paid down against the schedule ahead; the mortgage’s against its plan', () => {
		const h = new StubHousehold();
		const car = section(buildDebtSheet(h, 'car', 'GBP'), 'chart')?.chart;
		expect(car?.legend.map((l) => l.text)).toEqual(['Paid down', 'The schedule ahead']);
		expect(car?.xs.map((x) => x.label)).toEqual(['Mar 2025', '2026', '2027', '2028', 'Feb 2029']);
		const mortgage = section(buildDebtSheet(h, 'mortgage', 'GBP'), 'chart')?.chart;
		expect(mortgage?.legend.map((l) => l.text)).toEqual([
			'Balance, as paid, with the £5,000 overpaid in Mar 2024',
			'The original plan, to Jun 2046'
		]);
		expect(mortgage?.ys.map((y) => y.label)).toEqual(['£100k', '£200k']);
		expect(section(buildDebtSheet(h, 'mortgage', 'GBP'), 'files')?.empty).toBe(
			'No files yet. A mortgage statement sent in the chat is kept with this record, and opens from here.'
		);
		expect(section(buildDebtSheet(h, 'car', 'GBP'), 'files')?.empty).toBe(
			'No files yet. A loan statement sent in the chat is kept with this record, and opens from here.'
		);
	});

	it('MA-214 AC3: a loan’s rate corrected is saved with its audit line, and the schedule follows it', () => {
		const h = new StubHousehold();
		const before = loanOf(h, debt(h, 'car')).interestLeft;
		correctRecord(h, { recordId: 'car', field: 'rate', value: '5.9', seen: '6.9' }, at);
		const s = buildDebtSheet(h, 'car', 'GBP');
		expect(s.saved?.text).toBe(
			'Corrected in place by Arun, Mon 26 Oct, 09:52: 6.9% → 5.9%. The end date and the interest left follow, the engine’s figures. Written as a correction with its audit row (via inline edit).'
		);
		expect(s.saved?.section).toBe(1);
		expect(section(s, 'stats')?.aside).toBe('after the correction');
		expect(loanOf(h, debt(h, 'car')).interestLeft).toBeLessThan(before);
	});

	it('MA-214 AC2: a card with a balance says what is owed, and a card with no statement yet says only that', () => {
		const h = new StubHousehold();
		const card = debt(h, 'card');
		h.setDebt({ ...card, balance: 300 });
		const s = buildDebtSheet(h, 'card', 'GBP');
		expect([s.sub, s.chips.map((c) => c.text)]).toEqual([
			'Owed today · next statement Sun 1 Nov',
			['Next statement Sun 1 Nov']
		]);
		expect(section(s, 'stats')?.stats.find((x) => x.id === 'paid')).toMatchObject({ note: 'not yet' });
		const page = buildDebts(h, HOUSEHOLD, 'GBP');
		expect(page.groups[1]?.rows[0]?.note).toBe('Arun · £300 on the statement · next statement Sun 1 Nov');
		expect([page.summary.card?.lead, page.summary.card?.text]).toEqual(['Owed today.', '£300 is on the statement.']);
		expect(page.summary.hero.line).toBe('After each loan’s last payment. Rupees in pounds at £1 = ₹112.50.');
	});
});

describe('the Debts page in other views', () => {
	it('MA-214 AC1: in euros the totals are the pound totals converted, and the run-off is in euros', () => {
		const p = buildDebts(new StubHousehold(), HOUSEHOLD, 'EUR');
		expect(amount(p.summary.hero.total)).toBe('EUR 288689');
		expect(p.summary.runoff.legend[0]?.text).toBe('What we owe, from each loan’s schedule, in euros');
		expect(p.summary.hero.line).toContain('Rupees in euros at £1 = ₹112.50.');
	});

	it('MA-214 AC1: Asha’s view has only the mortgage, at her half, and no dots for loans that are not hers', () => {
		const p = buildDebts(new StubHousehold(), 'asha', 'GBP');
		expect(p.groups.map((g) => g.label)).toEqual(['Loans · 1']);
		expect(p.groups[0]?.rows[0]?.note).toBe('Asha’s half · £728 a month · ends Oct 2045');
		expect(p.comingUp.map((r) => [r.note, amount(r.fig)])).toEqual([
			['autopay, assumed paid after a grace period, at this half', 'GBP 728']
		]);
		expect(p.summary.hero.line).toBe('After the mortgage’s last payment, at her half. No other debt is hers.');
		expect(p.summary.runoff.dots).toEqual([]);
		expect(p.summary.runoff.legend).toHaveLength(1);
		expect(p.summary.joint?.text).toBe(
			'The mortgage is Arun’s and Asha’s, half each: £224,353 is left in all, and Asha’s half is £112,177 of it. The household’s view shows it whole.'
		);
		expect(p.summary.card).toBeUndefined();
		expect(p.summary.byMember).toBeUndefined();
	});

	it('MA-214 AC1: a view this household does not know is answered for the household', () => {
		expect(buildDebts(new StubHousehold(), 'nobody', 'GBP').head).toBe(
			'3 loans and a card · Mon 26 Oct · Illustrative figures'
		);
	});

	it('MA-214 AC1: once the car loan is paid off it leaves the list, and the run-off names only HDFC', () => {
		const h = new StubHousehold();
		h.closeDebt('car');
		const p = buildDebts(h, HOUSEHOLD, 'GBP');
		expect(p.head).toBe('2 loans and a card · Mon 26 Oct · Illustrative figures');
		expect(p.summary.runoff.legend[1]?.text).toBe('The HDFC ends, Jul 2030');
		expect(p.summary.hero.parts[0]).toMatchObject({ note: '2 loans' });
	});

	it('MA-214 AC1: with only a card, the hero says nothing is owed and when it is all paid is today', () => {
		const h = new StubHousehold();
		for (const id of ['mortgage', 'hdfc', 'car']) h.closeDebt(id);
		const p = buildDebts(h, HOUSEHOLD, 'GBP');
		expect(p.head).toBe('A card · Mon 26 Oct · Illustrative figures');
		expect(p.summary.hero.parts.map((s) => [amount(s.fig) ?? s.text, s.note])).toEqual([
			['GBP 0', '0 loans'],
			['GBP 0', 'at today’s rates'],
			['Today', 'nothing is owed']
		]);
		expect(p.comingUp.map((r) => r.title)).toEqual(['Fri 20 Nov · Barclaycard bill']);
	});
});
