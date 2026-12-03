/** The stubbed Budget forecast on household-v5's future plans (MA-262, MA-380). Every figure is checked against the
 * oracle (`forecastOf`, `forecastYear`, `PLANS`): each year's and month's lines as the generator wrote them, and the
 * evening's runs R1, R2 and W. Words stay literals, with figures put in through `formatMoney`. */
import { describe, expect, it } from 'vitest';
import { budgetForecastQuery, wealthKeys } from '#lib/api/queries.ts';
import { rateText } from '#lib/formatting/fx.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { BudgetForecast, ForecastLine, Said } from '#lib/wealth/forecast.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { HORIZONS } from '#lib/wealth/projection.ts';
import { FORECAST_RUNS, amountFig, buildBudgetForecast, forecastRunOf, type ForecastRun } from './forecast.ts';
import { PLANS, type ForecastYear } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { adminOf, forecastOf, forecastYear, nonAdmins, plansWith } from './oracle.ts';
import { StubWealthSource } from './source.ts';

/** An amount as the door writes it, with the words that travel with it. */
const shown = (f: Fig) => `${f.pre ?? ''}${formatMoney(f.amount, f.currency, { whole: true })}${f.post ?? ''}`;
const words = (parts: Said[]) => parts.map((p) => p.text ?? (p.fig ? shown(p.fig) : '')).join('');
const signed = (f: Fig) => Number(f.amount) * (f.pre?.includes('−') ? -1 : 1);
const gbp = (n: number) => shown(amountFig(n, 'GBP'));
const curly = (t: string) => t.replace(/'/g, '’');
const line = (f: BudgetForecast, id: string): ForecastLine => {
	const found = f.year.lines.find((l) => l.id === id);
	if (!found) throw new Error(`no line ${id}`);
	return found;
};
const ADMIN = adminOf();
const OTHER = nonAdmins()[0]?.id ?? '';
const FLOOR = PLANS.settings.floor_gbp_month;
const R1_WHEN = PLANS.runs.R1.when;
const admin = () => new StubHousehold();
const r1 = (year?: number) => buildBudgetForecast(admin(), 'R1', 20, 'nominal', 'GBP', year);
const years = (run: ForecastRun, from: number, to: number) =>
	forecastOf(run).years.filter((y) => y.year >= from && y.year <= to);
/** The last year anyone in the household earns a salary, read from the run: a member's name among its incomes. */
const FLOOR_TO = Math.max(
	...forecastOf('R1')
		.years.filter((y) => ADMIN.name in y.income || nonAdmins().some((m) => m.name in y.income))
		.map((y) => y.year)
);
/** The year the chart leads with: the first with cash below zero, else the leanest while the floor holds. */
function leads(rows: readonly ForecastYear[]): number {
	const short = rows.find((r) => r.cash_negative !== null);
	if (short) return short.year;
	const held = rows.filter((r) => r.year <= FLOOR_TO);
	return held.reduce((a, r) => (r.lowest_surplus < a.lowest_surplus ? r : a)).year;
}
const FIRST = 2027;
const LAST20 = FIRST + 19;

/** What a forecast built on a household misses of the oracle's R1, year by year: none on v5. */
function misses(h: StubHousehold): string[] {
	const out: string[] = [];
	for (const y of years('R1', FIRST, LAST20)) {
		const f = buildBudgetForecast(h, 'R1', 20, 'nominal', 'GBP', y.year);
		if (signed(f.year.surplus) !== y.surplus) out.push(`surplus ${String(y.year)}`);
	}
	return out;
}

describe('MA-380 AC2: the forecast reads the household’s own future plans', () => {
	it('MA-380 AC2: adds each year up to the oracle’s surplus, and names a year that does not', () => {
		expect(misses(admin())).toEqual([]);
		const planted = plansWith((set) => {
			const y = set.forecast.R1.years.find((r) => r.year === 2031);
			if (y) y.income = { ...y.income, [ADMIN.name]: (y.income[ADMIN.name] ?? 0) + 1000 };
		});
		expect(misses(new StubHousehold({ plans: planted }))).toEqual(['surplus 2031']);
	});
});

describe('the picked board’s state: the schooling just saved (R1, 20:43)', () => {
	const f = r1();
	const rows = years('R1', FIRST, LAST20);
	const sel = leads(rows);

	it('leads with the first year cash runs short, else the leanest, at 20 years in pounds of each year', () => {
		expect(f.selected).toBe(sel);
		expect(f.years).toEqual(Array.from({ length: 20 }, (_, i) => FIRST + i));
		expect(f.head).toBe(`Each year to ${String(LAST20)}, in pounds of each year · the engine’s run, ${R1_WHEN}`);
		expect(f.empty).toBe(false);
		expect(f.pot).toBeUndefined();
	});

	it('MA-380 AC2: in a run where cash never runs short and no month is under the floor, leads with the leanest year', () => {
		const calm = plansWith((p) => {
			for (const y of p.forecast.R1.years) {
				y.cash_negative = null;
				y.below_floor = 0;
				y.below_floor_months = [];
			}
		});
		const h = new StubHousehold({ plans: calm });
		const f = buildBudgetForecast(h, 'R1', 20, 'nominal', 'GBP');
		const salaried = f.years.filter((y) => y <= FLOOR_TO);
		const rows = calm.forecast.R1.years.filter((y) => salaried.includes(y.year));
		const leanest = rows.reduce((a, r) => (r.lowest_surplus < a.lowest_surplus ? r : a));
		expect(f.selected).toBe(leanest.year);
		expect(f.chart.aria).toContain('No year in view is below it.');
		expect(f.chart.cashStrip).toBe(false);
		const late = buildBudgetForecast(h, 'R1', 30, 'nominal', 'GBP');
		expect(
			late.chart.notes.some((n) => words(n.said).endsWith(`Cash stays above zero to ${String(late.years.at(-1))}.`))
		).toBe(true);
	});

	it('draws each year’s leanest month against the floor, the years below it flagged and the far ones broken', () => {
		const { chart } = f;
		expect(chart.title).toBe('Your leanest month, each year');
		expect(chart.sub).toBe(`${String(FIRST)} to ${String(LAST20)} · against your floor`);
		expect(chart.bars).toHaveLength(20);
		expect(chart.bars.filter((b) => b.tone === 'lo').map((b) => b.year)).toEqual(
			rows.filter((r) => r.below_floor > 0).map((r) => r.year)
		);
		expect(chart.bars.filter((b) => b.capTop).map((b) => b.year)).toEqual(
			rows.filter((r) => r.lowest_surplus > 4000).map((r) => r.year)
		);
		expect(chart.bars.filter((b) => b.capFoot).map((b) => b.year)).toEqual(
			rows.filter((r) => r.lowest_surplus < -1000).map((r) => r.year)
		);
		expect(chart.bars.filter((b) => b.cashBelow).map((b) => b.year)).toEqual(
			rows.filter((r) => r.cash_negative !== null).map((r) => r.year)
		);
		const y29 = forecastYear('R1', 2029);
		const lean = chart.bars.find((b) => b.year === 2029);
		expect(lean && shown(lean.fig)).toBe(gbp(y29.lowest_surplus));
		expect(lean?.floorAt).toBeUndefined();
		expect(lean?.aria).toBe(
			`2029: leanest month ${gbp(y29.lowest_surplus)}, in ${y29.lowest_month}; below your floor in ${String(y29.below_floor)} months`
		);
		expect(lean?.ariaPrivate).toContain('leanest month hidden');
		expect(chart.grid.map((g) => [g.label, g.kind])).toEqual([
			['£4k', 'line'],
			['£2k', 'line'],
			['£500', 'floor'],
			['£0', 'zero'],
			['−£1k', 'foot']
		]);
		expect(chart.axis.map((a) => a.label)).toEqual([0, 4, 9, 14, 19].map((n) => String(FIRST + n)));
		const below = rows.flatMap((r) => r.below_floor_months);
		expect(chart.flags.map((x) => `${x.text} ${words(x.said)}`)).toEqual([
			`▼ Below your floor in ${String(below.length)} months, ${below[0] ?? ''} to ${below.at(-1) ?? ''}`
		]);
		expect(chart.legend.map((l) => l.text)).toEqual([
			'At or above your floor',
			'▼ Below it',
			`Your floor, £${String(FLOOR)} a month`,
			`${String(sel)}, selected`,
			'Cash below zero in the year'
		]);
		expect(chart.cashStrip).toBe(true);
		const y30 = forecastYear('R1', 2030);
		expect(chart.aria).toContain(`Below it in 2027, ${gbp(forecastYear('R1', 2027).lowest_surplus)}; `);
		expect(chart.aria).toContain(`2030, ${gbp(y30.lowest_surplus)}`);
		expect(chart.ariaPrivate).not.toMatch(/£\d/);
	});

	it('gives 2029’s lines, which add up to its surplus', () => {
		const f29 = r1(2029);
		const y = f29.year;
		const set = forecastYear('R1', 2029);
		expect(y.title).toBe('2029');
		expect(y.chip).toEqual({ text: `▼ ${String(set.below_floor)} months below your floor`, alert: true });
		expect(y.meta).toBe('Jan to Dec, in pounds of 2029 · tap a figure to see what makes it');
		const income = Object.entries(set.income);
		expect(shown(line(f29, 'income').fig)).toBe(gbp(income.reduce((a, [, v]) => a + v, 0)));
		expect(words(line(f29, 'income').sub)).toBe(income.map(([n, v]) => `${curly(n)} ${gbp(v)}`).join(' · '));
		expect(shown(line(f29, 'spend').fig)).toBe(gbp(-Object.values(set.spend).reduce((a, v) => a + v, 0)));
		expect(line(f29, 'spend').traced).toBe(true);
		expect(line(f29, 'sip').title).toBe('SIP and premiums');
		expect(words(line(f29, 'sip').sub)).toBe(
			`Parag Parikh ${gbp(set.sip)} · the policies’ premiums ${gbp(set.premium)}`
		);
		const school = PLANS.plans.schooling;
		expect(words(line(f29, `plan-${school.what}`).sub)).toBe(
			`Your plan, saved at ${R1_WHEN.slice(-5)} · ${gbp(school.amount ?? 0)} a month from Jan 2029, ${String((school.growth?.pct ?? 0) * 100)}% a year`
		);
		expect(shown(line(f29, `plan-${school.what}`).fig)).toBe(gbp(set.plans[school.what] ?? 0));
		const other = Object.keys(set.plans).find((n) => n !== school.what) ?? '';
		expect(words(line(f29, `plan-${other}`).sub)).toBe('A plan of the household');
		expect(signed(y.surplus)).toBe(set.surplus);
		expect(y.negative).toBe(set.surplus < 0);
		expect(y.facts.map((x) => `${x.label}: ${words(x.said)}`)).toEqual([
			`Savings rate: ${set.savings_rate < 0 ? '−' : ''}${(Math.round(Math.abs(set.savings_rate) * 1000) / 10).toFixed(1)}%`,
			`Cash, end of December: ${gbp(set.closing_cash)}`,
			`Leanest month: ${set.lowest_month.slice(0, 3)}, ${gbp(set.lowest_surplus)}`
		]);
		expect(y.canCover).toBe(true);
		expect(y.lock).toBeUndefined();
	});

	it('gives 2029’s months, each flagged where the set has it under the floor, with the set’s events named', () => {
		const m = r1(2029).year.months;
		const set = forecastOf('R1').months_2029 ?? [];
		expect(m?.title).toBe('2029, month by month');
		expect(m?.sub).toBe('the surplus each month');
		expect(m?.rows.map((r) => [r.label, shown(r.fig), r.flagged])).toEqual(
			set.map((s) => [s.month.slice(0, 3), `${s.below_floor > 0 ? '▼ ' : ''}${gbp(s.surplus)}`, s.below_floor > 0])
		);
		const fd = set.findIndex((s) => 'Fixed deposit · SBI' in s.maturities);
		expect(words(m?.rows[fd]?.note ?? [])).toContain(
			`the SBI FD pays ${gbp(set[fd]?.maturities['Fixed deposit · SBI'] ?? 0)} into cash`
		);
		const quiet = set.findIndex(
			(s, i) =>
				s.below_floor > 0 &&
				Object.keys(s.one_offs).length === 0 &&
				Object.keys(s.maturities).length === 0 &&
				Object.keys(s.emis).every((n) => n in (set[i + 1]?.emis ?? {})) &&
				i > 0
		);
		if (quiet >= 0) expect(words(m?.rows[quiet]?.note ?? [])).toMatch(/below your floor|pay rises/);
	});

	it('traces a year’s spending to each category’s plan and its inflation key', () => {
		const t = f.trace;
		const set = forecastYear('R1', sel);
		expect(t.title).toBe(`${String(sel)}’s spending`);
		expect(signed(t.total)).toBe(-Object.values(set.spend).reduce((a, v) => a + v, 0));
		expect(t.rows).toHaveLength(PLANS.settings.categories.length);
		const [first] = PLANS.settings.categories;
		expect(
			`${t.rows[0]?.name ?? ''}: ${words(t.rows[0]?.sub ?? [])} = ${shown(t.rows[0]?.fig ?? amountFig(0, 'GBP'))}`
		).toBe(
			`${first?.category ?? ''}: ${gbp(first?.plan_today ?? 0)} a month in 2026 · UK 2.5% a year = ${gbp(-(set.spend[first?.category ?? ''] ?? 0))}`
		);
		expect(t.source).toBe(`The engine’s trace, run ${R1_WHEN}`);
		expect(t.totalLabel).toBe(`Spending in ${String(sel)}`);
	});

	it('opens another year when asked, its one-offs paid from cash or into it', () => {
		const f27 = r1(2027);
		const y = f27.year;
		const set = forecastYear('R1', 2027);
		expect(f27.selected).toBe(2027);
		expect(y.fromCash).toHaveLength(Object.keys(set.one_offs).length);
		const ext = PLANS.plan_items.find((p) => p.id === 'extension');
		expect(y.fromCash.find((x) => x.label === ext?.what)).toMatchObject({ sub: 'June, from cash' });
		expect(words(y.fromCash.find((x) => x.label === ext?.what)?.said ?? [])).toBe(gbp(ext?.amount ?? 0));
		const inflow = Object.entries(set.one_offs).find(([, n]) => n > 0);
		expect(y.fromCash.find((x) => x.label === curly(inflow?.[0] ?? ''))?.sub).toBe('into cash');
		expect(y.months).toBeUndefined();
		// a year outside the horizon is not offered: the chart's own year instead
		expect(buildBudgetForecast(admin(), 'R1', 5, 'nominal', 'GBP', 2040).selected).toBe(
			leads(years('R1', FIRST, FIRST + 4))
		);
	});
});

describe('every run’s every year', () => {
	it('adds its lines up to the figure set’s surplus, in pounds of each year', () => {
		for (const run of FORECAST_RUNS) {
			const all = buildBudgetForecast(admin(), run, 30, 'nominal', 'GBP');
			for (const year of all.years) {
				const f = buildBudgetForecast(admin(), run, 30, 'nominal', 'GBP', year);
				expect(signed(f.year.surplus), `${run} ${String(year)}`).toBe(forecastYear(run, year).surplus);
			}
		}
	});

	it('MA-213 AC4: adds its lines up to the surplus shown in each currency and in today’s money', () => {
		for (const [money, currency] of [
			['nominal', 'INR'],
			['today', 'GBP'],
			['today', 'INR'],
			['nominal', 'USD'],
			['today', 'USD'],
			['nominal', 'EUR'],
			['today', 'EUR']
		] as const) {
			for (const year of [2027, 2029, 2041, 2056]) {
				const f = buildBudgetForecast(admin(), 'R2', 30, money, currency, year);
				const total = f.year.lines.reduce((a, l) => a + signed(l.fig), 0);
				expect(signed(f.year.surplus)).toBe(total);
				expect(f.year.surplus.currency).toBe(currency);
				expect(-signed(f.trace.total)).toBe(-signed(line(f, 'spend').fig));
			}
		}
	});
});

describe('the horizons', () => {
	it('names the years the board names at each', () => {
		for (const h of HORIZONS) {
			const f = buildBudgetForecast(admin(), 'R1', h, 'nominal', 'GBP');
			expect(f.chart.bars).toHaveLength(h);
			expect(f.years[0]).toBe(FIRST);
		}
		const axis = (h: 5 | 10) => buildBudgetForecast(admin(), 'R1', h, 'nominal', 'GBP').chart.axis.map((a) => a.label);
		expect(axis(5)).toEqual([0, 1, 2, 3, 4].map((n) => String(FIRST + n)));
		expect(axis(10)).toEqual([0, 3, 6, 9].map((n) => String(FIRST + n)));
		const five = buildBudgetForecast(admin(), 'R1', 5, 'nominal', 'GBP');
		const below = years('R1', FIRST, FIRST + 4).flatMap((r) => r.below_floor_months);
		expect(words(five.chart.flags[0]?.said ?? [])).toBe(
			`in ${String(below.length)} months, ${below[0] ?? ''} to ${below.at(-1) ?? ''}`
		);
	});

	it('at 30 years reaches retirement: grey bars with no floor, and the floor a dash', () => {
		const f = buildBudgetForecast(admin(), 'R1', 30, 'nominal', 'GBP');
		const last = FIRST + 29;
		expect(f.head).toBe(`Each year to ${String(last)}, in pounds of each year · the engine’s run, ${R1_WHEN}`);
		expect(f.chart.axis.map((a) => a.label)).toEqual([0, 9, 19, 29].map((n) => String(FIRST + n)));
		const rt = f.chart.bars.filter((b) => b.tone === 'rt');
		expect(rt.map((b) => b.year)).toEqual(years('R1', FLOOR_TO + 1, last).map((y) => y.year));
		expect(rt.every((b) => b.floorAt === undefined)).toBe(true);
		expect(f.chart.grid.some((g) => g.kind === 'floor')).toBe(false);
		expect(f.chart.legend.map((l) => l.text)).toContain(
			`Your floor, £${String(FLOOR)} a month, while anyone earns a salary`
		);
		expect(f.chart.legend.map((l) => l.text)).toContain('Everyone retired: no floor');
		const retire = Object.entries(PLANS.settings.retire)
			.sort(([, a], [, b]) => a.localeCompare(b))
			.map(([id, ym]) => {
				const name = id === ADMIN.id ? ADMIN.name : (nonAdmins().find((m) => m.id === id)?.name ?? id);
				const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][
					Number(ym.slice(5)) - 1
				];
				return `${name} retires in ${month ?? ''} ${ym.slice(0, 4)}`;
			});
		const short = years('R1', FLOOR_TO + 1, last).find((r) => r.cash_negative !== null);
		expect(words(f.chart.notes.at(-1)?.said ?? [])).toBe(
			`${retire.join(' and ')}. Your floor holds while anyone in the household earns a salary, to Dec ${String(FLOOR_TO)}. From ${String(FLOOR_TO + 1)} the pensions pay ${String(PLANS.settings.pension_draw * 100)}% of their pots a year and the UK pot pays the rest of the budget, so the surplus can fall below £0: those years carry no floor, and only cash running out would be flagged. ${short ? `Cash goes below zero in ${short.cash_negative ?? ''}.` : `Cash stays above zero to ${String(last)}.`}`
		);
		expect(f.chart.aria).toContain(`From ${String(FLOOR_TO + 1)}, with everyone retired, there is no floor.`);
		const old = buildBudgetForecast(admin(), 'R1', 30, 'nominal', 'GBP', FLOOR_TO + 2).year;
		expect(old.chip).toEqual({ text: 'Retired: no floor', alert: false });
	});
});

