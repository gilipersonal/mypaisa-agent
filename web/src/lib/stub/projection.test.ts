/** The stubbed Projection on household-v5 (MA-224, MA-380). Every figure it shows is checked against the oracle: the
 * future plans' base run (`fanOf('base')`), their assumptions, milestones and plan items, and Home's own net worth for
 * year 0 (MA-365); never against a figure the code under test worked out. Words stay literals. */
import { describe, expect, it } from 'vitest';
import { timeOf } from '#lib/chat/days.ts';
import { rateText } from '#lib/formatting/fx.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { monthLabel } from '#lib/wealth/correct.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { Assumption, PlanItem, Projection } from '#lib/wealth/projection.ts';
import { dayLabel, shortDay } from './dates.ts';
import { PLANS, SCENES, type FuturePlans } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { V5, adminOf, expectAt, fanYear, figuresWith, nonAdmins, plansWith } from './oracle.ts';
import { buildProjection, correctProjection, fanScale, lineLabel, yearsTo } from './projection.ts';
import { monzoSavings } from './records.ts';
import { netWorth } from './sums.ts';

const TODAY = V5.clock.today;
const AT = new Date(`${TODAY}T10:40:00`);
const DAY = dayLabel(TODAY);
const BASE = Number(TODAY.slice(0, 4));
const RUN = PLANS.base.when;
const ADMIN = adminOf();
const [OTHER] = nonAdmins();
const UK = PLANS.settings.inflation_keys.UK ?? 0;
const INDIA = PLANS.settings.inflation_keys.India ?? 0;
const FX = V5.fx.rates.GBPINR;
const pounds = (n: number) => formatMoney(String(n), 'GBP', { whole: true });
const pct = (r: number) => `${String(Number((r * 100).toFixed(2)))}%`;

const rows = (p: Projection): Assumption[] => p.assumptions.groups.flatMap((g) => g.rows);
function row(p: Projection, id: string): Assumption {
	const found = rows(p).find((r) => r.id === id);
	if (!found) throw new Error(`no assumption ${id}`);
	return found;
}
function plan(p: Projection, id: string): PlanItem {
	const found = p.plan.items.find((i) => i.id === id);
	if (!found) throw new Error(`no plan item ${id}`);
	return found;
}
function setItem(id: string) {
	const found = PLANS.plan_items.find((p) => p.id === id);
	if (!found) throw new Error(`no plan item ${id} in the set`);
	return found;
}
const within = (years: number) => PLANS.milestones.filter((m) => yearsTo(TODAY, m.when) <= years);
const hdfcEnds = PLANS.milestones.find((m) => /^Home loan · HDFC\b.*paid off$/.test(m.what));
const mortgageEnds = PLANS.milestones.find((m) => /^Mortgage\b.*paid off$/.test(m.what));
const firstRetires = PLANS.milestones.find((m) => /\bretires\b/.test(m.what));
/** The first growth class with one rate an admin may correct, and the class each deposit and policy keeps its own. */
const RATED = PLANS.assumptions.find((a) => a.rate !== null && a.rate > 0 && a.id !== 'pot');
const UNRATED = PLANS.assumptions.find((a) => a.rate === null);

/** What a Projection built on a household misses of the oracle's base run, year 0 and assumptions: none on v5. */
function misses(h: StubHousehold): string[] {
	const p = buildProjection(h, 20, 'nominal', 'GBP');
	const out: string[] = [];
	if (p.hero.from.amount !== String(netWorth(h, 'GBP'))) out.push('year 0');
	for (const point of p.fan.points.slice(1)) {
		const want = fanYear('base', point.year);
		if ([point.low, point.mid, point.high].join() !== [want.p10, want.p50, want.p90].join()) {
			out.push(`fan ${String(point.year)}`);
		}
	}
	const names = rows(p).map((r) => r.name);
	if (names.join() !== PLANS.assumptions.map((a) => a.name).join()) out.push('assumptions');
	return out;
}

