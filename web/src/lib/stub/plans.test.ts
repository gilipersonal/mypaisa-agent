/** The stubbed Plans view on household-v5's future plans (MA-222, MA-380): the three plan items the set starts with,
 * the plans the chat adds as the set has them, and corrections, pauses and ends in place. Every figure is checked
 * against the oracle (`PLANS`, the runs' fans); words stay literals. */
import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import { monthLabel } from '#lib/wealth/correct.ts';
import type { PlanRow, Plans } from '#lib/wealth/plans.ts';
import { dayLabel } from './dates.ts';
import { PLANS } from './figures-v5.ts';
import { StubHousehold, type StubPlan } from './household.ts';
import { V5, adminOf, fanYear, nonAdmins } from './oracle.ts';
import { correctPlan, setPlanStatus, standingPlans } from './plan-state.ts';
import { buildPlans } from './plans.ts';
import { buildProjection, correctProjection } from './projection.ts';

const TODAY = V5.clock.today;
const DAY = dayLabel(TODAY);
const BASE = Number(TODAY.slice(0, 4));
const AT = new Date(`${TODAY}T10:05:00`);
const later = (minutes: number) => new Date(AT.getTime() + minutes * 60_000);
const ADMIN = adminOf();
const OTHER = nonAdmins()[0]?.id ?? '';
const curly = (t: string) => t.replace(/'/g, '’');
const gbp = (n: number) => formatMoney(String(n), 'GBP', { whole: true });
const inr = (n: number) => formatMoney(String(n), 'INR', { whole: true });
const pct = (r: number | undefined) => String(Number(((r ?? 0) * 100).toFixed(2)));
const { schooling: SET_SCHOOL, salary_step: SET_STEP, hdfc_close: SET_CLOSE } = PLANS.plans;
const STEP = PLANS.later.salary_step;
const CLOSE = PLANS.later.hdfc_close;
const ENDS = PLANS.impact.new_milestones.find((m) => m.frees !== undefined);
/** Years from today to a month's day, as a lane places it: pure date maths. */
const yearsOn = (ym: string, day = 1) => {
	const [ty = 0, tm = 1, td = 1] = TODAY.split('-').map(Number);
	const [y = 0, m = 1] = ym.split('-').map(Number);
	return y + (m - 1) / 12 + (day - 1) / 365 - (ty + (tm - 1) / 12 + (td - 1) / 365);
};
const summaryOf = (run: 'base' | 'R1', year: number) => {
	const f = fanYear(run, year);
	return `On them, the middle path reaches ${gbp(f.p50)} in ${String(year)}; 8 in 10 runs end between ${gbp(f.p10)} and ${gbp(f.p90)}.`;
};
function setItem(id: string) {
	const found = PLANS.plan_items.find((p) => p.id === id);
	if (!found) throw new Error(`no plan item ${id} in the set`);
	return found;
}
const EXT = setItem('extension');
const BONUS = setItem('bonus');
const CAR = setItem('car2');
const created = (id: string) => PLANS.plans.existing.find((p) => p.id === id)?.created ?? '';

function row(p: Plans, id: string): PlanRow {
	const found = p.timeline.rows.find((r) => r.id === id);
	if (!found) throw new Error(`no row ${id}`);
	return found;
}

const SCHOOL: StubPlan = {
	id: SET_SCHOOL.id,
	effect: 'new_flow',
	what: curly(SET_SCHOOL.what),
	type: 'spend',
	ccy: 'GBP',
	amount: String(SET_SCHOOL.amount),
	start: SET_SCHOOL.start,
	end: SET_SCHOOL.end ?? '',
	growth: pct(SET_SCHOOL.growth?.pct),
	paidFrom: 'The monthly budget',
	words: SET_SCHOOL.source_text,
	by: ADMIN.id,
	at: AT,
	asSet: true
};
const SALARY: StubPlan = {
	id: SET_STEP.id,
	effect: 'change_flow',
	what: curly(SET_STEP.what),
	type: 'income',
	ccy: 'GBP',
	amount: String(SET_STEP.amount),
	start: SET_STEP.start,
	end: PLANS.settings.retire[SET_STEP.member_id] ?? '',
	growth: pct(SET_STEP.growth?.pct),
	words: SET_STEP.source_text,
	by: ADMIN.id,
	at: later(1),
	asSet: true
};
const HDFC: StubPlan = {
	id: SET_CLOSE.id,
	effect: 'record_event',
	what: curly(SET_CLOSE.what),
	type: 'spend',
	ccy: 'INR',
	start: SET_CLOSE.start,
	paidFrom: 'Fixed deposit · SBI',
	words: SET_CLOSE.source_text,
	by: ADMIN.id,
	at: later(2),
	asSet: true
};

describe('the Plans view, as the household starts', () => {
	it('lists the three plans in the order they start, on the run the fan draws', () => {
		const p = buildPlans(new StubHousehold(), 20, 'nominal', 'GBP');
		expect(p.head).toBe(`Three plans, ${ADMIN.name}’s · the engine’s run of ${PLANS.base.when}`);
		expect(p.title).toBe('3 plans · yours to change, as an admin');
		expect(p.summary).toBe(summaryOf('base', BASE + 20));
		expect(p.timeline.rows.map((r) => [r.name, r.sub])).toEqual([
			[curly(BONUS.what), `+${gbp(BONUS.amount)} each March`],
			[EXT.what, `−${gbp(-EXT.amount)} once, ${monthLabel(EXT.when)}`],
			[CAR.what, `−${gbp(-CAR.amount)} once, ${monthLabel(CAR.when)}`]
		]);
		expect(p.timeline.title).toBe(`Each plan, to ${String(BASE + 20)}`);
		expect(p.timeline.from).toBe(`from today, ${DAY}`);
		expect(p.timeline.axis.map((a) => a.label)).toEqual(['Today', ...[5, 10, 15, 20].map((n) => String(BASE + n))]);
		expect(p.timeline.grid).toEqual([0.25, 0.5, 0.75]);
		expect(p.timeline.each).toBe('Each March');
		expect(p.canEdit).toBe(true);
		expect(p.ended).toEqual([]);
		expect(p.banner).toBeUndefined();
	});

	it('draws each plan’s lane: ticks each March past the horizon, a diamond for a one-off', () => {
		const p = buildPlans(new StubHousehold(), 20, 'nominal', 'GBP');
		const bonus = row(p, 'bonus');
		expect(bonus.points).toHaveLength(20);
		expect(bonus.points.every((m) => m.shape === 'tick')).toBe(true);
		expect(bonus.past).toBe(true);
		const car = row(p, 'car2');
		expect(car.points).toEqual([{ shape: 'dia', at: expect.closeTo(yearsOn(CAR.when, 15) / 20, 6) as number }]);
		expect(car.past).toBe(false);
		expect(car.aria).toBe(`${CAR.what}: ${gbp(-CAR.amount)} once, in June 2031.`);
		expect(bonus.aria).toBe(
			`${curly(BONUS.what)}: ${gbp(BONUS.amount)} each March from ${BONUS.when.slice(0, 4)} to ${(BONUS.until ?? '').slice(0, 4)}.`
		);
		const h = new StubHousehold();
		correctProjection(h, { target: 'plan', id: 'car2', value: 'June 2032', part: 'start' }, AT);
		const short = buildPlans(h, 5, 'nominal', 'GBP');
		expect(row(short, 'car2')).toMatchObject({ points: [], past: true });
		expect(row(short, 'bonus').points).toHaveLength(5);
		expect(short.timeline.axis.filter((a) => a.minor === true).map((a) => a.label)).toEqual(
			[1, 2, 4].map((n) => String(BASE + n))
		);
	});

	it('says the same run in today’s money and in rupees', () => {
		const today = buildPlans(new StubHousehold(), 20, 'today', 'GBP');
		expect(today.summary).toMatch(/^On them, the middle path reaches £[\d,]+ in \d{4}, in today’s money; /);
		expect(today.summary).not.toContain(gbp(fanYear('base', BASE + 20).p50));
		const rupees = buildPlans(new StubHousehold(), 10, 'nominal', 'INR');
		expect(rupees.summary).toMatch(/^On them, the middle path reaches ₹[\d,]+ in \d{4}; 8 in 10 runs end between ₹/);
	});

	it('MA-213 AC1: says it in dollars and euros too, at the day’s rate', () => {
		const eur = buildPlans(new StubHousehold(), 10, 'nominal', 'EUR');
		expect(eur.summary).toMatch(
			/^On them, the middle path reaches €[\d,]+ in \d{4}; 8 in 10 runs end between €[\d,]+ and €/
		);
		const usd = buildPlans(new StubHousehold(), 10, 'today', 'USD');
		expect(usd.summary).toMatch(/^On them, the middle path reaches \$[\d,]+ in \d{4}, in today’s money; /);
	});

	it('opens each plan with its words, its figures as pencils for an admin, and its history', () => {
		const p = buildPlans(new StubHousehold(), 20, 'nominal', 'GBP');
		const sheet = row(p, 'extension').sheet;
		expect(sheet).toMatchObject({
			title: EXT.what,
			effect: 'Once · money out · Home',
			status: 'Active',
			words: PLANS.plans.existing.find((x) => x.id === 'extension')?.source_text,
			wordsMeta: `${ADMIN.name} · ${created('extension')} · in the chat · version 1`,
			history: [`Plan item added · ${ADMIN.name} · ${created('extension')} · in the chat`],
			engine: []
		});
		expect(sheet.figures.map((f) => [f.label, f.value, f.edit?.part])).toEqual([
			['Amount', `−${gbp(-EXT.amount)}`, undefined],
			['When', monthLabel(EXT.when), 'start']
		]);
		const bonus = row(p, 'bonus').sheet;
		expect(bonus.figures.map((f) => [f.label, f.value, f.edit?.kind, f.edit?.part])).toEqual([
			['Amount', `+${gbp(BONUS.amount)}`, 'amount', 'amount'],
			['Starts', monthLabel(BONUS.when), 'month', 'start'],
			['Ends', monthLabel(BONUS.until ?? ''), 'month', 'end'],
			['Grows', 'No growth', 'rate', undefined]
		]);
		expect(bonus.effect).toBe('A new flow, each year · money in · Income');
	});

	it('shows a member the same plans without pencils, and the admin’s lock line', () => {
		const p = buildPlans(new StubHousehold({ me: OTHER }), 20, 'nominal', 'GBP');
		expect(p.canEdit).toBe(false);
		expect(p.title).toBe(`3 plans · ${ADMIN.name}’s, the admin’s`);
		expect(p.foot).toBe(
			`Plans are ${ADMIN.name}’s, the admin’s: you see them here, without pencils. Ask in the chat about any of them, or try a what-if.`
		);
		expect(p.timeline.rows.flatMap((r) => r.sheet.figures).some((f) => f.edit)).toBe(false);
	});
});

describe('a plan corrected in place', () => {
	it('keeps a new end with its audit row and version, and the run is no longer the stored one', () => {
		const h = new StubHousehold();
		correctProjection(h, { target: 'plan', id: 'bonus', value: 'Mar 2049', part: 'end' }, AT);
		const p = buildPlans(h, 20, 'nominal', 'GBP');
		const sheet = row(p, 'bonus').sheet;
		expect(sheet.saved).toBe('Saved. The Projection runs again with it.');
		const ends = monthLabel(BONUS.until ?? '');
		expect(sheet.history.at(-1)).toBe(
			`Plan item corrected · ${curly(BONUS.what)}: ends ${ends} → Mar 2049 · v1 → v2 · ${ADMIN.name} · ${DAY} 10:05 · in place`
		);
		expect(sheet.wordsMeta).toMatch(/version 2$/);
		expect(sheet.figures.find((f) => f.label === 'Ends')).toMatchObject({
			value: 'Mar 2049',
			source: { icon: 'member', label: `Corrected by ${ADMIN.name} · was ${ends}` }
		});
		expect(p.head).toBe(`Three plans, ${ADMIN.name}’s · no stored run for them in the preview`);
		expect(p.summary).toMatch(/holds no stored run for the plans as they stand/);
		expect(row(p, 'bonus').aria).toBe(
			`${curly(BONUS.what)}: ${gbp(BONUS.amount)} each March from ${BONUS.when.slice(0, 4)} to 2049.`
		);
		const nw = buildProjection(h, 20, 'nominal', 'GBP');
		expect(nw.plan.items.find((i) => i.id === 'bonus')?.when).toBe(`Every March, ${BONUS.when.slice(0, 4)} to 2049`);
	});

	it('moves a one-off’s month on both views, and its amount the Net worth view’s way', () => {
		const h = new StubHousehold();
		correctProjection(h, { target: 'plan', id: 'extension', value: '2028-03', part: 'start' }, AT);
		correctProjection(h, { target: 'plan', id: 'extension', value: '40,000', part: 'amount' }, later(1));
		expect(h.corrections).toHaveLength(1);
		const p = buildPlans(h, 20, 'nominal', 'GBP');
		expect(row(p, 'extension').sub).toBe('−£40,000 once, Mar 2028');
		expect(row(p, 'extension').sheet.history).toHaveLength(3);
		const nw = buildProjection(h, 20, 'nominal', 'GBP');
		expect(nw.plan.items.find((i) => i.id === 'extension')).toMatchObject({
			when: 'Once, Mar 2028',
			fig: { amount: '40000' }
		});
	});

	it('takes a growth through the Net worth view’s own correction', () => {
		const h = new StubHousehold();
		correctProjection(h, { target: 'plan', id: 'bonus', value: '3.5' }, AT);
		const p = buildPlans(h, 20, 'nominal', 'GBP');
		expect(row(p, 'bonus').sub).toBe(`+${gbp(BONUS.amount)} each March, growing 3.5% a year`);
		expect(row(p, 'bonus').sheet.saved).toBe('Saved. The Projection runs again with it.');
	});

	it('refuses what cannot be kept', () => {
		const h = new StubHousehold();
		const fix =
			(value: string, part: 'start' | 'end' | 'amount' | 'growth', id = 'bonus') =>
			() => {
				correctPlan(h, { target: 'plan', id, value, part }, AT);
			};
		expect(fix('Mar 2026', 'end')).toThrow(/must end after it starts/);
		expect(fix('Mar 2053', 'start')).toThrow(/must end after it starts/);
		expect(fix(monthLabel(BONUS.until ?? ''), 'end')).toThrow(/Not a new value/);
		expect(fix('soon', 'end')).toThrow(/Not a new value/);
		expect(fix('Jun 2030', 'start', 'nothing')).toThrow(/no such figure/);
		expect(() => {
			correctPlan(new StubHousehold({ me: OTHER }), { target: 'plan', id: 'bonus', value: '2049-03', part: 'end' }, AT);
		}).toThrow(/Only an admin corrects/);
		h.addPlan(HDFC);
		expect(fix('500000', 'amount', 'hdfc_close')).toThrow(/pays the balance/);
	});
});

describe('a plan paused, resumed and ended', () => {
	it('pauses with its banner and audit row, and resumes', () => {
		const h = new StubHousehold();
		setPlanStatus(h, { id: 'car2', action: 'pause' }, AT);
		let p = buildPlans(h, 20, 'nominal', 'GBP');
		expect(p.banner).toEqual({
			kind: 'pause',
			text: 'Paused. The Projection runs again without it.',
			audit: `Audit · Plan item paused · ${CAR.what} · v1 → v2 · ${ADMIN.name} · ${DAY} 10:05 · in place`
		});
		expect(p.title).toBe('3 plans · 1 paused');
		expect(row(p, 'car2')).toMatchObject({
			paused: true,
			aria: `Paused, not counted. ${CAR.what}: ${gbp(-CAR.amount)} once, in June 2031.`
		});
		expect(row(p, 'car2').sheet.status).toBe('Paused');
		expect(buildProjection(h, 20, 'nominal', 'GBP').plan.items.find((i) => i.id === 'car2')?.when).toBe(
			`Once, ${monthLabel(CAR.when)} · paused, not counted`
		);
		expect(p.summary).toMatch(/no middle path is shown/);
		setPlanStatus(h, { id: 'car2', action: 'resume' }, later(1));
		p = buildPlans(h, 20, 'nominal', 'GBP');
		expect(p.banner?.kind).toBe('resume');
		expect(p.banner?.text).toBe('Resumed. The Projection runs again with it.');
		expect(row(p, 'car2').paused).toBe(false);
		// paused then resumed, the plans stand as the run had them again
		expect(p.summary).toBe(summaryOf('base', BASE + 20));
	});

	it('ends a plan with a word for the audit; it leaves the lanes and the Net worth view, and stays in Ended', () => {
		const h = new StubHousehold();
		setPlanStatus(h, { id: 'car2', action: 'end', word: "we're keeping the car" }, AT);
		const p = buildPlans(h, 20, 'nominal', 'GBP');
		expect(p.banner).toMatchObject({ kind: 'end', text: 'Ended. The Projection runs again without it.' });
		expect(p.banner?.audit).toContain('their words “we’re keeping the car”');
		expect(p.timeline.rows.map((r) => r.id)).toEqual(['bonus', 'extension']);
		expect(p.ended).toEqual([
			{
				id: 'car2',
				icon: 'car',
				name: CAR.what,
				sub: `−${gbp(-CAR.amount)} once, ${monthLabel(CAR.when)} · ended by ${ADMIN.name}, ${DAY} 10:05`
			}
		]);
		expect(p.head).toBe(`Two plans, ${ADMIN.name}’s, and one ended · no stored run for them in the preview`);
		expect(p.title).toBe('2 plans · yours to change, as an admin');
		const nw = buildProjection(h, 20, 'nominal', 'GBP');
		expect(nw.plan.items.map((i) => i.id)).toEqual(['extension', 'bonus']);
		expect(nw.fan.marks.some((m) => m.id === 'car2')).toBe(false);
		expect(() => {
			setPlanStatus(h, { id: 'car2', action: 'end' }, later(1));
		}).toThrow(/cannot be changed that way/);
		expect(() => {
			correctPlan(h, { target: 'plan', id: 'car2', value: '2032-01', part: 'start' }, later(1));
		}).toThrow(/no such figure/);
	});

	it('refuses a member, and a resume of a plan that is not paused', () => {
		expect(() => {
			setPlanStatus(new StubHousehold({ me: OTHER }), { id: 'car2', action: 'pause' }, AT);
		}).toThrow(/Only an admin pauses/);
		expect(() => {
			setPlanStatus(new StubHousehold({ me: OTHER }), { id: 'car2', action: 'resume' }, AT);
		}).toThrow(/Only an admin resumes/);
		expect(() => {
			setPlanStatus(new StubHousehold({ me: OTHER }), { id: 'car2', action: 'end' }, AT);
		}).toThrow(/Only an admin ends/);
		expect(() => {
			setPlanStatus(new StubHousehold(), { id: 'car2', action: 'resume' }, AT);
		}).toThrow(/cannot be changed that way/);
	});
});

describe('the plans the chat added', () => {
	it('stand on the stored run with the schooling saved, and show on both views', () => {
		const h = new StubHousehold();
		h.addPlan(SCHOOL);
		const p = buildPlans(h, 20, 'nominal', 'GBP');
		expect(p.head).toBe(`Four plans, ${ADMIN.name}’s · the engine’s run of ${PLANS.runs.R1.when}`);
		expect(p.summary).toBe(summaryOf('R1', BASE + 20));
		const fees = row(p, SCHOOL.id);
		const amount = gbp(SET_SCHOOL.amount ?? 0);
		const span = `${monthLabel(SCHOOL.start)} to ${monthLabel(SCHOOL.end ?? '')}`;
		expect(fees.sub).toBe(`−${amount} a month, ${span}`);
		const after = (ym: string) => {
			const [y = 0, m = 1] = ym.split('-').map(Number);
			return m === 12 ? `${String(y + 1)}-01` : `${String(y)}-${String(m + 1).padStart(2, '0')}`;
		};
		expect(fees.bars).toEqual([
			{
				kind: 'out',
				from: expect.closeTo(yearsOn(SCHOOL.start) / 20, 6) as number,
				to: expect.closeTo(yearsOn(after(SCHOOL.end ?? '')) / 20, 6) as number
			}
		]);
		expect(fees.aria).toBe(
			`${SCHOOL.what}: ${amount} a month from January 2029 to July 2041, growing ${SCHOOL.growth ?? ''}% a year.`
		);
		expect(fees.sheet.engine).toEqual([`It ends in ${monthLabel(ENDS?.when ?? '')}, freeing ${ENDS?.frees ?? ''}.`]);
		expect(fees.sheet.figures.map((f) => [f.label, f.value, f.source?.label])).toEqual([
			['Amount', `${amount} a month`, undefined],
			['Starts', monthLabel(SCHOOL.start), undefined],
			['Ends', monthLabel(SCHOOL.end ?? ''), undefined],
			['Grows', `${SCHOOL.growth ?? ''}% a year`, `Prior · ${SET_SCHOOL.growth?.key ?? ''}`],
			['Paid from', 'The monthly budget', undefined]
		]);
		expect(fees.sheet.effect).toBe(`A new flow · money out · Education · for ${SET_SCHOOL.for_note ?? ''}`);
		const nw = buildProjection(h, 20, 'nominal', 'GBP');
		expect(nw.plan.items.at(-1)).toEqual({
			id: SCHOOL.id,
			icon: 'school',
			title: SCHOOL.what,
			when: `Every month, ${span}`,
			fig: { amount: SCHOOL.amount, currency: 'GBP', pre: '−', post: ' a month' }
		});
		expect(nw.fan.marks.some((m) => m.id === SCHOOL.id && m.shape === 'square')).toBe(true);
	});

	it('draws a change to a flow from a date, and an event on a record, with the set’s words while they are as set', () => {
		const h = new StubHousehold();
		h.addPlan(SCHOOL);
		h.addPlan(SALARY);
		h.addPlan(HDFC);
		const p = buildPlans(h, 20, 'nominal', 'GBP');
		expect(p.timeline.rows.map((r) => r.id)).toEqual(['bonus', 'extension', SALARY.id, SCHOOL.id, HDFC.id, 'car2']);
		expect(p.summary).toMatch(/no middle path is shown/);
		const salary = row(p, SALARY.id);
		expect(salary.sub).toBe(`Set to ${gbp(STEP.set_to)} a month from ${monthLabel(SALARY.start)}`);
		expect(salary.points.map((m) => m.shape)).toEqual(['step']);
		expect(salary.bars[0]?.kind).toBe('in');
		expect(salary.past).toBe(true);
		expect(salary.aria).toBe(
			`${SALARY.what}: set to ${gbp(STEP.set_to)} a month from September 2028, from ${gbp(STEP.take_home_aug_2028)}, then growing ${SALARY.growth ?? ''}% a year from April 2029.`
		);
		expect(salary.sheet.engine).toEqual([
			`+${gbp(STEP.set_to - STEP.take_home_aug_2028)} a month on Aug 2028’s ${gbp(STEP.take_home_aug_2028)}, then their own ${SALARY.growth ?? ''}% each April.`
		]);
		expect(salary.sheet.effect).toBe(`A change to a flow · money in · Salary · ${ADMIN.name}`);
		const hdfc = row(p, HDFC.id);
		expect(hdfc.sub).toBe(`With the SBI FD, ${monthLabel(HDFC.start)}`);
		expect(hdfc.points.map((m) => m.shape)).toEqual(['evt']);
		expect(hdfc.aria).toContain(
			`${inr(CLOSE.balance_mar_2029_inr)} cleared and the ${inr(CLOSE.frees_inr_a_month)} EMI stops.`
		);
		expect(hdfc.sheet.figures.map((f) => [f.label, f.value, f.edit?.part])).toEqual([
			['When', monthLabel(HDFC.start), 'start'],
			['Paid from', 'Fixed deposit · SBI', undefined],
			['It pays', `${inr(CLOSE.balance_mar_2029_inr)}, the balance then`, undefined]
		]);
		expect(hdfc.sheet.engine).toEqual([
			`The FD’s ${inr(CLOSE.fd_inr)} clears ${inr(CLOSE.balance_mar_2029_inr)}; ${inr(CLOSE.left_over_inr)} is left over, to cash.`,
			`The ${inr(CLOSE.frees_inr_a_month)} EMI stops after ${monthLabel(HDFC.start)}: ${String(CLOSE.emis_saved)} EMIs fewer.`
		]);
		const nw = buildProjection(h, 20, 'nominal', 'GBP');
		expect(nw.plan.items.find((i) => i.id === HDFC.id)).toMatchObject({
			when: `Once, ${monthLabel(HDFC.start)}`,
			fig: { amount: String(CLOSE.balance_mar_2029_inr), currency: 'INR' }
		});
		expect(nw.plan.items.find((i) => i.id === SALARY.id)?.when).toBe(`From ${monthLabel(SALARY.start)}`);
	});

	it('loses the set’s words once a figure moves from what the set holds', () => {
		const h = new StubHousehold();
		h.addPlan(SCHOOL);
		h.addPlan({ ...SALARY, growth: '0', asSet: false });
		h.addPlan({ ...HDFC, asSet: false });
		const raised = (SET_SCHOOL.amount ?? 0) + 500;
		correctPlan(h, { target: 'plan', id: SCHOOL.id, value: String(raised), part: 'amount' }, later(5));
		const p = buildPlans(h, 30, 'nominal', 'GBP');
		expect(row(p, SCHOOL.id).sheet.engine).toEqual([]);
		expect(row(p, SCHOOL.id).sub).toBe(
			`−${gbp(raised)} a month, ${monthLabel(SCHOOL.start)} to ${monthLabel(SCHOOL.end ?? '')}`
		);
		expect(row(p, SALARY.id).aria).toBe(`${SALARY.what}: set to ${gbp(STEP.set_to)} a month from September 2028.`);
		expect(row(p, HDFC.id).aria).toBe(`${HDFC.what} in March 2029 with the SBI fixed deposit.`);
		expect(row(p, HDFC.id).sheet.figures.at(-1)?.value).toBe('The balance then');
		expect(
			standingPlans(h)
				.find((x) => x.id === SCHOOL.id)
				?.history.at(-1)
		).toBe(
			`Plan item corrected · ${SCHOOL.what}: amount ${gbp(SET_SCHOOL.amount ?? 0)} a month → ${gbp(raised)} a month · v1 → v2 · ${ADMIN.name} · ${DAY} 10:10 · in place`
		);
	});

	it('draws a flow with no end to the horizon and on, and a paused flow hollow', () => {
		const h = new StubHousehold();
		const { end: _end, ...open } = SCHOOL;
		h.addPlan({ ...open, asSet: false });
		setPlanStatus(h, { id: SCHOOL.id, action: 'pause' }, later(3));
		const p = buildPlans(h, 20, 'nominal', 'GBP');
		const fees = row(p, SCHOOL.id);
		expect(fees.sub).toBe(`−${gbp(SET_SCHOOL.amount ?? 0)} a month, ${monthLabel(SCHOOL.start)} on`);
		expect(fees.past).toBe(true);
		expect(fees.bars[0]?.to).toBe(1);
		expect(fees.paused).toBe(true);
		expect(buildProjection(h, 20, 'nominal', 'GBP').plan.items.at(-1)?.when).toBe(
			`Every month, ${monthLabel(SCHOOL.start)} · paused, not counted`
		);
	});
});