describe('rupees and today’s money', () => {
	const sel = leads(years('R1', FIRST, LAST20));

	it('in rupees: each line at the year’s rate, the floor a dash on each bar, the axis in lakh', () => {
		const f = buildBudgetForecast(admin(), 'R1', 20, 'nominal', 'INR', 2029);
		const set = forecastYear('R1', 2029);
		expect(f.head).toBe(
			`Each year to ${String(LAST20)}, in rupees at each year’s projected rate · the engine’s run, ${R1_WHEN}`
		);
		expect(f.chart.grid.map((g) => g.label)).toEqual(['₹6 lakh', '₹3 lakh', '₹0', '−₹1 lakh']);
		expect(f.chart.wide).toBe(true);
		expect(f.chart.bars.every((b) => b.floorAt !== undefined)).toBe(true);
		expect(f.year.meta).toBe('Jan to Dec, in rupees, at 2029’s projected rate · tap a figure to see what makes it');
		// each part's rupees rounded, the line their sum
		const income = Object.values(set.income).reduce((a, v) => a + Math.round(v * set.fx_avg), 0);
		expect(signed(line(f, 'income').fig)).toBe(income);
		expect(words(f.chart.notes.at(-1)?.said ?? [])).toBe(
			`In rupees, each year at its average projected rate (£1 = ₹${PLANS.clock.fx.toFixed(2)} today, drifting with the inflation gap), so the £${String(FLOOR)} floor is a dash on each bar: ${shown(amountFig(Math.round(FLOOR * set.fx_avg), 'INR'))} in 2029.`
		);
		expect(f.chart.legend[2]?.text).toBe(`Your floor, £${String(FLOOR)} a month at each year’s rate`);
		expect(f.foot).toMatch(/rounded to the rupee/);
	});

	it('in today’s money: each line at the year’s deflator, the floor shrinking', () => {
		const f = buildBudgetForecast(admin(), 'R1', 20, 'today', 'GBP');
		const at = (y: number) => gbp(Math.round(FLOOR * forecastYear('R1', y).deflator));
		expect(f.head).toBe(`Each year to ${String(LAST20)}, in today’s pounds · the engine’s run, ${R1_WHEN}`);
		expect(f.year.meta).toBe('Jan to Dec, in today’s pounds · tap a figure to see what makes it');
		expect(words(f.chart.notes.at(-1)?.said ?? [])).toBe(
			`In today’s money: each year’s pounds at UK prices of 2026 (${String((PLANS.settings.inflation_keys.UK ?? 0) * 100)}% a year), so your floor, £${String(FLOOR)} in pounds of each year, shrinks as prices rise: a dash on each bar, ${at(sel)} in ${String(sel)} and ${at(LAST20)} in ${String(LAST20)}.`
		);
		expect(f.chart.legend[2]?.text).toBe(`Your floor, £${String(FLOOR)}, in today’s money`);
		expect(f.foot).toMatch(/deflator/);
		const inrToday = buildBudgetForecast(admin(), 'R1', 20, 'today', 'INR');
		expect(inrToday.head).toContain(`in today’s rupees, at ₹${PLANS.clock.fx.toFixed(2)} to the pound`);
		expect(inrToday.year.meta).toContain('in today’s rupees');
	});
});

