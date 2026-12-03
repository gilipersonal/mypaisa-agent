/** The ways to cover a gap on household-v5's future plans (MA-263, MA-380). Every way, its rank, its figures and its
 * audit rows are checked against the oracle (`PLANS.rearrange`, `PLANS.evening2.wedding`); a way's words say it covers
 * the gap only where the set says it does (`covers`). */
import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from './dates.ts';
import { PLANS } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { V5, adminOf, nonAdmins, plansWith } from './oracle.ts';
import {
	CASH_WAYS,
	FLOOR_WAYS,
	GAPS,
	MONTH_NAME,
	MORE_WAYS,
	NOVEMBER,
	PLANNED_SURPLUS,
	WEDDING_PLAN,
	applyWay,
	cashRun,
	eveningOf,
	floorRun,
	floorWays,
	isShort,
	novemberPot,
	pctOf,
	seedEvening,
	undoWay,
	wayOf,
	weddingCash,
	weddingPlan,
	type WayFigures
} from './ways.ts';

const TODAY = V5.clock.today;
const DAY = dayLabel(TODAY);
const ADMIN = adminOf();
const OTHER = nonAdmins()[0]?.id ?? '';
const curly = (t: string) => t.replace(/'/g, '’');
const gbp = (n: number) => formatMoney(String(n), 'GBP', { whole: true });
const on = (hm: string) => new Date(`${TODAY}T${hm}:00`);
const AT = on('20:46');
const WEDDING = PLANS.evening2.wedding;
const SCHOOL = PLANS.plans.schooling;
/** The set's own audit row, as the admin writes it today at the set's own time: its words without the Undo. */
const asSet = (audit: string) => `Audit · ${curly(audit).replace(/ · Undo$/, '')}`;
const POT_ROWS = PLANS.conversation.map((t) => t.audit).find((a): a is string[] => Array.isArray(a)) ?? [];

function feesSaved(h = new StubHousehold()): StubHousehold {
	h.addPlan({
		id: SCHOOL.id,
		effect: 'new_flow',
		what: curly(SCHOOL.what),
		type: 'spend',
		ccy: 'GBP',
		amount: String(SCHOOL.amount),
		start: SCHOOL.start,
		end: SCHOOL.end ?? '',
		growth: pctOf(SCHOOL.growth?.pct),
		paidFrom: 'The monthly budget',
		words: SCHOOL.source_text,
		by: ADMIN.id,
		at: on('20:43'),
		asSet: true
	});
	return h;
}

/** What a way's words miss of the rule that only a way covering the whole gap says it covers it: none on v5. */
function misses(ways: readonly WayFigures[]): string[] {
	return ways.flatMap((w) => {
		const says = /\bcovers?\b/i.test([w.why, ...w.changes].join(' '));
		return says && !w.covers ? [`${w.id} says it covers`] : [];
	});
}

describe('MA-263 AC1: the ways are the figure set’s', () => {
	it('MA-380 AC2: takes this month with the pot from the run with it applied (R2)', () => {
		expect(NOVEMBER).toEqual(PLANS.forecast.R2.months_2026?.[0]);
		expect(MONTH_NAME.slice(0, 3)).toBe(NOVEMBER.month.slice(0, 3));
	});

	it('ranks the floor’s three ways as the set does, in the set’s words, each carrying whether it covers the gap', () => {
		expect(FLOOR_WAYS.map((w) => [w.id, w.rank, w.title, w.mp2046, w.covers, w.drawn])).toEqual(
			PLANS.rearrange.options.map((o) => [
				o.id,
				o.rank,
				curly(o.title),
				o.effect.middle_path['2046'],
				o.covers,
				o.drawn
			])
		);
		expect(FLOOR_WAYS.map((w) => [w.changes, w.why])).toEqual(
			PLANS.rearrange.options.map((o) => [o.changes.map(curly), curly(o.why)])
		);
		expect(FLOOR_WAYS.map((w) => w.touchesThisMonth)).toEqual(PLANS.rearrange.options.map((o) => o.touches_this_month));
	});

	it('MA-380 AC2: says a way covers the gap only where the set says it does', () => {
		expect(misses(FLOOR_WAYS)).toEqual([]);
		// a planted way that does not cover the gap loses the words that say it does
		const planted = plansWith((set) => {
			const second = set.rearrange.options[1];
			if (second) second.covers = false;
		});
		const ways = floorWays(planted);
		expect(misses(ways)).toEqual([]);
		expect(ways[1]?.covers).toBe(false);
		expect(ways[1]?.why).not.toBe(FLOOR_WAYS[1]?.why);
		// and the check itself bites: the same way with the set's words kept would be named
		const kept = ways.map((w, i) => (i === 1 ? { ...w, why: FLOOR_WAYS[1]?.why ?? '' } : w));
		expect(misses(kept)).toEqual([`${ways[1]?.id ?? ''} says it covers`]);
	});

	it('gives the two more ways the set’s titles and notes', () => {
		expect(MORE_WAYS.map((m) => [m.title, m.note])).toEqual(
			PLANS.rearrange.more.map((m) => [curly(m.title), curly(m.note)])
		);
		expect(MORE_WAYS.map((m) => [m.id, m.confirm])).toEqual([
			['later', true],
			['sip', false]
		]);
	});

	it('gives the wedding’s ways word for word, and the cash it charts', () => {
		expect(CASH_WAYS.map((w) => [w.id, w.title, w.changes, w.why, w.mp2046])).toEqual(
			WEDDING.options.map((o) => [
				`wedding-${o.id}`,
				curly(o.title),
				o.changes.map(curly),
				curly(o.why),
				o.middle_path['2046']
			])
		);
		expect(GAPS.cash).toEqual({
			month: WEDDING.cash_short[0],
			short: Math.abs(WEDDING.cash_short[1]),
			back: WEDDING.cash_back_above_zero,
			last: WEDDING.negative_months.at(-1)?.[0]
		});
		expect(GAPS.floor).toMatchObject({
			total: PLANS.rearrange.gap_total,
			first: PLANS.rearrange.first,
			last: PLANS.rearrange.last,
			months: PLANS.rearrange.months
		});
		const year = PLANS.forecast.W.months_2027 ?? [];
		const into2028 = WEDDING.negative_months.filter(([m]) => m.endsWith('2028'));
		expect(weddingCash()).toEqual([
			...year.map((m) => ({ month: m.month, cash: m.closing_cash })),
			...into2028.map(([month, cash]) => ({ month, cash }))
		]);
	});
});

describe('MA-263 AC2: a way applied on an admin’s Confirm', () => {
	it('is open only while the schooling stands as the set has it, and closes once a way is applied', () => {
		const h = new StubHousehold();
		expect(floorRun(h)).toBe(false);
		feesSaved(h);
		expect(isShort(h, 'floor')).toBe(true);
		expect(isShort(h, 'cash')).toBe(false);
		const pot = applyWay(h, 'pot', AT);
		expect(pot.audit).toEqual(POT_ROWS.map(asSet));
		// the planned surplus every other row says is the one the set's own row says
		expect(pot.audit[1]).toContain(`planned surplus ${gbp(PLANNED_SURPLUS.before)} → ${gbp(PLANNED_SURPLUS.after)}`);
		expect(pot.audit.every((row) => row.includes(` · ${ADMIN.name} · ${DAY} 20:46 · in the chat`))).toBe(true);
		expect(isShort(h, 'floor')).toBe(false);
		expect(novemberPot(h)).toMatchObject({ amount: NOVEMBER.to_pot, paused: false });
		expect(() => applyWay(h, 'pot', AT)).toThrow(/nothing to cover/);
		expect(() => applyWay(h, 'nope', AT)).toThrow('No such way.');
	});

	it('writes the set’s rows for the wedding’s way 1, and a generic row for the others', () => {
		const h = new StubHousehold();
		seedEvening(h, 'wedding');
		expect(cashRun(h)).toBe(true);
		const isa = applyWay(h, 'wedding-isa', on(WEDDING.applied.when));
		expect(isa.audit).toEqual([asSet(WEDDING.applied.audit)]);
		undoWay(h, 'wedding-isa', on(WEDDING.undone.when));
		const pause = applyWay(h, 'wedding-pot', on('21:19'));
		expect(pause.audit[1]).toBe(
			`Audit · ${MONTH_NAME}’s budget changed · School fees pot paused to Jun 2027; planned surplus ${gbp(PLANNED_SURPLUS.after)} → ${gbp(PLANNED_SURPLUS.before)} · ${ADMIN.name} · ${DAY} 21:19 · in the chat`
		);
		expect(novemberPot(h)).toMatchObject({ amount: 0, paused: true });
		expect(undoWay(h, 'wedding-pot', on('21:22'), 'in place').undone?.audit).toBe(
			`Audit · Undone · School fees pot paused to Jun 2027; ${MONTH_NAME}’s planned surplus back to ${gbp(PLANNED_SURPLUS.after)} · ${ADMIN.name} · ${DAY} 21:22 · in place`
		);
		expect(novemberPot(h).paused).toBe(false);
		const trim = FLOOR_WAYS[1];
		const fees = feesSaved();
		expect(applyWay(fees, trim?.id ?? '', AT).audit).toEqual([
			`Audit · Plan item added · ${trim?.title ?? ''} · ${ADMIN.name} · ${DAY} 20:46 · in the chat`
		]);
	});

	it('is refused to a member who is not an admin', () => {
		const h = feesSaved(new StubHousehold({ me: OTHER }));
		expect(() => applyWay(h, 'pot', AT)).toThrow('Only an admin applies a way.');
		expect(h.rearrangements).toHaveLength(0);
	});
});

describe('MA-263 AC3: Undo', () => {
	it('keeps the way in the history with its own audit row, and opens the gap again', () => {
		const h = feesSaved();
		applyWay(h, 'pot', AT);
		const undone = undoWay(h, 'pot', on('20:50'), 'in place');
		expect(undone.undone?.audit).toBe(
			`Audit · Undone · School fees pot, ${gbp(NOVEMBER.to_pot)} a month from ${NOVEMBER.month}; ${MONTH_NAME}’s planned surplus back to ${gbp(PLANNED_SURPLUS.before)} · ${ADMIN.name} · ${DAY} 20:50 · in place`
		);
		expect(h.rearrangements).toHaveLength(1);
		expect(isShort(h, 'floor')).toBe(true);
		expect(novemberPot(h)).toEqual({ amount: 0, paused: false });
		expect(() => undoWay(h, 'pot', AT)).toThrow('Nothing standing to undo.');
		expect(() => undoWay(h, 'nope', AT)).toThrow('No such way.');
	});

	it('MA-380 AC2: seeds the evening’s plans with no end where the plans name none, and no amount as nothing', () => {
		const open = plansWith((p) => {
			delete p.plans.schooling.end;
			delete p.plans.salary_step.amount;
			p.settings.retire = {};
		});
		const h = new StubHousehold({ plans: open });
		seedEvening(h, 'wedding');
		const plan = (id: string) => h.plans.find((x) => x.id === id);
		expect([plan(open.plans.schooling.id)?.end, plan(open.plans.salary_step.id)?.end]).toEqual([undefined, undefined]);
		expect(plan(open.plans.salary_step.id)?.amount).toBe('0');
	});

	it('writes the set’s own row for the wedding’s way 1 in the chat', () => {
		const h = new StubHousehold();
		seedEvening(h, 'wedding');
		applyWay(h, 'wedding-isa', AT);
		expect(undoWay(h, 'wedding-isa', on(WEDDING.undone.when)).undone?.audit).toBe(asSet(WEDDING.undone.audit));
		applyWay(h, 'wedding-isa', AT);
		expect(undoWay(h, 'wedding-isa', AT, 'in place').undone?.audit).toBe(
			`Audit · Undone · ${CASH_WAYS[0]?.title ?? ''} · ${ADMIN.name} · ${DAY} 20:46 · in place`
		);
	});

	it('is refused to a member who is not an admin', () => {
		const h = new StubHousehold({ me: OTHER });
		seedEvening(h, 'pot');
		expect(() => undoWay(h, 'pot', AT)).toThrow('Only an admin undoes a way.');
	});
});

describe('the evening for review links', () => {
	it('reads ?evening=pot and ?evening=wedding, nothing else', () => {
		expect(eveningOf('?evening=pot')).toBe('pot');
		expect(eveningOf(`?as=${OTHER}&evening=wedding`)).toBe('wedding');
		expect(eveningOf('?evening=later')).toBeUndefined();
		expect(eveningOf('')).toBeUndefined();
	});

	it('seeds the schooling and the pot, then the evening’s other plans and the wedding, as the set has them', () => {
		const pot = new StubHousehold();
		seedEvening(pot, 'pot');
		expect(pot.plans.map((p) => p.id)).toEqual([SCHOOL.id]);
		expect(pot.plans[0]).toMatchObject({
			amount: String(SCHOOL.amount),
			start: SCHOOL.start,
			end: SCHOOL.end,
			words: SCHOOL.source_text
		});
		expect(pot.standingWay('floor')?.audit[0]).toMatch(new RegExp(` · ${ADMIN.name} · ${DAY} 20:46 · in the chat$`));
		const wedding = new StubHousehold({ me: OTHER });
		seedEvening(wedding, 'wedding');
		const { salary_step: step, hdfc_close: close } = PLANS.plans;
		expect(wedding.plans.map((p) => p.id)).toEqual([SCHOOL.id, step.id, close.id, WEDDING.plan.id]);
		expect(wedding.plans.every((p) => p.by === ADMIN.id)).toBe(true);
		expect(wedding.plans[1]).toMatchObject({
			amount: String(step.amount),
			start: step.start,
			end: PLANS.settings.retire[step.member_id],
			growth: pctOf(step.growth?.pct)
		});
		expect(isShort(wedding, 'cash')).toBe(true);
		expect(wayOf('wedding-isa')?.gap).toBe('cash');
	});

	it('names the wedding from its own fields, a one-off', () => {
		const plan = weddingPlan(ADMIN.id, AT, true);
		expect(plan).toMatchObject({
			what: curly(WEDDING.plan.what),
			amount: String(WEDDING.plan.amount),
			start: WEDDING.plan.start,
			once: { category: WEDDING.plan.category }
		});
		expect(WEDDING_PLAN.words).toBe(curly(WEDDING.plan.source_text));
	});

	it('closes the cash gap when the wedding is not as the set has it, or the pot is undone', () => {
		const h = new StubHousehold();
		seedEvening(h, 'wedding');
		h.addPlan(weddingPlan(ADMIN.id, AT, false, String((WEDDING.plan.amount ?? 0) + 5000)));
		expect(cashRun(h)).toBe(false);
		h.addPlan(weddingPlan(ADMIN.id, AT, true));
		undoWay(h, 'pot', AT);
		expect(cashRun(h)).toBe(false);
	});
});
