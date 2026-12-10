/** MA-381 (board Web v5 · Lists 1a, option a): long lists read at a glance, on the stub. The real household's shape is
 * household-v5's 93 assets and 10 debts with made-up figures; the first twelve of its records stand for a smaller one. A page opens on
 * its kinds, each with its count, total, share and plain line; an opened kind shows 8 (5 on a phone) and the rest in one
 * line that keeps the figures adding up; a kind's page of its own groups its rows by when they mature. */
import { describe, expect, it } from 'vitest';
import { SHOW_NARROW as DOOR_NARROW, SHOW_WIDE as DOOR_WIDE } from '#lib/components/lists/paging.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { ListGroup } from '#lib/wealth/records.ts';
import { FEW, SHOW_NARROW, SHOW_WIDE, buildAssets, kindLine, periodOf } from './assets.ts';
import { DEBT_FEW, DEBT_SHOW_NARROW, DEBT_SHOW_WIDE, buildDebts, debtLine } from './debts.ts';
import { StubHousehold, v5Figures, type FigureSet, type StubAsset } from './household.ts';
import { V5, v5Copy } from './oracle.ts';
import { HOUSEHOLD } from './sums.ts';

const v5 = () => new StubHousehold({ figures: v5Figures(V5) });
const n = (f: Fig | undefined) => Number(f?.amount ?? NaN);
const sumOf = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** The rows an opened kind shows and its rest line add up to the kind's total, at either width. */
function addsUp(g: ListGroup, shown: number, rest: Fig | undefined): boolean {
	const first = g.rows.slice(0, shown);
	// Each row's figure in the head's currency: the figure itself when it is in pounds, else the one beside it.
	const inHead = first.map((r) => (r.fig.currency === g.total.currency ? n(r.fig) : n(r.alt)));
	return Math.abs(sumOf(inHead) + n(rest) - n(g.total)) <= first.length;
}