describe('dollars and euros (MA-213)', () => {
	const h = admin();
	const usd = Number(h.rates.perPound.USD);

	it('MA-213 AC1: in dollars: each line at today’s rate, held and said so, the floor a dash, the axis in thousands', () => {
		const f = buildBudgetForecast(h, 'R1', 20, 'nominal', 'USD', 2029);
		const set = forecastYear('R1', 2029);
		expect(f.currency).toBe('USD');
		expect(f.head).toBe(
			`Each year to ${String(LAST20)}, in dollars at today’s ${rateText('USD', h.rates)} to the pound · the engine’s run, ${R1_WHEN}`
		);
		expect(f.chart.grid.map((g) => g.label)).toEqual(['$6k', '$3k', '$0', '−$2k']);
		expect(f.chart.wide).toBe(false);
		expect(f.chart.bars.every((b) => b.floorAt !== undefined)).toBe(true);
		expect(f.chart.bars.find((b) => b.year === 2029)?.fig).toEqual(
			amountFig(Math.round(set.lowest_surplus * usd), 'USD')
		);
		expect(words(f.chart.notes.at(-1)?.said ?? [])).toBe(
			`In dollars, each year at today’s rate, £1 = ${rateText('USD', h.rates)}, held for every year, so the £${String(FLOOR)} floor is a dash on each bar: ${shown(amountFig(Math.round(FLOOR * usd), 'USD'))} in 2029.`
		);
		expect(f.chart.legend[2]?.text).toBe(
			`Your floor, £${String(FLOOR)} a month at today’s ${rateText('USD', h.rates)} to the pound`
		);
		expect(f.year.meta).toBe('Jan to Dec, in dollars, at today’s rate · tap a figure to see what makes it');
		expect(f.foot).toBe(
			'Illustrative figures. Each line is the engine’s pounds at today’s rate, rounded to the dollar; the surplus is those lines added.'
		);
	});

	it('MA-213 AC1: in today’s euros: each line at the year’s deflator and today’s rate', () => {
		const f = buildBudgetForecast(h, 'R1', 20, 'today', 'EUR');
		expect(f.head).toBe(
			`Each year to ${String(LAST20)}, in today’s euros, at ${rateText('EUR', h.rates)} to the pound · the engine’s run, ${R1_WHEN}`
		);
		expect(f.chart.grid.map((g) => g.label)).toEqual(['€6k', '€3k', '€0', '−€2k']);
		expect(f.year.meta).toBe('Jan to Dec, in today’s euros · tap a figure to see what makes it');
		expect(f.chart.legend[2]?.text).toBe(`Your floor, £${String(FLOOR)}, in today’s money`);
		expect(f.foot).toMatch(/deflator at today’s rate, rounded to the euro/);
	});
});