describe('the fan’s scale', () => {
	it('gives the four scales the board draws', () => {
		expect(fanScale(4_055_000)).toEqual({ max: 4_500_000, lines: [1e6, 2e6, 3e6, 4e6] });
		expect(fanScale(6_356_000)).toEqual({ max: 7_000_000, lines: [2e6, 4e6, 6e6] });
		expect(fanScale(278_400_000)).toEqual({ max: 340_000_000, lines: [1e8, 2e8, 3e8] });
		expect(fanScale(340_900_000)).toEqual({ max: 380_000_000, lines: [1e8, 2e8, 3e8] });
	});

	it('keeps the peak inside the plot at the horizons the board does not draw', () => {
		for (const peak of [889_000, 1_006_000, 1_710_000, 113_200_000, 1_234_500_000]) {
			const scale = fanScale(peak);
			expect(scale.max).toBeGreaterThan(peak);
			expect(scale.lines.length).toBeGreaterThanOrEqual(2);
			expect(scale.lines.length).toBeLessThanOrEqual(4);
			expect(scale.lines.at(-1)).toBeLessThan(scale.max);
		}
	});

	it('names a line in millions, crore or lakh', () => {
		expect(lineLabel(1_500_000, 'GBP')).toBe('£1.5m');
		expect(lineLabel(500_000, 'GBP')).toBe('£500k');
		expect(lineLabel(100_000_000, 'INR')).toBe('₹10 crore');
		expect(lineLabel(25_000_000, 'INR')).toBe('₹2.5 crore');
		expect(lineLabel(5_000_000, 'INR')).toBe('₹50 lakh');
		expect(lineLabel(2_000_000, 'USD')).toBe('$2m');
		expect(lineLabel(1_500_000, 'EUR')).toBe('€1.5m');
	});

	it('places a day or a month as the board does: years from today, a later day of today’s month ahead of it', () => {
		expect(yearsTo('2026-10-26', '2030-07-05')).toBeCloseTo(2030 + 6 / 12 + 4 / 365 - (2026 + 9 / 12 + 25 / 365), 10);
		expect(yearsTo('2026-10-26', '2027-06')).toBeCloseTo(0.5982, 3);
		expect(yearsTo('2026-12-02', '2026-12-10')).toBeCloseTo(8 / 365, 10);
	});
});

describe('MA-380 AC4: the Projection starts where Home’s hero stands', () => {
	it('MA-380 AC4: the Projection starts at Home’s hero, in pounds and rupees, and moves with it (fixes MA-365)', () => {
		// Home's hero is `netWorth(h, currency)` (sums.ts, MA-380): the start is read against it and against the oracle.
		const both = (h: StubHousehold) => {
			const at = (c: 'GBP' | 'INR') => ({
				start: buildProjection(h, 20, 'today', c).hero.from.amount,
				hero: String(netWorth(h, c))
			});
			return { GBP: at('GBP'), INR: at('INR') };
		};
		// on the default household: the start is Home's hero, the oracle's own net worth
		const h = new StubHousehold();
		const before = both(h);
		expect(before.GBP.start).toBe(String(expectAt('start').net_gbp));
		expect(before.INR.start).toBe(String(expectAt('start').net_inr));
		for (const c of ['GBP', 'INR'] as const) expect(before[c].start).toBe(before[c].hero);
		// still equal after the chat's first record
		h.add(monzoSavings(String(SCENES.first_record.record.value), [h.me]), AT, 'added in the chat');
		const added = both(h);
		expect(added.GBP.start).toBe(String(expectAt('after_first_record').net_gbp));
		for (const c of ['GBP', 'INR'] as const) expect(added[c].start).toBe(added[c].hero);
		// one asset raised by £1,000 on a copy of the set: the hero and the start move by exactly £1,000
		const raised = new StubHousehold({
			figures: figuresWith((set) => {
				const target = set.assets.find((a) => a.ccy === 'GBP' && a.stale !== true && typeof a.value === 'number');
				if (!target) throw new Error('No pound asset to raise.');
				target.value += 1000;
			})
		});
		const moved = both(raised);
		expect(Number(moved.GBP.start) - Number(before.GBP.start)).toBe(1000);
		expect(Number(moved.GBP.hero) - Number(before.GBP.hero)).toBe(1000);
		for (const c of ['GBP', 'INR'] as const) expect(moved[c].start).toBe(moved[c].hero);
	});

	it('MA-380 AC2: reads the run, year 0 and the assumptions from the household’s own future plans', () => {
		expect(misses(new StubHousehold())).toEqual([]);
		const planted = plansWith((set: FuturePlans) => {
			const year = set.base.fan.find((r) => r.year === BASE + 20);
			if (year) year.p50 += 1000;
		});
		expect(misses(new StubHousehold({ plans: planted }))).toEqual([`fan ${String(BASE + 20)}`]);
	});
});