describe('the kinds first, on the real household’s shape', () => {
	it('MA-381 AC2: Assets opens on five kinds with count, total, share and a plain line', () => {
		const p = buildAssets(v5(), HOUSEHOLD, 'GBP');
		expect(p.few).toBeUndefined();
		expect(p.groups.map((g) => [g.name, g.count, g.rows.length])).toEqual(
			p.groups.map((g) => [g.name, g.rows.length, g.rows.length])
		);
		// Every record counted (household-v5's 93, less the stale it keeps out of the totals).
		expect(sumOf(p.groups.map((g) => g.count ?? 0))).toBe(v5().assets.length);
		expect(v5().assets.length).toBeGreaterThan(80);
		expect(p.groups.every((g) => g.line !== undefined && g.line.length > 0)).toBe(true);
		expect(p.groups.every((g) => g.shareText === p.summary.byKind?.find((k) => k.id === g.id)?.shareText)).toBe(true);
		expect(Math.abs(sumOf(p.groups.map((g) => g.share ?? 0)) - 1)).toBeLessThan(1e-9);
		expect(sumOf(p.groups.map((g) => n(g.total)))).toBe(n(p.summary.hero.total));
	});

	it('MA-381 AC2: a long kind shows 8, or 5 on a phone, then "The other N" whose total keeps the kind adding up', () => {
		const p = buildAssets(v5(), HOUSEHOLD, 'GBP');
		expect([SHOW_WIDE, SHOW_NARROW, DEBT_SHOW_WIDE, DEBT_SHOW_NARROW]).toEqual([DOOR_WIDE, DOOR_NARROW, 8, 5]);
		const long = p.groups.filter((g) => g.rows.length > SHOW_WIDE);
		expect(long.length).toBeGreaterThanOrEqual(3);
		for (const g of long) {
			const left = g.rows.length - SHOW_WIDE;
			expect(g.rest?.wide?.label).toBe(
				`The other ${String(left)} ${left === 1 ? (g.noun?.one ?? '') : (g.noun?.many ?? '')}`
			);
			expect(g.all).toEqual({
				label: `Show all ${String(g.rows.length)} ${g.noun?.many ?? ''}`,
				href: `/assets/kind/${g.id}`
			});
			expect(addsUp(g, SHOW_WIDE, g.rest?.wide?.total)).toBe(true);
			expect(addsUp(g, SHOW_NARROW, g.rest?.narrow?.total)).toBe(true);
		}
		// A kind of five or fewer has no rest line and no Show all; one of six to eight has them on a phone only.
		for (const g of p.groups.filter((x) => x.rows.length <= SHOW_NARROW))
			expect([g.rest, g.all]).toEqual([undefined, undefined]);
		const mid = p.groups.filter((x) => x.rows.length > SHOW_NARROW && x.rows.length <= SHOW_WIDE);
		for (const g of mid)
			expect([g.rest?.wide, g.rest?.narrow !== undefined, g.all !== undefined]).toEqual([undefined, true, true]);
	});

	it('MA-381 AC2: Needs a look names what to look at first, each leading to its record or its kind', () => {
		const look = buildAssets(v5(), HOUSEHOLD, 'GBP').summary.look ?? [];
		expect(look.length).toBeGreaterThan(0);
		const ids = new Set(v5().assets.map((a) => a.id));
		for (const r of look) {
			if ('record' in r.to) expect(ids.has(r.to.record)).toBe(true);
			else expect(r.to.kind).toBe('deposits');
		}
		// Wed 2 Dec 2026: the deposits maturing this month are one line, soonest first.
		const month = look.find((r) => r.id === 'look-maturing');
		expect(month?.title).toMatch(/^(\d+ deposits mature|.+ matures) this month$/);
		expect(month?.note).toMatch(/MyPaisa asks on the day$/);
	});

	it('MA-381 AC2: the plain line says what needs a look first, then what is plain about the rest', () => {
		const h = v5();
		const p = buildAssets(h, HOUSEHOLD, 'GBP');
		const line = (id: string) => p.groups.find((g) => g.id === id)?.line;
		expect(line('cash')).toMatch(/^Ready today/);
		expect(line('deposits')).toMatch(/mature(s)? this month|in 2027/);
		expect(kindLine(h, 'cash', [])).toBe('Ready today');
		expect(debtLine([])).toBe('All in the UK');
		// a record or two of a kind, each as the line reads it
		const held = (a: StubAsset) => ({ a, w: 1, value: a.value, gbp: a.value, shown: a.value });
		const uk = V5.assets.find(
			(a) => a.country === 'UK' && a.valuation_due === undefined && !a.matures && !a.unlocks_at
		);
		if (!uk) throw new Error('household-v5 has no plain UK record');
		expect(kindLine(h, 'investments', [held({ ...uk, xirr: 0.1 })])).toBe('In the UK');
		const late = { ...uk, xirr: 0.1, valuation_due: '2000-01-01' };
		expect(kindLine(h, 'property', [held(late), held({ ...late, id: 'x' })])).toBe('2 valuations are overdue');
	});

	it('MA-381 AC2: 12 records or fewer list them all under their kinds; from 13 the page opens on its kinds', () => {
		// household-v5's first records, counted ones only, with no debts.
		const set = v5Figures(V5);
		const counted = set.assets.filter((a) => a.stale !== true);
		const cut = (k: number): FigureSet => ({ ...set, assets: counted.slice(0, k), debts: [] });
		const five = buildAssets(new StubHousehold({ figures: cut(5) }), HOUSEHOLD, 'GBP');
		expect(five.few).toEqual({
			title: 'Five records, so no kinds to open',
			text: 'Up to 12 records the page lists them all, as here. From 13 it opens on its kinds. New records are added in the chat.'
		});
		expect(buildAssets(new StubHousehold({ figures: cut(FEW) }), HOUSEHOLD, 'GBP').few?.title).toBe(
			'Twelve records, so no kinds to open'
		);
		expect(buildAssets(new StubHousehold({ figures: cut(FEW + 1) }), HOUSEHOLD, 'GBP').few).toBeUndefined();
		expect(buildAssets(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP').few).toBeUndefined();
	});
});

describe('a kind’s page of its own', () => {
	it('MA-381 AC3: Deposits alone, grouped by the periods they mature in, soonest first, adding up to the kind', () => {
		const p = buildAssets(v5(), HOUSEHOLD, 'GBP', { kind: 'deposits', country: 'all', matures: 'any' });
		const g = p.groups[0];
		expect([p.groups.length, g?.id, g?.rows.length]).toEqual([1, 'deposits', g?.count]);
		const periods = p.periods ?? [];
		expect(periods.length).toBeGreaterThan(2);
		expect(periods[0]?.label).toBe('This month, December 2026');
		expect(sumOf(periods.map((x) => x.count))).toBe(g?.rows.length);
		expect(sumOf(periods.map((x) => n(x.total)))).toBe(n(g?.total));
		expect(Math.abs(sumOf(periods.map((x) => x.share)) - 1)).toBeLessThan(1e-9);
		// Every row names a period the page lists, and the periods run soonest first.
		const ids = periods.map((x) => x.id);
		expect(g?.rows.every((r) => r.period !== undefined && ids.includes(r.period))).toBe(true);
		const firstDay = (id: string) =>
			g?.rows
				.filter((r) => r.period === id)
				.map((r) => r.when ?? '')
				.sort()[0] ?? '';
		const dated = ids.filter((id) => id !== 'none');
		expect(dated.map(firstDay)).toEqual([...dated.map(firstDay)].sort());
		// MA-383: a deposit with no maturity day is in a last group of its own.
		expect(ids.at(-1)).toBe('none');
		expect(periods.at(-1)?.label).toBe('No maturity day');
		// The share of what we own is the kind's share on the page that opens on the kinds.
		const all = buildAssets(v5(), HOUSEHOLD, 'GBP').groups.find((x) => x.id === 'deposits');
		expect(g?.shareText).toBe(all?.shareText);
	});

	it('MA-383: the tenancy deposit and the HDFC deposits with no maturity day are Deposits, in its last group', () => {
		const p = buildAssets(v5(), HOUSEHOLD, 'GBP', { kind: 'deposits', country: 'all', matures: 'any' });
		const last = p.groups[0]?.rows.filter((r) => r.period === 'none').map((r) => r.id);
		expect(last?.sort()).toEqual(['fixed_deposit_21', 'rent_deposit_1']);
		expect(p.periods?.at(-1)?.count).toBe(2);
		const inv = buildAssets(v5(), HOUSEHOLD, 'GBP', { kind: 'investments', country: 'all', matures: 'any' });
		expect(inv.groups[0]?.rows.some((r) => ['fixed_deposit_21', 'rent_deposit_1'].includes(r.id))).toBe(false);
	});

	it('MA-381 AC3: a kind with no dates has no periods; Country narrows the kind', () => {
		const inv = buildAssets(v5(), HOUSEHOLD, 'GBP', { kind: 'investments', country: 'all', matures: 'any' });
		expect(inv.periods).toBeUndefined();
		const uk = buildAssets(v5(), HOUSEHOLD, 'GBP', { kind: 'deposits', country: 'UK', matures: 'any' });
		const all = buildAssets(v5(), HOUSEHOLD, 'GBP', { kind: 'deposits', country: 'all', matures: 'any' });
		expect((uk.groups[0]?.rows.length ?? 0) < (all.groups[0]?.rows.length ?? 0)).toBe(true);
		expect(sumOf((uk.periods ?? []).map((x) => x.count))).toBe(uk.groups[0]?.rows.length);
	});

	it('MA-381 AC3: the periods as the board names them, from Wed 2 Dec 2026', () => {
		const t = '2026-12-02';
		expect(
			[
				'2026-12-18',
				'2026-11-30',
				'2027-02-09',
				'2027-06-30',
				'2027-11-01',
				'2028-05-01',
				'2029-03-01',
				'2031-03-31'
			].map((d) => periodOf(d, t).label)
		).toEqual([
			'This month, December 2026',
			'This month, December 2026',
			'Jan to Mar 2027',
			'Apr to Jun 2027',
			'Oct to Dec 2027',
			'2028',
			'2029 and later',
			'2029 and later'
		]);
		// A quarter already begun starts at next month; a quarter of one month is that month.
		expect([periodOf('2026-11-20', '2026-10-26').label, periodOf('2026-12-20', '2026-11-10').label]).toEqual([
			'Nov to Dec 2026',
			'Dec 2026'
		]);
		expect(periodOf('2026-12-18', t).short).toBe('Dec 2026');
	});
});

describe('Debts by kind', () => {
	it('MA-381 AC2: 10 debts are listed whole under their kinds; past 12 the loans fold to 8 and the rest', () => {
		const p = buildDebts(v5(), HOUSEHOLD, 'GBP');
		expect(p.few).toBe(true);
		expect(p.groups.map((g) => [g.id, g.count, g.noun?.many])).toEqual(
			p.groups.map((g) => [g.id, g.rows.length, g.id])
		);
		expect(Math.abs(sumOf(p.groups.map((g) => g.share ?? 0)) - 1)).toBeLessThan(1e-9);
		const many = v5Copy();
		const loan = many.debts.find((d) => d.kind === 'home_loan');
		if (!loan) throw new Error('household-v5 has no home loan');
		for (let i = 0; i < DEBT_FEW; i++) many.debts.push({ ...loan, id: `copy_${String(i)}` });
		const big = buildDebts(new StubHousehold({ figures: v5Figures(many) }), HOUSEHOLD, 'GBP');
		const loans = big.groups.find((g) => g.id === 'loans');
		expect(big.few).toBeUndefined();
		expect(loans?.rest?.wide?.label).toBe(`The other ${String((loans?.rows.length ?? 0) - DEBT_SHOW_WIDE)} loans`);
		expect(loans?.all?.href).toBe('/debts/kind/loans');
		if (loans) {
			expect(addsUp(loans, DEBT_SHOW_WIDE, loans.rest?.wide?.total)).toBe(true);
			expect(addsUp(loans, DEBT_SHOW_NARROW, loans.rest?.narrow?.total)).toBe(true);
		}
	});
});