describe('the evening’s later states', () => {
	it('after the pot (R2): the pot’s lines with the plans, its year by year', () => {
		const f = buildBudgetForecast(admin(), 'R2', 20, 'nominal', 'GBP');
		const rows = years('R2', FIRST, LAST20);
		expect(f.run).toBe(PLANS.runs.R2.when);
		expect(f.selected).toBe(leads(rows));
		expect(f.chart.bars.filter((b) => b.tone === 'lo').map((b) => b.year)).toEqual(
			rows.filter((r) => r.below_floor > 0).map((r) => r.year)
		);
		const drawn = rows.find((r) => r.from_pot > 0);
		if (!drawn) throw new Error('R2 draws nothing from the pot.');
		const y = buildBudgetForecast(admin(), 'R2', 20, 'nominal', 'GBP', drawn.year);
		expect(shown(line(y, 'from-pot').fig)).toBe(gbp(drawn.from_pot));
		expect(line(y, 'from-pot').title).toBe('From the School fees pot');
		expect(words(line(y, 'from-pot').sub)).toBe(
			`tops the surplus up to your floor, ${PLANS.rearrange.first} to ${PLANS.rearrange.last}`
		);
		expect(signed(y.year.surplus)).toBe(drawn.surplus);
		const y27 = buildBudgetForecast(admin(), 'R2', 20, 'nominal', 'GBP', 2027);
		const into = forecastYear('R2', 2027).to_pot;
		expect(words(line(y27, 'to-pot').sub)).toBe(`${gbp(into / 12)} a month, Dec 2026 to Dec 2028`);
		expect(shown(line(y27, 'to-pot').fig)).toBe(gbp(-into));
		const fills = forecastOf('R2').years.filter((r) => r.to_pot > 0);
		expect(f.pot?.title).toBe('The School fees pot, year by year');
		expect(f.pot?.rows.slice(0, fills.length).map((r) => [r.label, shown(r.fig)])).toEqual(
			fills.map((r) => [String(r.year), gbp(-r.to_pot)])
		);
		expect(words(f.pot?.rows[0]?.note ?? [])).toBe('into it, Dec');
		expect(f.pot?.totals.map((t) => `${t.label}: ${shown(t.fig)}`)[0]).toBe(
			`Into the pot: ${gbp(fills.reduce((a, r) => a + r.to_pot, 0))}`
		);
		const inr = buildBudgetForecast(admin(), 'R2', 20, 'nominal', 'INR');
		expect(inr.pot?.sub).toBe('Each year at its factor, as the lines beside it.');
	});

	it('as another member sees the wedding’s evening (W): the cash flag, the admin’s floor, no ways to cover it', () => {
		const f = buildBudgetForecast(new StubHousehold({ me: OTHER }), 'W', 20, 'nominal', 'GBP');
		const wedding = PLANS.evening2.wedding;
		const negative = wedding.negative_months;
		const worst = negative.reduce((a, m) => (m[1] < a[1] ? m : a));
		expect(f.run).toBe(`${PLANS.clock.day_label} ${wedding.undone.when}`);
		expect(f.selected).toBe(2027);
		expect(f.chart.sub).toBe(`${String(FIRST)} to ${String(LAST20)} · against ${ADMIN.name}’s floor`);
		expect(f.chart.flags.map((x) => `${x.text} ${words(x.said)}`).at(-1)).toBe(
			`▼ Cash below zero ${negative[0]?.[0] ?? ''} to ${negative.at(-1)?.[0] ?? ''}, at worst ${gbp(worst[1])} in ${worst[0]}`
		);
		expect(f.chart.cashStrip).toBe(true);
		expect(f.chart.legend.map((l) => l.text).slice(0, 3)).toEqual([
			`At or above ${ADMIN.name}’s floor`,
			'▼ Below it',
			`${ADMIN.name}’s floor, £${String(FLOOR)} a month`
		]);
		const ext = PLANS.plan_items.find((p) => p.id === 'extension');
		expect(words(f.chart.notes.at(-1)?.said ?? [])).toBe(
			`The wedding, ${gbp(wedding.plan.amount ?? 0)} in Mar 2027, and the extension, ${gbp(-(ext?.amount ?? 0))} in Jun 2027, are paid from cash, which runs out in ${negative[0]?.[0] ?? ''} and is back above zero in ${wedding.cash_back_above_zero}.`
		);
		const y = f.year;
		const set = forecastYear('W', 2027);
		expect(y.chip).toEqual({ text: `▼ Cash below zero from ${(set.cash_negative ?? '').slice(0, 3)}`, alert: true });
		expect(y.fromCash.find((x) => x.label === curly(wedding.plan.what))).toMatchObject({ sub: 'March, from cash' });
		expect(y.fromCash.at(-1)).toMatchObject({
			label: 'Cash, end of December',
			sub: 'after the surplus and the one-offs',
			alert: true
		});
		expect(words(y.fromCash.at(-1)?.said ?? [])).toBe(gbp(set.closing_cash));
		expect(y.facts.map((x) => x.label)).toEqual(['Savings rate', 'Leanest month']);
		expect(y.canCover).toBe(false);
		expect(y.lock).toBe(`Plans and the ways to cover them are ${ADMIN.name}’s. You can ask about them in the chat.`);
		expect(y.months?.sub).toBe('cash at the end of each month');
		const months = forecastOf('W').months_2027 ?? [];
		expect(y.months?.rows.map((r) => [r.label, shown(r.fig), r.flagged])).toEqual(
			months.map((m) => [
				m.month.slice(0, 3),
				`${m.closing_cash < 0 ? '▼ ' : ''}${gbp(m.closing_cash)}`,
				m.closing_cash < 0
			])
		);
		expect(words(y.months?.rows[2]?.note ?? [])).toContain('Wedding paid');
	});

	it('an admin is offered the ways to cover a year flagged for cash', () => {
		const f = buildBudgetForecast(admin(), 'W', 20, 'nominal', 'GBP');
		expect(f.year.canCover).toBe(true);
		expect(f.year.lock).toBeUndefined();
	});
});

