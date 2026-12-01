import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildDebts, buildDebtSheet } from './debts.ts';
import { buildOwnOwe } from './home-charts.ts';
import { StubHousehold } from './household.ts';
import { HOUSEHOLD } from './sums.ts';

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K, n = 0) =>
	s.sections.filter((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind)[n];

describe('the Debts page on stub data', () => {
	it('MA-214 AC1: what we owe is £246,743, with each month, the interest left and the day it is all paid', () => {
		const p = buildDebts(new StubHousehold(), HOUSEHOLD, 'GBP');
		expect(p.head).toBe('3 loans and a card · Mon 26 Oct · Illustrative figures');
		expect(amount(p.summary.hero.total)).toBe('GBP 246743');
		expect(p.summary.hero.parts.map((s) => [s.label, amount(s.fig) ?? s.text, s.note])).toEqual([
			['Each month', 'GBP 2153', '3 loans'],
			['Interest left', 'GBP 109376', 'at today’s rates'],
			['Debt-free', 'Oct 2045', 'the mortgage ends']
		]);
		expect(p.summary.hero.line).toBe(
			'After each loan’s last payment; the card is clear. Rupees in pounds at £1 = ₹112.50.'
		);
	});

	it('MA-214 AC1: the list shows each loan with what is repaid and when it ends, and the card at £0', () => {
		const p = buildDebts(new StubHousehold(), HOUSEHOLD, 'GBP');
		expect(p.groups.map((g) => [g.label, amount(g.total)])).toEqual([
			['Loans · 3', 'GBP 246743'],
			['Cards · 1', 'GBP 0']
		]);
		expect(p.groups[0]?.rows.map((r) => [r.name, r.note, r.repaid?.text, amount(r.fig), amount(r.alt)])).toEqual([
			['Mortgage · Nationwide', 'Joint · £1,456 a month · ends Oct 2045', '15% repaid', 'GBP 224353', undefined],
			['Home loan · HDFC', 'Arun · ₹39,390 a month · ends Jul 2030', '62% repaid', 'INR 1513257', 'GBP 13451'],
			['Car loan · Close Brothers', 'Arun · £347 a month · ends Feb 2029', '38% repaid', 'GBP 8939', undefined]
		]);
		expect(p.groups[1]?.rows[0]?.note).toBe('Arun · paid in full · next statement Sun 1 Nov');
		expect(p.comingUp.map((r) => [r.title, r.note, amount(r.fig)])).toEqual([
			['Sun 1 Nov · Mortgage', 'autopay, assumed paid after a grace period', 'GBP 1456'],
			['Thu 5 Nov · HDFC EMI', 'MyPaisa asks Arun: was November’s EMI paid?', 'INR 39390'],
			['Fri 20 Nov · Car loan', 'autopay', 'GBP 347'],
			[
				'Fri 20 Nov · Barclaycard bill',
				'MyPaisa asks: in full, the minimum, or part? The amount comes from the Sun 1 Nov statement',
				undefined
			]
		]);
	});

	it('MA-214 AC1: By member splits what is owed so the two members add to the household, as Home’s ring does', () => {
		const h = new StubHousehold();
		const p = buildDebts(h, HOUSEHOLD, 'GBP');
		expect(p.summary.byMember?.rows.map((r) => [r.label, amount(r.owes), amount(r.month), amount(r.interest)])).toEqual(
			[
				['Arun', 'GBP 134566', 'GBP 1425', 'GBP 56223'],
				['Asha', 'GBP 112177', 'GBP 728', 'GBP 53153'],
				['Household', 'GBP 246743', 'GBP 2153', 'GBP 109376']
			]
		);
		expect(p.summary.byMember?.note).toBe(
			'Arun’s are his car loan, his HDFC loan and half the mortgage; Asha’s are her half of the mortgage. Each figure is rounded so the two members add to the household. Interest left counts the mortgage at 4.39% after its fixed rate ends on Fri 30 Jun 2028, since the lender’s variable rate is not known yet.'
		);
		expect(amount(buildOwnOwe(h, HOUSEHOLD, 'GBP').owe)).toBe(amount(p.summary.hero.total));
		expect(p.summary.runoff.legend.map((l) => l.text)).toEqual([
			'What we owe, from each loan’s schedule, in pounds',
			'The car loan ends, Feb 2029; then HDFC, Jul 2030'
		]);
	});

	it('MA-214 AC1: whose view and rupees', () => {
		const me = buildDebts(new StubHousehold(), 'arun', 'GBP');
		expect(amount(me.summary.hero.total)).toBe('GBP 134567');
		expect(me.groups[0]?.rows[0]?.note).toBe('Your half · £728 a month · ends Oct 2045');
		expect(me.summary.joint?.text).toBe(
			'The mortgage is Arun’s and Asha’s, half each: £224,353 is left in all, and your half is £112,177 of it. The household’s view shows it whole.'
		);
		const asha = buildDebts(new StubHousehold(), 'asha', 'GBP');
		expect(asha.head).toBe('Asha · 1 loan, at her half · Mon 26 Oct · Illustrative figures');
		expect(asha.summary.hero.parts.map((s) => amount(s.fig) ?? s.text)).toEqual(['GBP 728', 'GBP 53154', 'Oct 2045']);
		const inr = buildDebts(new StubHousehold(), HOUSEHOLD, 'INR');
		expect(amount(inr.summary.hero.total)).toBe('INR 27758640');
		expect(inr.summary.hero.parts.map((s) => amount(s.fig) ?? s.text)).toEqual([
			'INR 242228',
			'INR 12304837',
			'Oct 2045'
		]);
	});

	it('MA-214 AC1: with no debts the page says nothing is owed', () => {
		const p = buildDebts(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP');
		expect(p.empty).toBe(true);
		expect(p.head).toBe('No debts on record · Mon 26 Oct · Illustrative figures');
	});
});

describe('a loan’s sheet', () => {
	it('MA-214 AC2: the HDFC loan, its terms worked out from the schedule', () => {
		const s = buildDebtSheet(new StubHousehold(), 'hdfc', 'GBP');
		expect([s.over, s.title, s.sub, amount(s.value), amount(s.alt), s.valueNote]).toEqual([
			'Home loan · India · Arun’s',
			'Home loan · HDFC',
			'On the Pune flat · ends Jul 2030',
			'INR 1513257',
			'GBP 13451',
			'left to pay'
		]);
		expect(s.line).toBe(
			'Of ₹40,00,000 borrowed at 8.5% over 15 years, EMIs from Wed 5 Aug 2015. 135 EMIs paid, no prepayments.'
		);
		expect(s.chips.map((c) => c.text)).toEqual(['On its original plan', 'Ends Jul 2030']);
		expect(section(s, 'stats')?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])).toEqual([
			['EMI', 'INR 39390', 'on the 5th · £350 · not autopay'],
			['Rate', '8.5%', 'a year'],
			['Ends', 'Jul 2030', 'the 180th EMI, Fri 5 Jul 2030'],
			['Interest left', 'INR 259275', 'at 8.5% · £2,305'],
			['Interest paid', 'INR 2830851', 'since Aug 2015'],
			['Repaid', 'INR 2486743', 'of ₹40,00,000']
		]);
		expect(section(s, 'bars')?.stats.map((x) => [x.label, amount(x.fig), x.note])).toEqual([
			['2026, interest', 'INR 139284', 'Nov and Dec from the schedule'],
			['2026, principal', 'INR 333391', '12 EMIs']
		]);
		expect(section(s, 'bars')?.note).toBe(
			'Calendar years, 2015 to 2030: 2015 has five EMIs and 2030 seven, the last on Fri 5 Jul 2030. Early EMIs are mostly interest; from 2022 most of each EMI repays the loan.'
		);
		expect(section(s, 'whatifs')?.rows.map((r) => [r.title, r.note, r.saves])).toEqual([
			[
				'Put in the NRE savings, ₹2,15,000, with November’s EMI',
				'Paid after the Thu 5 Nov EMI, when the balance is ₹14,84,587: ends Dec 2029, 7 months sooner, at the same EMI',
				'Saves ₹71,813 in interest'
			],
			['The same ₹2,15,000, keeping Jul 2030', 'The EMI falls to ₹33,685 instead', 'Saves ₹35,996 in interest'],
			[
				'Put in the SBI FD’s ₹6,17,538 when it matures',
				'Sat 10 Mar 2029: clears the loan, 16 months sooner, with ₹23,689 of the FD left over',
				'Saves ₹36,385 in interest'
			]
		]);
		expect(section(s, 'events')?.rows.map((r) => r.title)).toEqual([
			'Next: Thu 5 Nov',
			'EMI · Mon 5 Oct 2026',
			'EMI · Sat 5 Sep 2026',
			'Borrowed · first EMI Wed 5 Aug 2015'
		]);
	});

	it('MA-214 AC2: the mortgage is 8 months ahead of plan and £5,599 below it after the £5,000 overpaid', () => {
		const s = buildDebtSheet(new StubHousehold(), 'mortgage', 'GBP');
		expect(s.chips.map((c) => c.text)).toEqual(['8 months ahead of plan', 'Ends Oct 2045']);
		expect(s.sub).toBe('On Home, Reading · ends Oct 2045');
		expect(section(s, 'stats')?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])).toEqual([
			['Payment', 'GBP 1456', 'on the 1st · autopay'],
			['Rate', '4.39%', 'fixed until Fri 30 Jun 2028'],
			['Then', 'Variable', 'the lender’s rate, not known yet'],
			['Ends', 'Oct 2045', 'the plan said Jun 2046'],
			['Below plan', 'GBP 5599', 'than the original schedule'],
			['Interest left', 'GBP 106307', 'at 4.39% throughout']
		]);
		expect(section(s, 'events')?.rows.find((r) => r.id === 'overpaid')?.note).toBe(
			'shortened the term by 8 months; saves £8,064 in interest'
		);
	});

	it('MA-214 AC2: the car loan, the card and an address with no record', () => {
		const car = buildDebtSheet(new StubHousehold(), 'car', 'GBP');
		expect(car.line).toBe(
			'Of £14,500 borrowed at 6.9% over 4 years, payments from Thu 20 Mar 2025. 20 payments made, 28 to go.'
		);
		expect(section(car, 'stats')?.stats.map((x) => [amount(x.fig) ?? x.text, x.note])).toEqual([
			['GBP 347', 'on the 20th · autopay'],
			['6.9%', 'fixed'],
			['GBP 764', 'over 28 payments'],
			['GBP 347', 'a month, from Mar 2029']
		]);
		expect(car.chips[1]?.text).toBe('Ends Tue 20 Feb 2029');
		const card = buildDebtSheet(new StubHousehold(), 'card', 'GBP');
		expect([card.valueNote, card.sub, card.chips.map((c) => c.text)]).toEqual([
			'owed today',
			'Clear today · next statement Sun 1 Nov',
			['Paid in full', 'Next statement Sun 1 Nov']
		]);
		expect(card.sections.some((x) => x.kind === 'stats' && x.stats.some((st) => st.edit))).toBe(false);
		expect(buildDebtSheet(new StubHousehold(), 'nowhere', 'GBP').missing).toBe(true);
	});

	it('MA-214 AC3: only an admin is offered the rate to correct', () => {
		const admin = buildDebtSheet(new StubHousehold(), 'hdfc', 'GBP');
		const member = buildDebtSheet(new StubHousehold({ me: 'asha' }), 'hdfc', 'GBP');
		expect(section(admin, 'stats')?.stats.find((x) => x.id === 'rate')?.edit?.current).toBe('8.5');
		expect(section(member, 'stats')?.stats.some((x) => x.edit)).toBe(false);
		expect(section(member, 'stats')?.aside).toBe('as recorded');
		expect(member.admin).toBe(false);
	});
});
