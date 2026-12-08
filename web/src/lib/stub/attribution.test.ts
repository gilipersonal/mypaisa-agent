import { describe, expect, it } from 'vitest';
import type { DisplayCurrency, Fig, Moved, MovedPart } from '#lib/wealth/overview.ts';
import { MOVED_FROM, MOVED_TO, buildMoved, explainChange, type MovedScenario } from './attribution.ts';
import { monthBefore, monthOf } from './checkins.ts';
import { dayLabel } from './dates.ts';
import { PLANS, SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { MEMBERS, adminOf, expectAt, nonAdmins } from './oracle.ts';
import { buildOverview } from './overview.ts';
import { monzoSavings } from './records.ts';
import { HOUSEHOLD } from './sums.ts';

/** A signed whole number from a figure that carries ▲ or ▼ (or −) in its words. */
const signed = (fig: Fig | undefined) => {
	if (!fig) throw new Error('no figure');
	const n = Number(fig.amount);
	return fig.pre?.includes('▼') || fig.pre?.includes('−') ? -n : n;
};
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const amountsIn = (said: readonly { fig?: Fig }[]) => said.flatMap((p) => (p.fig ? [Number(p.fig.amount)] : []));

const ADMIN = adminOf();
/** Every view the pill offers, from the set's members: the household, Me, and each other member by name. */
const VIEWS: readonly (readonly [string, string])[] = [
	[HOUSEHOLD, 'Household'],
	...MEMBERS.map((m) => [m.id, m.id === ADMIN.id ? 'Me' : m.name] as const)
];
const CURRENCIES: DisplayCurrency[] = ['GBP', 'INR', 'USD', 'EUR'];
const READY: MovedScenario[] = ['october', 'markets-fell', 'net-fell'];
const MONTH = monthOf(MOVED_FROM);
const CLOSE = SCENES.budget_close;
/** The member with take-home pay who is not the admin, and the member with none. */
const EARNER = nonAdmins().find((m) => Object.keys(m.salary_net_month_gbp ?? {}).length > 0);
const NO_PAY = MEMBERS.find((m) => Object.keys(m.salary_net_month_gbp ?? {}).length === 0);

function moved(h: StubHousehold, view: string, label: string, currency: DisplayCurrency, s: MovedScenario = 'october') {
	const built = buildMoved(h, view, label, currency, s);
	if (!built) throw new Error('no card');
	return built;
}

const part = (m: Moved, id: MovedPart['id']) => m.parts.find((p) => p.id === id);

describe('MA-95 AC2: what moved net worth adds up', () => {
	it('MA-380 AC2: explains the month the scenes closed, to the close the prices are at', () => {
		expect(MOVED_FROM).toBe(`${CLOSE.month}-01`);
		expect(MOVED_TO).toBe(SCENES.clock.prices_as_of);
	});

	it('MA-95 AC2: the parts add up to the change, in every view, currency and state the board draws', () => {
		const h = new StubHousehold();
		for (const [view, label] of VIEWS)
			for (const currency of CURRENCIES)
				for (const s of READY) {
					const m = moved(h, view, label, currency, s).moved;
					const parts = sum(m.parts.map((p) => signed(p.fig)));
					const zero = m.zero ? Number(m.zero.fig.amount) : 0;
					expect(parts + zero).toBe(signed(m.total?.fig));
					expect(signed(m.head?.fig)).toBe(signed(m.total?.fig));
					// The head's from and to differ by the change.
					const [from = 0, to = 0] = amountsIn(m.head?.line ?? []);
					expect(to - from).toBe(parts);
				}
	});

	it('MA-380 AC4: the change ends at the hero’s net worth today, in every view and currency', () => {
		const h = new StubHousehold();
		for (const [view, label] of VIEWS)
			for (const currency of CURRENCIES) {
				const m = moved(h, view, label, currency).moved;
				const hero = buildOverview(h, view, currency).hero.net?.amount;
				expect(String(amountsIn(m.head?.line ?? [])[1])).toBe(hero);
			}
		const house = moved(h, HOUSEHOLD, 'Household', 'GBP').moved;
		expect(amountsIn(house.head?.line ?? [])[1]).toBe(expectAt('start').net_gbp);
		for (const m of MEMBERS) {
			const mine = moved(h, m.id, m.name, 'GBP').moved;
			expect(amountsIn(mine.head?.line ?? [])[1]).toBe(expectAt('start').by_member_gbp[m.id]);
		}
	});

	it('MA-95 AC2: the saving split adds up to Saved, and its shares to 100%', () => {
		const h = new StubHousehold();
		let split = 0;
		for (const [view, label] of VIEWS)
			for (const currency of CURRENCIES) {
				const built = moved(h, view, label, currency);
				const saved = part(built.moved, 'saved');
				if (!saved) {
					expect(built.saving).toBeUndefined();
					continue;
				}
				split += 1;
				const rows = built.saving?.rows ?? [];
				expect(sum(rows.map((r) => Number(r.fig.amount)))).toBe(signed(saved.fig));
				expect(amountsIn(built.saving?.aside ?? [])).toEqual([signed(saved.fig)]);
				expect(sum(rows.map((r) => Number(r.shareText.replace('%', ''))))).toBe(100);
				expect(sum(rows.map((r) => r.share))).toBeCloseTo(1, 9);
			}
		expect(split).toBeGreaterThan(CURRENCIES.length);
	});

	it('MA-95 AC2: each part’s records add up to the part, in every view and currency', () => {
		const h = new StubHousehold();
		for (const [view, label] of VIEWS)
			for (const currency of CURRENCIES)
				for (const s of READY) {
					for (const p of moved(h, view, label, currency, s).moved.parts) {
						expect(p.records.length).toBeGreaterThan(0);
						expect(sum(p.records.map((r) => signed(r.fig)))).toBe(signed(p.fig));
						for (const r of p.records) expect(r.href).toMatch(/^\/(assets|debts|budget)/);
					}
				}
	});

	it('MA-380 AC2: every member’s parts add up to the household’s, in pounds, three members included', () => {
		const h = new StubHousehold();
		const of = (view: string) => explainChange(h, view)?.parts.map((p) => Number(p.amount)) ?? [];
		const house = of(HOUSEHOLD);
		const members = MEMBERS.map((m) => of(m.id));
		expect(members).toHaveLength(3);
		house.forEach((v, i) => {
			expect(sum(members.map((parts) => parts[i] ?? 0))).toBe(v);
		});
		const start = (view: string) => Number(explainChange(h, view)?.start);
		expect(sum(MEMBERS.map((m) => start(m.id)))).toBe(start(HOUSEHOLD));
		const saving = (view: string) => explainChange(h, view)?.saving.map((s) => Number(s.amount)) ?? [];
		saving(HOUSEHOLD).forEach((v, i) => {
			expect(sum(MEMBERS.map((m) => saving(m.id)[i] ?? 0))).toBe(v);
		});
	});

	it('MA-380 AC3: Saved is the month’s take-home less its spending and the loans’ interest, as the scenes closed it', () => {
		const built = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP');
		const saved = part(built.moved, 'saved');
		const [income = 0, spending = 0, interest = 0] = amountsIn(saved?.note ?? []);
		expect(income).toBe(CLOSE.income_gbp);
		expect(spending).toBe(CLOSE.spend_actual);
		expect(income - spending - interest).toBe(signed(saved?.fig));
		// where it went: the month's surplus kept as cash, the SIP, and the EMIs less their interest
		const row = (id: string) => built.saving?.rows.find((r) => r.id === id);
		expect(Number(row('cash')?.fig.amount)).toBe(CLOSE.surplus_actual);
		expect(Number(row('investments')?.fig.amount)).toBe(CLOSE.sip_gbp);
		const [emis = 0, less = 0] = amountsIn(row('principal')?.note ?? []);
		expect(emis).toBe(CLOSE.emis_gbp);
		expect(emis - less).toBe(Number(row('principal')?.fig.amount));
		expect(less).toBe(interest);
	});

	it('MA-380 AC2: a member’s Saved is their own take-home less their share of the interest: the spending sits under the admin', () => {
		if (!EARNER || !NO_PAY) throw new Error('the set has no earner who is not the admin, or no member with no pay');
		const m = moved(new StubHousehold(), EARNER.id, EARNER.name, 'GBP').moved;
		const [pay = 0, interest = 0] = amountsIn(part(m, 'saved')?.note ?? []);
		expect(pay).toBe(EARNER.salary_net_month_gbp?.[CLOSE.month.slice(0, 4)]);
		expect(pay - interest).toBe(signed(part(m, 'saved')?.fig));
		expect(
			part(m, 'saved')
				?.note.map((x) => x.text ?? '')
				.join('')
		).toMatch(/^take-home , less .+ interest $/);
		// a member with no pay saves nothing, and has no saving card
		const none = moved(new StubHousehold(), NO_PAY.id, NO_PAY.name, 'GBP');
		expect(part(none.moved, 'saved')).toBeUndefined();
		expect(none.saving).toBeUndefined();
	});

	it('ranks the parts by size, with the parts with nothing in them on one quiet line', () => {
		const m = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP').moved;
		expect([...m.parts.map((p) => p.id)].sort()).toEqual(['accrual', 'currency', 'markets', 'saved']);
		const sizes = m.parts.map((p) => Math.abs(signed(p.fig)));
		expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
		expect(m.zero?.text).toBe(
			`Revaluations, corrections and other: none. Nothing revalued, corrected, opened or closed in ${MONTH}.`
		);
		expect(m.aside).toBe(`${MONTH}, to ${dayLabel(MOVED_TO)}`);
		expect(m.why).toBe(`Why did net worth change in ${MONTH}?`);
		expect(m.head?.line[2]?.text).toBe(` at the end of ${monthBefore(MOVED_FROM)} to `);
	});

	it('draws every bar on one scale from no change: a fall points left, the largest part spans the rest', () => {
		for (const s of READY) {
			const m = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP', s).moved;
			const axis = m.parts[0]?.bar?.axis ?? 0;
			for (const p of m.parts) {
				expect(p.bar?.axis).toBe(axis);
				if (p.up) expect(p.bar?.from).toBe(axis);
				else expect((p.bar?.from ?? 0) + (p.bar?.width ?? 0)).toBeCloseTo(axis, 9);
				expect(p.verb).toBe(p.up ? 'added' : 'took off');
			}
			const rise = Math.max(...m.parts.filter((p) => p.up).map((p) => p.bar?.width ?? 0));
			expect(axis + rise).toBeCloseTo(1, 9);
		}
	});

	it('when markets fell, Markets points left and the net change is smaller; when net worth fell it is ▼', () => {
		const month = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP').moved;
		const fell = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP', 'markets-fell').moved;
		expect(signed(part(fell, 'markets')?.fig)).toBeLessThan(0);
		expect(part(fell, 'markets')?.note[0]?.text).toMatch(/ fell, at the /);
		expect(signed(fell.head?.fig)).toBeGreaterThan(0);
		expect(signed(fell.head?.fig)).toBeLessThan(signed(month.head?.fig));
		const down = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP', 'net-fell').moved;
		expect(down.parts[0]?.label).toBe('Markets');
		expect(down.head?.up).toBe(false);
		expect(down.total?.fig.pre).toBe('▼ ');
		expect(down.head?.line[0]?.text).toBe('Net worth fell, from ');
		// the month starts where it did: only the end moves
		expect(amountsIn(down.head?.line ?? [])[0]).toBe(amountsIn(month.head?.line ?? [])[0]);
	});

	it('in rupees the currency part turns round: the pound’s rise on the UK records', () => {
		const h = new StubHousehold();
		const m = moved(h, HOUSEHOLD, 'Household', 'INR').moved;
		const currency = part(m, 'currency');
		expect(currency?.up).toBe(true);
		// the rate at the month's start: today's less a month of the plans' drift, India's inflation less the UK's
		const keys = PLANS.settings.inflation_keys;
		const drift = (keys.India ?? 0) - (keys.UK ?? 0);
		const before = Math.round((SCENES.clock.gbp_inr / (1 + drift) ** (1 / 12)) * 100) / 100;
		expect(currency?.note[0]?.text).toBe(
			`the pound rose, ₹${before.toFixed(2)} to ₹${SCENES.clock.gbp_inr.toFixed(2)}, on the UK records`
		);
		const [from = 0, to = 0] = amountsIn(m.head?.line ?? []);
		expect(from).toBe(Math.round(Number(explainChange(h, HOUSEHOLD)?.start) * before));
		expect(String(to)).toBe(buildOverview(h, HOUSEHOLD, 'INR').hero.net?.amount);
	});

	it('before the first prices: only the parts that need none, no total, and Markets and Currency say so', () => {
		const m = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP', 'no-prices').moved;
		expect(m.state).toBe('no-prices');
		expect(m.head).toBeUndefined();
		expect(m.total).toBeUndefined();
		expect(m.wait?.title).toBe('Not worked out yet');
		expect(m.parts.map((p) => [p.label, p.fig === undefined])).toEqual([
			['Saved', false],
			['Accrual', false],
			['Markets', true],
			['Currency', true]
		]);
		expect(m.technical?.rows.find((r) => r.key === 'change')?.value[0]?.text).toBe(
			'not worked out until the first prices arrive'
		);
	});

	it('on the first day of a month: no parts yet, the month before closed one tap away, and no saving card', () => {
		const h = new StubHousehold();
		const built = moved(h, HOUSEHOLD, 'Household', 'GBP', 'first-day');
		const first = `${SCENES.clock.today.slice(0, 7)}-01`;
		expect(built.saving).toBeUndefined();
		expect(built.moved.parts).toEqual([]);
		expect(built.moved.aside).toBe(`${monthOf(first)}, from ${dayLabel(first)}`);
		const month = moved(h, HOUSEHOLD, 'Household', 'GBP').moved;
		expect(built.moved.previous?.label).toBe(MONTH);
		expect(built.moved.previous?.note).toBe(`closed · ${month.parts.map((p) => p.label.toLowerCase()).join(', ')}`);
		expect(built.moved.previous?.moved.total).toEqual(month.total);
	});

	it('names whose view it is: a member’s by name, or the signed-in member’s own', () => {
		const other = nonAdmins()[0];
		if (!other) throw new Error('no member who is not the admin');
		const theirs = moved(new StubHousehold(), other.id, other.name, 'GBP').moved;
		expect(theirs.aside).toBe(`${other.name} · ${MONTH}, to ${dayLabel(MOVED_TO)}`);
		expect(theirs.head?.line[0]?.text).toMatch(new RegExp(`^${other.name}’s net worth (rose|fell), from $`));
		const me = moved(new StubHousehold(), ADMIN.id, 'Me', 'GBP').moved;
		expect(me.why).toBe(`Why did my net worth change in ${MONTH}?`);
		expect(me.head?.line[0]?.text).toMatch(/^Your net worth /);
	});

	it('MA-380 AC3: holds the scenes’ first record in Other, so the parts still add up to the hero', () => {
		const h = new StubHousehold();
		h.add(monzoSavings('5000', [ADMIN.id]), new Date(SCENES.first_record.registered), 'added in the chat');
		const m = moved(h, HOUSEHOLD, 'Household', 'GBP').moved;
		const other = part(m, 'other');
		expect(signed(other?.fig)).toBe(expectAt('after_first_record').net_gbp - expectAt('start').net_gbp);
		expect(other?.records[0]?.href).toBe(`/assets/${SCENES.first_record.record.id}`);
		expect(String(amountsIn(m.head?.line ?? [])[1])).toBe(buildOverview(h, HOUSEHOLD, 'GBP').hero.net?.amount);
		expect(m.zero?.text).toBe(`Revaluations and corrections: none. Nothing revalued or corrected in ${MONTH}.`);
	});

	it('MA-380 AC3: the scenes’ correction in place is its own part, Corrections, with its record', () => {
		const h = new StubHousehold();
		const c = SCENES.correction;
		const home = h.assets.find((a) => a.id === c.record);
		if (!home) throw new Error('no host record for the correction');
		h.correctRecord(
			{
				recordId: c.record,
				field: c.field,
				value: String(c.to),
				was: String(c.from),
				by: ADMIN.id,
				at: new Date(c.at)
			},
			{ ...home, value: c.to }
		);
		const m = moved(h, HOUSEHOLD, 'Household', 'GBP').moved;
		const corrections = part(m, 'corrections');
		expect(signed(corrections?.fig)).toBe(
			expectAt('after_correction').net_gbp - expectAt('after_first_record').net_gbp
		);
		expect(corrections?.records.map((r) => r.href)).toEqual([`/assets/${c.record}`]);
		expect(part(m, 'other')).toBeUndefined();
		expect(String(amountsIn(m.head?.line ?? [])[1])).toBe(buildOverview(h, HOUSEHOLD, 'GBP').hero.net?.amount);
	});

	it('MA-380 AC3: a debt’s balance corrected in place moves Corrections the other way, by what it changed', () => {
		const h = new StubHousehold();
		const car = h.debts.find((d) => d.id === 'car');
		if (!car) throw new Error('no car loan in the set');
		const by = 1000;
		const before = buildOverview(h, HOUSEHOLD, 'GBP').hero.net?.amount;
		h.correctRecord(
			{
				recordId: car.id,
				field: 'balance',
				value: String(car.balance + by),
				was: String(car.balance),
				by: ADMIN.id,
				at: new Date(SCENES.correction.at)
			},
			{ ...car, balance: car.balance + by }
		);
		const corrections = part(moved(h, HOUSEHOLD, 'Household', 'GBP').moved, 'corrections');
		expect(signed(corrections?.fig)).toBe(-by);
		expect(corrections?.records.map((r) => r.href)).toEqual([`/debts/${car.id}`]);
		expect(Number(buildOverview(h, HOUSEHOLD, 'GBP').hero.net?.amount)).toBe(Number(before) - by);
		// a correction to any other field moves nothing
		h.correctRecord(
			{ recordId: car.id, field: 'rate', value: '7', was: '6.9', by: ADMIN.id, at: new Date(SCENES.correction.at) },
			{ ...car, balance: car.balance + by, rate: 0.07 }
		);
		expect(explainChange(h, HOUSEHOLD)?.parts.find((p) => p.part === 'corrections')?.records).toHaveLength(1);
	});

	it('answers as explain_change does: each part with its records, in decimal strings; none for an empty household', () => {
		const e = explainChange(new StubHousehold(), HOUSEHOLD);
		expect(e?.parts.map((p) => p.part)).toEqual([
			'saved',
			'markets',
			'currency',
			'accrual',
			'revaluations',
			'corrections',
			'other'
		]);
		expect(e?.parts.every((p) => typeof p.amount === 'string')).toBe(true);
		expect(e?.parts[1]?.records.map((r) => r.id)).toContain('balanced');
		expect(e?.prices).toBe(`${SCENES.clock.prices_label} · ECB reference rates, daily`);
		expect(explainChange(new StubHousehold({ empty: true }), HOUSEHOLD)).toBeUndefined();
		expect(buildMoved(new StubHousehold({ empty: true }), HOUSEHOLD, 'Household', 'GBP')).toBeUndefined();
	});
});