describe('a household with no budget', () => {
	it('says so under the title', () => {
		const f = buildBudgetForecast(new StubHousehold({ empty: true }), 'R1', 20, 'nominal', 'GBP');
		expect(f.empty).toBe(true);
		expect(f.head).toBe('No budget yet');
	});
});

describe('which run the stub opens on', () => {
	it('reads it from the address', () => {
		const runs: [string, ForecastRun][] = [
			['?forecast=pot', 'R2'],
			[`?as=${OTHER}&forecast=wedding`, 'W'],
			['', 'R1'],
			['?forecast=other', 'R1']
		];
		for (const [search, run] of runs) expect(forecastRunOf(search)).toBe(run);
	});

	it('writes an amount with the board’s minus, and a lead before it', () => {
		expect(amountFig(-903, 'GBP')).toEqual({ amount: '903', currency: 'GBP', pre: '−' });
		expect(amountFig(9090, 'GBP', '+')).toEqual({ amount: '9090', currency: 'GBP', pre: '+' });
		expect(amountFig(500, 'INR')).toEqual({ amount: '500', currency: 'INR' });
	});
});

describe('the Budget forecast behind the seam', () => {
	it('is read through its query, one entry for each horizon, money, currency and year', async () => {
		const query = budgetForecastQuery(new StubWealthSource(admin()), 10, 'today', 'INR');
		expect(query.queryKey).toEqual(['wealth', 'forecast', 10, 'today', 'INR', 'first']);
		expect(query.queryKey.slice(0, 1)).toEqual(wealthKeys.all);
		const f = await query.queryFn();
		expect(f.horizon).toBe(10);
		expect(f.currency).toBe('INR');
		expect(wealthKeys.budgetForecast(20, 'nominal', 'GBP', 2031)).toEqual([
			'wealth',
			'forecast',
			20,
			'nominal',
			'GBP',
			2031
		]);
	});

	it('shows the run the session opened on', async () => {
		const pot = new StubWealthSource(admin(), undefined, 'R2');
		expect((await pot.budgetForecast(20, 'nominal', 'GBP')).run).toBe(PLANS.runs.R2.when);
		expect((await new StubWealthSource(admin()).budgetForecast(20, 'nominal', 'GBP', 2033)).selected).toBe(2033);
	});
});
