/** The Debts page and a loan's sheet on household-v5 (MA-214, MA-380): what is owed is the generators' own figure
 * (`./oracle.ts`); a schedule's figures are plain amortisation, written as figures; the words are the board's. */
import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildDebts, buildDebtSheet, debtLine } from './debts.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { buildOwnOwe } from './home-charts.ts';
import { StubHousehold, v5Figures, type FigureSet, type HouseholdV5 } from './household.ts';
import { V5, adminOf, debtOf, expectAt, figuresWith, nameOf, nonAdmins } from './oracle.ts';
import { HOUSEHOLD } from './sums.ts';

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K, n = 0) =>
	s.sections.filter((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind)[n];
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const n = (f: Fig | undefined) => Number(f?.amount ?? NaN);
const TODAY = dayLabel(SCENES.clock.today);
const RATE = `£1 = ₹${SCENES.clock.gbp_inr.toFixed(2)}`;
const ADMIN = adminOf();
const MEMBER = nonAdmins()[0]?.id ?? '';
const LOANS = V5.debts.filter((d) => d.kind !== 'credit_card').length;
const money = (x: number, ccy: 'GBP' | 'INR') => formatMoney(String(Math.round(x)), ccy, { whole: true });

/** What the Debts page misses of the set's own totals and shares: the page from `set`, the expectation from `v5`. */
function missesDebts(v5: HouseholdV5, set: FigureSet): string[] {
	const misses: string[] = [];
	const h = new StubHousehold({ figures: set });
	const p = buildDebts(h, HOUSEHOLD, 'GBP');
	const owe = v5.totals.by_ccy.GBP.owe + v5.totals.by_ccy.INR.owe / v5.fx.rates.GBPINR;
	if (Math.abs(n(p.summary.hero.total) - owe) > 1) misses.push(`owe: shows ${String(n(p.summary.hero.total))}`);
	const rows = p.summary.byMember?.rows ?? [];
	if (sum(rows.filter((r) => !r.total).map((r) => n(r.owes))) !== n(p.summary.hero.total))
		misses.push('By member does not add up');
	for (const m of v5.members) {
		const mine = buildDebts(h, m.id, 'GBP');
		for (const d of v5.debts.filter((x) => x.owners.length > 1)) {
			const pc = d.owners.find(([id]) => id === m.id)?.[1];
			if (pc === undefined) continue;
			const note = mine.groups.flatMap((g) => g.rows).find((r) => r.id === d.id)?.note ?? '';
			const word = Math.abs(pc - 50) < 0.01 ? 'half' : `${String(pc)}%`;
			if (!note.startsWith(`${m.id === h.me ? 'Your' : `${m.name}’s`} ${word}`))
				misses.push(`${m.id} ${d.id}: "${note}"`);
		}
	}
	return misses;
}

describe('the Debts page on stub data', () => {
	it('MA-214 AC1: what we owe, with each month, the interest left and the day it is all paid', () => {
		const p = buildDebts(new StubHousehold(), HOUSEHOLD, 'GBP');
		expect(p.head).toBe(`${String(LOANS)} loans and a card · ${TODAY}`);
		expect(amount(p.summary.hero.total)).toBe(`GBP ${String(expectAt('start').owe_gbp)}`);
		const [month, interest, free] = p.summary.hero.parts;
		// Each month counts the loans with a payment of record.
		const paying = V5.debts.filter((d) => d.kind !== 'credit_card' && (d.payment ?? 0) > 0).length;
		expect([month?.label, month?.note]).toEqual(['Each month', `${String(paying)} loans`]);
		expect([interest?.label, interest?.note]).toEqual(['Interest left', 'at today’s rates']);
		expect([free?.label, free?.text, free?.note]).toEqual(['Debt-free', 'Oct 2045', 'the mortgage ends']);
		// The card is named from its record, and clear while its balance is nothing.
		expect(p.summary.hero.line).toBe(
			`After each loan’s last payment; the ${debtOf('card').name} is clear. Rupees in pounds at ${RATE}.`
		);
	});

	it('MA-214 AC1: the list shows each loan with what is repaid and when it ends or is paid off, and the card at £0', () => {
		const p = buildDebts(new StubHousehold(), HOUSEHOLD, 'GBP');
		expect(p.groups.map((g) => [g.label, amount(g.total)])).toEqual([
			[`Loans · ${String(LOANS)}`, `GBP ${String(expectAt('start').owe_gbp)}`],
			['Cards · 1', 'GBP 0']
		]);
		const rows = p.groups[0]?.rows ?? [];
		const row = (id: string) => rows.find((r) => r.id === id);
		const mortgage = debtOf('mortgage');
		expect([row('mortgage')?.note, row('mortgage')?.repaid?.text, amount(row('mortgage')?.fig)]).toEqual([
			'Joint · £1,456 a month · ends Oct 2045',
			`${String(Math.round((1 - mortgage.balance / (mortgage.principal ?? 1)) * 100))}% repaid`,
			`GBP ${String(Math.round(mortgage.balance))}`
		]);
		expect(row('hdfc')?.note).toBe(`${ADMIN.name} · ₹39,390 a month · ends Jul 2030`);
		// A loan with no payment of record is listed with its planned payoff; one whose payment changed, at the new one.
		const hsbc = debtOf('personal_loan_1');
		expect(row(hsbc.id)?.note).toBe(`${nameOf(hsbc.owners[0]?.[0] ?? '')} · to be paid off Sep 2027`);
		expect(row('car_loan_1')?.note).toBe(
			`${ADMIN.name} · ${money(debtOf('car_loan_1').payment_change?.amount ?? 0, 'GBP')} a month`
		);
		// Largest first, in pounds.
		const gbp = rows.map((r) => (r.fig.currency === 'GBP' ? n(r.fig) : n(r.alt)));
		expect(gbp).toEqual([...gbp].sort((a, b) => b - a));
		expect(p.groups[1]?.rows[0]?.note).toBe(`${ADMIN.name} · paid in full · Tue 1 Dec statement not in yet`);
		const days = p.comingUp.map((r) => r.title.split(' · ')[0] ?? '');
		expect(p.comingUp.map((r) => r.id).slice(0, 2)).toEqual(['hdfc', 'car']);
		expect(p.comingUp.find((r) => r.id === 'hdfc')).toMatchObject({
			title: 'Sat 5 Dec · HDFC EMI',
			note: `MyPaisa asks ${ADMIN.name}: was December’s EMI paid?`
		});
		expect(days.at(-1)).toBe('Fri 1 Jan');
		expect(p.comingUp.find((r) => r.id === 'card')?.title).toBe('Sun 20 Dec · Barclaycard bill');
	});

	it('MA-214 AC1: By member splits what is owed so the members add to the household, as Home’s ring does', () => {
		const h = new StubHousehold();
		const p = buildDebts(h, HOUSEHOLD, 'GBP');
		const rows = p.summary.byMember?.rows ?? [];
		expect(rows.map((r) => r.label)).toEqual([...V5.members.map((m) => m.name), 'Household']);
		const members = rows.filter((r) => !r.total);
		expect(sum(members.map((r) => n(r.owes)))).toBe(n(p.summary.hero.total));
		expect(sum(members.map((r) => n(r.month)))).toBe(n(p.summary.hero.parts[0]?.fig));
		expect(sum(members.map((r) => n(r.interest)))).toBe(n(p.summary.hero.parts[1]?.fig));
		const note = p.summary.byMember?.note ?? '';
		expect(note).toContain(
			`${nameOf(MEMBER)}’s are their Personal loan · HSBC, their Monzo Flex and half of the mortgage`
		);
		expect(note).toContain(`${nameOf(nonAdmins()[1]?.id ?? '')} has none.`);
		expect(note).toContain('Each figure is rounded so the three members add to the household.');
		expect(note).not.toMatch(/\b(his|her)\b/);
		expect(amount(buildOwnOwe(h, HOUSEHOLD, 'GBP').owe)).toBe(amount(p.summary.hero.total));
		expect(p.summary.runoff.legend[0]?.text).toBe('What we owe, from each loan’s schedule, in pounds');
		expect(p.summary.runoff.legend[1]?.text.startsWith('The Monzo Flex ends, Mar 2027; ')).toBe(true);
	});

	it('MA-380 AC2: a member’s view says the joint mortgage at their share, from the records', () => {
		const name = nameOf(MEMBER);
		const mortgage = debtOf('mortgage');
		const p = buildDebts(new StubHousehold(), MEMBER, 'GBP');
		const mine = V5.debts.filter((d) => d.owners.some(([id]) => id === MEMBER));
		expect(p.head).toBe(`${name} · ${String(mine.length)} loans · ${TODAY}`);
		expect(p.summary.hero.line).toBe(
			`After each loan’s last payment. The joint mortgage at ${name}’s half. Rupees in pounds at ${RATE}.`
		);
		expect(p.groups[0]?.rows.find((r) => r.id === 'mortgage')?.note).toBe(
			`${name}’s half · £728 a month · ends Oct 2045`
		);
		expect(p.summary.joint).toEqual({
			title: 'The joint mortgage',
			aside: 'half to each',
			text: `The mortgage is held by ${mortgage.owners.map(([id]) => nameOf(id)).join(' and ')}, half each: ${money(mortgage.balance, 'GBP')} is left in all, and ${name}’s half is ${money(mortgage.balance / 2, 'GBP')} of it. The household’s view shows it whole.`
		});
		expect(p.comingUp.find((r) => r.id === 'mortgage')?.note).toBe(
			`autopay, assumed paid after a grace period, at ${name}’s half`
		);
		const me = buildDebts(new StubHousehold(), ADMIN.id, 'GBP');
		expect(me.summary.hero.line).toContain('. The joint mortgage at your half. ');
		expect(me.summary.joint?.text).toContain(', and your half is ');
		const inr = buildDebts(new StubHousehold(), HOUSEHOLD, 'INR');
		expect(Math.abs(n(inr.summary.hero.total) - expectAt('start').owe_gbp * SCENES.clock.gbp_inr)).toBeLessThan(
			SCENES.clock.gbp_inr
		);
	});

	it('MA-214 AC1: with no debts the page says nothing is owed', () => {
		const p = buildDebts(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP');
		expect(p.empty).toBe(true);
		expect(p.head).toBe(`No debts on record · ${TODAY}`);
	});

	it('MA-380 AC2: the page holds household-v5’s own owed figures and shares, and the check names a planted fault', () => {
		expect(missesDebts(V5, v5Figures(V5))).toEqual([]);
		const thirds = figuresWith((set) => {
			const m = set.debts.find((d) => d.id === 'mortgage');
			if (m) m.owners = set.members.map((x, i) => [x.id, i === 0 ? 33.34 : 33.33] as const);
		});
		expect(missesDebts(V5, thirds)).toEqual([
			expect.stringMatching(new RegExp(`^${ADMIN.id} mortgage: "Your third`)),
			expect.stringMatching(new RegExp(`^${MEMBER} mortgage: ".+’s third`))
		]);
	});
});

describe('a loan’s sheet', () => {
	it('MA-214 AC2: the HDFC loan, its terms worked out from the schedule', () => {
		const hdfc = debtOf('hdfc');
		const s = buildDebtSheet(new StubHousehold(), 'hdfc', 'GBP');
		expect([s.over, s.title, s.sub, amount(s.value), s.valueNote]).toEqual([
			`Home loan · India · ${ADMIN.name}’s`,
			'Home loan · HDFC',
			'On the Pune flat · ends Jul 2030',
			`INR ${String(Math.round(hdfc.balance))}`,
			'left to pay'
		]);
		expect(s.line).toBe(
			`Of ₹40,00,000 borrowed at 8.5% over 15 years, EMIs from Wed 5 Aug 2015. ${String(hdfc.payments_made)} EMIs paid, no prepayments.`
		);
		expect(s.chips.map((c) => c.text)).toEqual(['On its original plan', 'Ends Jul 2030']);
		const stats = section(s, 'stats')?.stats ?? [];
		expect(stats.map((x) => x.label)).toEqual(['EMI', 'Rate', 'Ends', 'Interest left', 'Interest paid', 'Repaid']);
		expect(stats.find((x) => x.id === 'repaid')?.fig?.amount).toBe(
			String(Math.round((hdfc.principal ?? 0) - hdfc.balance))
		);
		expect(stats.find((x) => x.id === 'ends')?.note).toBe('the 180th EMI, Fri 5 Jul 2030');
		expect(section(s, 'bars')?.stats.map((x) => [x.label, x.note])).toEqual([
			['2026, interest', 'Dec from the schedule'],
			['2026, principal', '12 EMIs']
		]);
		const ifs = section(s, 'whatifs')?.rows.map((r) => r.title) ?? [];
		expect(ifs[0]).toBe('Put in the NRE savings, ₹2,15,000, with December’s EMI');
		expect(section(s, 'whatifs')?.note).toContain(
			`nothing changes unless ${ADMIN.name} says so in the chat. A prepayment shortens the term unless they ask`
		);
		expect(section(s, 'events')?.rows.map((r) => [r.title, r.note])).toEqual([
			['Next: Sat 5 Dec', 'MyPaisa asks: was December’s EMI paid?'],
			['EMI · Thu 5 Nov 2026', `paid, ${ADMIN.name} tapped Paid on the check-in`],
			['EMI · Mon 5 Oct 2026', 'paid'],
			['Borrowed · first EMI Wed 5 Aug 2015', 'at 8.5% over 15 years']
		]);
	});

	it('MA-214 AC2: the mortgage is ahead of plan and below it after the £5,000 overpaid', () => {
		const s = buildDebtSheet(new StubHousehold(), 'mortgage', 'GBP');
		expect(s.chips.map((c) => c.text)).toEqual(['8 months ahead of plan', 'Ends Oct 2045']);
		expect(s.sub).toBe('On Home, Reading · ends Oct 2045');
		expect(section(s, 'stats')?.stats.map((x) => [x.label, x.note])).toEqual([
			['Payment', 'on the 1st · autopay'],
			['Rate', 'fixed until Fri 30 Jun 2028'],
			['Then', 'the lender’s rate, not known yet'],
			['Ends', 'the plan said Jun 2046'],
			['Below plan', 'than the original schedule'],
			['Interest left', 'at 4.39% throughout']
		]);
		expect(section(s, 'events')?.rows.find((r) => r.id === 'overpaid')?.note).toBe(
			'shortened the term by 8 months; saves £8,064 in interest'
		);
	});

	it('MA-214 AC2: the car loan, the card and an address with no record', () => {
		const car = debtOf('car');
		const s = buildDebtSheet(new StubHousehold(), 'car', 'GBP');
		const left = (car.term_months ?? 0) - (car.payments_made ?? 0);
		expect(s.line).toBe(
			`Of £14,500 borrowed at 6.9% over 4 years, payments from Thu 20 Mar 2025. ${String(car.payments_made)} payments made, ${String(left)} to go.`
		);
		expect(section(s, 'stats')?.stats.map((x) => x.note)).toEqual([
			'on the 20th · autopay',
			'fixed',
			`over ${String(left)} payments`,
			'a month, from Mar 2029'
		]);
		expect(s.chips[1]?.text).toBe('Ends Tue 20 Feb 2029');
		const card = buildDebtSheet(new StubHousehold(), 'card', 'GBP');
		expect([card.valueNote, card.sub, card.chips.map((c) => c.text)]).toEqual([
			'owed today',
			'Clear today · Tue 1 Dec statement not in yet',
			['Paid in full', 'Tue 1 Dec statement not in yet']
		]);
		expect(card.sections.some((x) => x.kind === 'stats' && x.stats.some((st) => st.edit))).toBe(false);
		expect(buildDebtSheet(new StubHousehold(), 'nowhere', 'GBP').missing).toBe(true);
	});

	it('MA-217 AC9: Debts never says "Illustrative figures": its heads, a member’s, the empty page and the missing sheet', () => {
		const heads = [
			buildDebts(new StubHousehold(), HOUSEHOLD, 'GBP').head,
			buildDebts(new StubHousehold(), MEMBER, 'GBP').head,
			buildDebts(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP').head
		];
		expect(heads.filter((x) => x.includes('Illustrative'))).toEqual([]);
		expect(heads[2]).toBe(`No debts on record · ${TODAY}`);
		const missing = buildDebtSheet(new StubHousehold(), 'nowhere', 'GBP');
		expect([missing.title, missing.sub]).toEqual(['Not found', '']);
	});

	it('MA-380 AC2: a loan with no history has a sheet of what the records hold: its payment, rate and payoff', () => {
		const h = new StubHousehold();
		const pre = debtOf('home_loan_2');
		const s = buildDebtSheet(h, pre.id, 'GBP');
		expect(s.line).toBe(
			`${money(pre.balance, 'INR')} left to pay at 8.55%, ${money(pre.payment ?? 0, 'INR')} a month. Pre-EMI: interest only on what is drawn, until possession. An estimate: ${pre.estimate_basis ?? ''}.`
		);
		expect(s.chips.map((c) => c.text)).toEqual(['Ends Jan 2030', 'An estimate']);
		expect(section(s, 'stats')?.stats.map((x) => [x.label, x.note])).toEqual([
			['EMI', `a month · ${money((pre.payment ?? 0) / SCENES.clock.gbp_inr, 'GBP')} · autopay`],
			['Rate', 'interest only, until it is paid off'],
			['Sanctioned', `${money(pre.balance, 'INR')} drawn so far`],
			['Ends', 'the planned payoff'],
			['Interest left', 'at 8.55%']
		]);
		const hsbc = buildDebtSheet(h, 'personal_loan_1', 'GBP');
		expect([hsbc.sub, section(hsbc, 'stats')?.stats.map((x) => [x.label, x.text])]).toEqual([
			'Ends Sep 2027',
			[['Ends', 'Sep 2027']]
		]);
		expect(section(hsbc, 'events')?.rows.map((r) => r.title)).toEqual(['Planned payoff · Sep 2027']);
		const flex = buildDebtSheet(h, 'bnpl_1', 'GBP');
		expect(section(flex, 'stats')?.stats.find((x) => x.id === 'ends')).toMatchObject({
			text: 'Mar 2027',
			note: 'after 3 payments'
		});
	});

	it('MA-380 AC2: a loan not on autopay is asked about on its day, and a card paid from a member’s account says so', () => {
		// household-v5's undated loans are all on autopay, and its card names no account it is paid from.
		const set = figuresWith((raw) => {
			raw.debts = raw.debts.map((d) =>
				d.id === 'bnpl_1' || d.id === 'home_loan_2'
					? { ...d, autopay: false }
					: d.id === 'card'
						? { ...d, paid_from: ADMIN.id }
						: d
			);
		});
		const h = new StubHousehold({ figures: set });
		const next = (id: string) => section(buildDebtSheet(h, id, 'GBP'), 'events')?.rows.find((r) => r.id === 'next');
		for (const [id, what] of [
			['bnpl_1', 'payment'],
			['home_loan_2', 'EMI']
		] as const) {
			expect(next(id)).toMatchObject({ icon: 'bell', chip: { tone: 'info', text: 'Due' } });
			expect(next(id)?.note).toMatch(new RegExp(`^MyPaisa asks: was [A-Z][a-z]+’s ${what} paid\\?$`));
		}
		const bnpl = section(buildDebtSheet(h, 'bnpl_1', 'GBP'), 'stats');
		expect(bnpl?.stats.find((x) => x.id === 'payment')?.note.endsWith(' · not autopay')).toBe(true);
		// a rate corrected in place: the loan's stats say they follow the correction
		const pre = debtOf('home_loan_2');
		h.correctRecord(
			{ recordId: pre.id, field: 'rate', value: '9', was: '8.55', by: ADMIN.id, at: new Date(SCENES.correction.at) },
			{ ...pre, autopay: false, rate: 0.09 }
		);
		expect(section(buildDebtSheet(h, pre.id, 'GBP'), 'stats')?.aside).toBe('after the correction');
		const paid = buildDebts(h, HOUSEHOLD, 'GBP').summary.card?.rows.find((r) => r.id === 'paid');
		expect(paid?.note).toBe(`from ${ADMIN.name}’s account, a transfer, not spending`);
	});

	it('MA-214 AC1: a kind holding a sliver of what is owed says under 0.1%, never 0.0%', () => {
		const h = new StubHousehold({
			figures: figuresWith((raw) => {
				raw.debts = raw.debts.map((d) => (d.kind === 'credit_card' ? { ...d, balance: 1 } : d));
			})
		});
		const cards = buildDebts(h, HOUSEHOLD, 'GBP').groups.find((g) => g.id === 'cards');
		expect([cards?.share !== undefined && cards.share > 0, cards?.shareText]).toEqual([true, 'under 0.1%']);
	});

	it('MA-214 AC1: a kind’s line counts its joint and Indian debts, or says all are in the UK', () => {
		const [uk, ukToo] = V5.debts.filter((d) => d.country === 'UK' && d.owners.length === 1);
		const [india, indiaToo] = V5.debts.filter((d) => d.country === 'IN');
		const joint = V5.debts.find((d) => d.owners.length > 1);
		if (!uk || !ukToo || !india || !indiaToo || !joint) throw new Error('household-v5 lacks a kind of debt.');
		expect(debtLine([uk])).toBe('In the UK');
		expect(debtLine([uk, ukToo])).toBe('All in the UK');
		expect(debtLine([india])).toBe('In India');
		expect(debtLine([india, indiaToo])).toBe('All in India');
		expect(debtLine([joint])).toBe('Joint');
		expect(debtLine([joint, { ...joint, id: 'x' }])).toBe('All joint');
		expect(debtLine([joint, uk, india])).toBe('1 joint · 1 in India');
	});

	it('MA-214 AC3: only an admin is offered the rate to correct', () => {
		const admin = buildDebtSheet(new StubHousehold(), 'hdfc', 'GBP');
		const member = buildDebtSheet(new StubHousehold({ me: MEMBER }), 'hdfc', 'GBP');
		expect(section(admin, 'stats')?.stats.find((x) => x.id === 'rate')?.edit?.current).toBe('8.5');
		expect(section(member, 'stats')?.stats.some((x) => x.edit)).toBe(false);
		expect(section(member, 'stats')?.aside).toBe('as recorded');
		expect(member.admin).toBe(false);
		const undated = buildDebtSheet(new StubHousehold(), 'home_loan_2', 'GBP');
		expect(section(undated, 'stats')?.aside).toBe('tap the rate to correct it');
		expect(section(buildDebtSheet(new StubHousehold(), 'personal_loan_1', 'GBP'), 'stats')?.aside).toBe('as recorded');
	});
});