describe('the Projection in pounds of each year, to 20 years', () => {
	const p = buildProjection(new StubHousehold(), 20, 'nominal', 'GBP');
	const end = fanYear('base', BASE + 20);
	const start = expectAt('start').net_gbp;

	it('says what it is drawn in and which run it is', () => {
		expect(p.head).toBe(`Net worth over the next 20 years, in the pounds of each year · the engine’s run, ${RUN}`);
		expect(p.empty).toBe(false);
		expect([p.horizon, p.money, p.currency]).toEqual([20, 'nominal', 'GBP']);
	});

	it('leads with the middle path in twenty years and where 8 in 10 runs end', () => {
		expect(p.hero).toEqual({
			over: `Middle path in ${String(BASE + 20)}`,
			mid: { amount: String(end.p50), currency: 'GBP' },
			from: { amount: String(start), currency: 'GBP' },
			low: { amount: String(end.p10), currency: 'GBP' },
			high: { amount: String(end.p90), currency: 'GBP' }
		});
	});

	it('draws the fan from today’s net worth through the run’s years, on a scale that holds it', () => {
		expect(p.fan.points).toHaveLength(21);
		expect(p.fan.points[0]).toEqual({ year: BASE, low: String(start), mid: String(start), high: String(start) });
		const ten = fanYear('base', BASE + 10);
		expect(p.fan.points[10]).toEqual({
			year: BASE + 10,
			low: String(ten.p10),
			mid: String(ten.p50),
			high: String(ten.p90)
		});
		expect(Number(p.fan.max)).toBeGreaterThan(end.p90);
		expect(p.fan.lines.length).toBeGreaterThanOrEqual(2);
		expect(p.fan.lines.every((l) => l.label === lineLabel(Number(l.amount), 'GBP'))).toBe(true);
		expect(p.fan.axis).toEqual([
			{ label: 'Today', at: 0 },
			{ label: String(BASE + 5), at: 0.25, minor: true },
			{ label: String(BASE + 10), at: 0.5 },
			{ label: String(BASE + 15), at: 0.75, minor: true },
			{ label: String(BASE + 20), at: 1 }
		]);
	});

	it('marks the milestones and the one-off plan items on the line, each by its shape, each once', () => {
		const ids = p.fan.marks.map((m) => m.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(p.fan.marks).toHaveLength(within(20).length + 2);
		expect(p.fan.marks.filter((m) => m.shape === 'square').map((m) => m.id)).toEqual(['extension', 'car2']);
		expect(p.fan.marks.filter((m) => m.label).map((m) => [m.id, m.label])).toEqual([
			[hdfcEnds?.when, 'HDFC loan ends']
		]);
		const dot = (what: RegExp) =>
			p.fan.marks.find((m) => m.id === PLANS.milestones.find((x) => what.test(x.what))?.when);
		expect(dot(/paid off$/)?.shape).toBe('dot');
		expect(dot(/matures$/)?.shape).toBe('tick');
		expect(p.fan.marks.every((m) => m.at > 0 && m.at <= 20)).toBe(true);
	});

	it('gives a screen reader the board’s sentence, and another while amounts are hidden', () => {
		expect(p.fan.aria).toBe(
			`Net worth to ${String(BASE + 20)}: the middle path from ${pounds(start)} to ${pounds(end.p50)}, with 8 in 10 runs between ${pounds(end.p10)} and ${pounds(end.p90)}; milestones listed below.`
		);
		expect(p.fan.ariaPrivate).toBe(
			`Net worth to ${String(BASE + 20)}: amounts hidden in privacy mode; milestones listed below.`
		);
	});

	it('lists the milestones within the horizon in the set’s words, with what each pays or frees', () => {
		const set = within(20);
		expect(p.milestones.map((m) => m.title)).toEqual(set.map((m) => m.what.replace(/'/g, '’')));
		expect(p.milestones.map((m) => m.when)).toEqual(set.map((m) => `${shortDay(m.when)} ${m.when.slice(0, 4)}`));
		const paying = set.findIndex((m) => m.amount?.startsWith('£'));
		expect(p.milestones[paying]?.fig).toEqual({
			amount: set[paying]?.amount?.replace(/[£,]/g, ''),
			currency: 'GBP'
		});
		const freeing = set.findIndex((m) => m.frees?.startsWith('₹'));
		expect(p.milestones[freeing]?.noteFig).toEqual({
			amount: set[freeing]?.frees?.replace(/[₹,]|( a month)$/g, ''),
			currency: 'INR',
			pre: 'frees ',
			post: ' a month'
		});
		expect(p.milestones.find((m) => m.title.endsWith('rate ends'))?.note).toBe('then a variable rate');
	});

	it('lists the plan items, an admin’s to correct', () => {
		expect(p.plan.aside).toBe('yours to change, as an admin');
		expect(p.plan.canAdd).toBe(true);
		expect(p.plan.note).toBeUndefined();
		const [extension, bonus, car] = [setItem('extension'), setItem('bonus'), setItem('car2')];
		expect(p.plan.items.map((i) => [i.icon, i.title, i.when, `${i.fig.pre ?? ''}${i.fig.amount}`])).toEqual([
			['construction', extension.what, `Once, ${monthLabel(extension.when)}`, `−${String(-extension.amount)}`],
			[
				'gift',
				bonus.what.replace(/'/g, '’'),
				`Every March, ${bonus.when.slice(0, 4)} to ${(bonus.until ?? '').slice(0, 4)}`,
				`+${String(bonus.amount)}`
			],
			['car', car.what, `Once, ${monthLabel(car.when)}`, `−${String(-car.amount)}`]
		]);
		expect(plan(p, 'bonus').edit).toMatchObject({
			kind: 'rate',
			field: 'Grows each year',
			unit: '% a year',
			before: { text: 'No growth' },
			hint: `Salaries grow ${pct(PLANS.settings.salary_growth)} a year in the run.`
		});
		expect(plan(p, 'bonus').edit?.current).toBeUndefined();
		expect(plan(p, 'extension').edit).toMatchObject({
			kind: 'amount',
			title: `${extension.what} · −${pounds(-extension.amount)} once, ${monthLabel(extension.when)}`,
			lead: '−£',
			sign: '−',
			currency: 'GBP',
			current: String(-extension.amount)
		});
	});

	it('gives one assumption per growth class and one for the pot, each with its source, as the set holds them', () => {
		expect(p.assumptions.groups.map((g) => g.title)).toEqual(['Growth, a year', 'Each month’s surplus']);
		expect(rows(p).map((r) => [r.id, r.name, r.value, r.source.label])).toEqual(
			PLANS.assumptions.map((a) => [a.id, a.name, a.rate === null ? 'Each its own' : pct(a.rate), a.source])
		);
		expect(p.assumptions.groups[1]?.rows.map((r) => r.id)).toEqual(['pot']);
		expect(p.assumptions.locked).toBe(false);
		expect(p.assumptions.note).toBe('Click a figure to correct it. Only an admin can; each change is audited.');
		if (!RATED || !UNRATED) throw new Error('The set has no rated and unrated class.');
		expect(row(p, RATED.id).edit).toEqual({
			target: 'assumption',
			id: RATED.id,
			kind: 'rate',
			title: RATED.name,
			field: `A year · now ${pct(RATED.rate ?? 0)}, ${RATED.source.charAt(0).toLowerCase()}${RATED.source.slice(1)}`,
			unit: '%',
			current: pct(RATED.rate ?? 0).slice(0, -1),
			before: { text: pct(RATED.rate ?? 0) }
		});
		// a class whose figures are each its own contract's is said, not corrected here
		expect(row(p, UNRATED.id).edit).toBeUndefined();
	});

	it('offers the board’s three questions, and says the figures are illustrative', () => {
		expect(p.chips).toEqual([
			'What if we buy a second flat?',
			'What if the plan items fall away?',
			'What moves the line most?'
		]);
		expect(p.foot).toMatch(/^Illustrative figures from household-v5\. A projection, not a promise/);
	});
});

describe('the other horizons', () => {
	it('30 years runs to the run’s last year, and names the mortgage’s end and the first to retire', () => {
		const p = buildProjection(new StubHousehold(), 30, 'nominal', 'GBP');
		const end = fanYear('base', BASE + 30);
		expect(p.hero.over).toBe(`Middle path in ${String(BASE + 30)}`);
		expect([p.hero.low.amount, p.hero.mid.amount, p.hero.high.amount]).toEqual([end.p10, end.p50, end.p90].map(String));
		expect(Number(p.fan.max)).toBeGreaterThan(end.p90);
		expect(p.fan.marks.filter((m) => m.label).map((m) => [m.id, m.label])).toEqual([
			[mortgageEnds?.when, 'Mortgage paid off'],
			[firstRetires?.when, firstRetires?.what.replace(/ \(made up\)$/, '')]
		]);
		expect(p.milestones).toHaveLength(within(30).length);
		expect(p.fan.axis.filter((t) => !t.minor).map((t) => t.label)).toEqual(
			['Today', BASE + 10, BASE + 20, BASE + 30].map(String)
		);
	});

	it('5 and 10 years cut the same run short', () => {
		const five = buildProjection(new StubHousehold(), 5, 'nominal', 'GBP');
		expect(five.hero.mid.amount).toBe(String(fanYear('base', BASE + 5).p50));
		expect(five.fan.points).toHaveLength(6);
		expect(five.milestones).toHaveLength(within(5).length);
		expect(five.fan.marks.filter((m) => m.shape === 'square').map((m) => m.id)).toEqual(['extension', 'car2']);
		expect(five.fan.axis.map((t) => t.label)).toEqual(['Today', ...[1, 2, 3, 4, 5].map((n) => String(BASE + n))]);
		const ten = buildProjection(new StubHousehold(), 10, 'nominal', 'GBP');
		expect(ten.hero.mid.amount).toBe(String(fanYear('base', BASE + 10).p50));
		expect(ten.fan.axis.map((t) => t.label)).toEqual(['Today', String(BASE + 5), String(BASE + 10)]);
	});
});

describe('today’s money and rupees, derived as board P3 derives them', () => {
	const h = new StubHousehold();
	const end = fanYear('base', BASE + 20);
	const ecb = `(ECB, ${dayLabel(h.rates.day)})`;

	it('rupees at today’s prices: each year’s pounds over UK inflation, at today’s rate, to the lakh', () => {
		const p = buildProjection(h, 20, 'today', 'INR');
		expect(p.head).toBe(
			`In rupees at ${String(BASE)} prices: today’s money, at ${rateText('INR', h.rates)} to the pound ${ecb} · the engine’s run, ${RUN}`
		);
		expect(p.hero.over).toBe(`Middle path in ${String(BASE + 20)}, in today’s money`);
		expect(p.hero.from).toEqual({ amount: String(expectAt('start').net_inr), currency: 'INR' });
		const lakh = (v: number) => String(Math.round(((v / (1 + UK) ** 20) * FX) / 1e5) * 1e5);
		expect([p.hero.low.amount, p.hero.mid.amount, p.hero.high.amount]).toEqual([end.p10, end.p50, end.p90].map(lakh));
		expect(p.fan.lines.every((l) => /^₹[\d.]+ (?:crore|lakh)$/.test(l.label))).toBe(true);
		expect(p.fan.marks.some((m) => m.label)).toBe(false);
		// the milestones and plan items keep their own currency, as the records do
		const first = within(20)[0];
		expect(p.milestones[0]?.fig?.currency).toBe(first?.amount?.startsWith('₹') ? 'INR' : 'GBP');
	});

	it('pounds at today’s prices take UK inflation out of each year', () => {
		const p = buildProjection(h, 20, 'today', 'GBP');
		expect(p.head).toBe(
			`Net worth over the next 20 years, in pounds at ${String(BASE)} prices: today’s money · the engine’s run, ${RUN}`
		);
		expect(p.hero.mid.amount).toBe(String(Math.round(end.p50 / (1 + UK) ** 20 / 1000) * 1000));
		expect(p.hero.from.amount).toBe(String(expectAt('start').net_gbp));
	});

	it('the rupees of each year carry India’s inflation in place of the UK’s', () => {
		const p = buildProjection(h, 20, 'nominal', 'INR');
		expect(p.head).toBe(
			`Net worth over the next 20 years, in the rupees of each year, from ${rateText('INR', h.rates)} to the pound today ${ecb} · the engine’s run, ${RUN}`
		);
		expect(p.hero.mid.amount).toBe(String(Math.round((end.p50 * FX * ((1 + INDIA) / (1 + UK)) ** 20) / 1e5) * 1e5));
	});
});

describe('dollars and euros (MA-213)', () => {
	const h = new StubHousehold();
	const end = fanYear('base', BASE + 20);
	const ecb = `(ECB, ${dayLabel(h.rates.day)})`;
	const per = (c: DisplayCurrency) => Number(h.rates.perPound[c]);

	it('MA-213 AC1: dollars at today’s prices: the pound figure at today’s rate, starting from Home’s own figure', () => {
		const p = buildProjection(h, 20, 'today', 'USD');
		expect(p.head).toBe(
			`In dollars at ${String(BASE)} prices: today’s money, at ${rateText('USD', h.rates)} to the pound ${ecb} · the engine’s run, ${RUN}`
		);
		expect(p.hero.from).toEqual({ amount: String(netWorth(h, 'USD')), currency: 'USD' });
		expect(p.hero.mid).toEqual({
			amount: String(Math.round(((end.p50 / (1 + UK) ** 20) * per('USD')) / 1000) * 1000),
			currency: 'USD'
		});
		expect(p.fan.currency).toBe('USD');
		expect(p.fan.marks.filter((m) => m.label).map((m) => m.label)).toEqual(['HDFC loan ends']);
	});

	it('MA-213 AC1: the euros of each year hold today’s rate, and say so, the figure set having no euro-area inflation', () => {
		const p = buildProjection(h, 20, 'nominal', 'EUR');
		expect(p.head).toBe(
			`Net worth over the next 20 years, in the euros of each year, at today’s ${rateText('EUR', h.rates)} to the pound throughout ${ecb} · the engine’s run, ${RUN}`
		);
		expect(p.hero.from).toEqual({ amount: String(netWorth(h, 'EUR')), currency: 'EUR' });
		expect(p.hero.mid.amount).toBe(String(Math.round((end.p50 * per('EUR')) / 1000) * 1000));
	});
});

describe('who may change it', () => {
	it('a member who is not an admin sees every figure, a lock and no edit', () => {
		if (!OTHER) throw new Error('The set has no member but its admin.');
		const p = buildProjection(new StubHousehold({ me: OTHER.id }), 20, 'nominal', 'GBP');
		expect(p.assumptions.locked).toBe(true);
		expect(p.assumptions.note).toBe(
			`Only an admin changes these; ${ADMIN.name} is one. Ask about any of them in the chat.`
		);
		expect(rows(p).every((r) => r.edit === undefined)).toBe(true);
		expect(p.plan.items.every((i) => i.edit === undefined)).toBe(true);
		expect(p.plan.aside).toBe(`${ADMIN.name}’s, the admin’s`);
		expect(p.plan.canAdd).toBe(false);
		expect(p.plan.note).toBe(
			`Plan items are ${ADMIN.name}’s, the admin’s. You see them on the line; ask a what-if in the chat to try your own.`
		);
		expect(p.hero.mid.amount).toBe(String(fanYear('base', BASE + 20).p50));
	});

	it('an empty household is flagged, so the page draws no fan', () => {
		expect(buildProjection(new StubHousehold({ empty: true }), 20, 'nominal', 'GBP').empty).toBe(true);
	});
});

describe('a correction in place', () => {
	if (!RATED) throw new Error('The set has no rated class.');
	const was = pct(RATED.rate ?? 0);
	const source = `${RATED.source.charAt(0).toLowerCase()}${RATED.source.slice(1)}`;

	it('an assumption: the row shows the new figure, who set it and what it was; the audit line follows', () => {
		const h = new StubHousehold();
		const before = buildProjection(h, 20, 'nominal', 'GBP');
		correctProjection(h, { target: 'assumption', id: RATED.id, value: '7.50' }, AT);
		const p = buildProjection(h, 20, 'nominal', 'GBP');
		expect(row(p, RATED.id)).toMatchObject({
			value: '7.5%',
			source: { kind: 'member', label: `Set by ${ADMIN.name}` },
			why: `was ${was}, ${source}`
		});
		expect(row(p, RATED.id).edit).toMatchObject({
			field: `A year · now 7.5%, set by ${ADMIN.name}`,
			current: '7.5',
			before: { text: '7.5%' }
		});
		expect(p.assumptions.saved).toEqual({
			audit: `Audit · ${RATED.name} · ${was} → 7.5% a year · ${ADMIN.name} · ${DAY} ${timeOf(AT)} · in place`,
			follow: 'The Projection runs again with it.',
			id: RATED.id
		});
		expect(p.plan.saved).toBeUndefined();
		// the stub holds one stored run and no engine: nothing on the fan moves, and no figure is made up
		expect(p.fan).toEqual(before.fan);
		expect(p.hero).toEqual(before.hero);
	});

	it('a second correction to the same figure says what the first one set', () => {
		const h = new StubHousehold();
		correctProjection(h, { target: 'assumption', id: RATED.id, value: '7.5' }, AT);
		correctProjection(h, { target: 'assumption', id: RATED.id, value: '8' }, AT);
		const p = buildProjection(h, 20, 'nominal', 'GBP');
		expect(row(p, RATED.id).why).toBe(`was 7.5%, set by ${ADMIN.name}`);
		expect(p.assumptions.saved?.audit).toContain(`${RATED.name} · 7.5% → 8% a year`);
	});

	it('a recurring plan item: its growth, as board P6 draws it', () => {
		const h = new StubHousehold();
		const bonus = setItem('bonus');
		const title = bonus.what.replace(/'/g, '’');
		correctProjection(h, { target: 'plan', id: 'bonus', value: '3.5' }, AT);
		const p = buildProjection(h, 20, 'nominal', 'GBP');
		expect(plan(p, 'bonus')).toMatchObject({
			when: `Every March, ${bonus.when.slice(0, 4)} to ${(bonus.until ?? '').slice(0, 4)} · grows 3.5% a year`,
			fig: { amount: String(bonus.amount), currency: 'GBP', pre: '+' },
			corrected: { by: `Corrected by ${ADMIN.name}`, was: 'was no growth' }
		});
		expect(plan(p, 'bonus').edit).toMatchObject({ current: '3.5', before: { text: '3.5% a year' } });
		expect(p.plan.saved?.audit).toBe(
			`Audit · ${title} · growth none → 3.5% a year · ${ADMIN.name} · ${DAY} ${timeOf(AT)} · in place`
		);
		expect(p.assumptions.saved).toBeUndefined();
		correctProjection(h, { target: 'plan', id: 'bonus', value: '4' }, AT);
		const again = buildProjection(h, 20, 'nominal', 'GBP');
		expect(plan(again, 'bonus').corrected?.was).toBe('was 3.5% a year');
		expect(again.plan.saved?.audit).toContain('growth 3.5% a year → 4% a year');
	});

	it('a one-off plan item: its amount, which stays a spend', () => {
		const h = new StubHousehold();
		const extension = setItem('extension');
		const raised = -extension.amount + 5000;
		correctProjection(h, { target: 'plan', id: 'extension', value: String(raised) }, AT);
		const p = buildProjection(h, 20, 'nominal', 'GBP');
		expect(plan(p, 'extension')).toMatchObject({
			fig: { amount: String(raised), currency: 'GBP', pre: '−' },
			corrected: {
				by: `Corrected by ${ADMIN.name}`,
				was: 'was',
				wasFig: { amount: String(-extension.amount), currency: 'GBP', pre: '−' }
			}
		});
		expect(p.plan.saved?.audit).toContain(
			`${extension.what} · amount −${pounds(-extension.amount)} → −${pounds(raised)}`
		);
	});

	it('is refused for a member who is not an admin, an unknown figure, and a value that is not a new one', () => {
		if (!OTHER || !UNRATED) throw new Error('The set has no other member, or no unrated class.');
		const member = new StubHousehold({ me: OTHER.id });
		expect(() => {
			correctProjection(member, { target: 'assumption', id: RATED.id, value: '7.5' }, AT);
		}).toThrow(/Only an admin/);
		expect(member.corrections).toEqual([]);
		const h = new StubHousehold();
		for (const [target, id, value] of [
			['assumption', 'nothing', '7.5'],
			['plan', 'nothing', '7.5'],
			['assumption', RATED.id, 'lots'],
			['assumption', RATED.id, was.slice(0, -1)],
			['assumption', UNRATED.id, '7.5'],
			['plan', 'extension', String(-setItem('extension').amount)]
		] as const) {
			expect(() => {
				correctProjection(h, { target, id, value }, AT);
			}).toThrow();
		}
		expect(h.corrections).toEqual([]);
	});
});
