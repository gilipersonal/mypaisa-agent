// MA-486: the stub's Home, What we own and owe, Assets and Debts say the same totals of the same records, to the unit,
// in every currency and view, as the backend's do (`backend/tests/unit/test_home_equals_assets_and_debts.py`). On
// household-v5, and on a copy of it whose rupees and pounds round awkwardly. In pounds only the totals are compared:
// a document in pounds did not move with MA-486.
import { describe, expect, it } from 'vitest';
import type { DisplayCurrency, Fig, Overview, Part } from '#lib/wealth/overview.ts';
import { NO_FILTERS } from '#lib/wealth/records.ts';
import { buildAssets } from './assets.ts';
import { buildDebts } from './debts.ts';
import { inDisplay, netWorth, shareHeld, shareOut } from './display.ts';
import { exactOf } from './exact.ts';
import { buildOwnOwe } from './home-charts.ts';
import { StubHousehold } from './household.ts';
import { figuresWith, MEMBERS } from './oracle.ts';
import { buildOverview } from './overview.ts';
import { HOUSEHOLD, totals } from './sums.ts';

const CURRENCIES: readonly DisplayCurrency[] = ['GBP', 'INR', 'USD', 'EUR'];
const VIEWS = [HOUSEHOLD, ...MEMBERS.map((m) => m.id)];

/** household-v5 with paise, pence just under a half, and joint rupees that halve to .50. */
const awkward = () =>
	new StubHousehold({
		figures: figuresWith((set) => {
			set.assets.forEach((a, i) => (a.value += [0.49, 1, 0.45][i % 3] ?? 0));
			set.debts.forEach((d, i) => {
				if (d.balance > 0) d.balance += d.ccy === 'INR' ? 1 : ([0.47, 0.49][i % 2] ?? 0);
			});
		})
	});

const add = (figs: readonly Fig[]) => figs.reduce((n, f) => n + Number(f.amount), 0);

function part<K extends Part['kind']>(o: Overview, id: string, kind: K): Extract<Part, { kind: K }> {
	const cards = o.rows.flatMap((r) => r.columns.flat()).filter((c) => c.id === id);
	const found = cards.flatMap((c) => c.parts).find((p): p is Extract<Part, { kind: K }> => p.kind === kind);
	if (!found) throw new Error(`No ${kind} on ${id}.`);
	return found;
}

/** Every figure Home says differently from Assets and Debts, or that does not add up. */
function faults(h: StubHousehold, view: string, c: DisplayCurrency): string[] {
	const home = buildOverview(h, view, c);
	const ring = buildOwnOwe(h, view, c);
	const assets = buildAssets(h, view, c, NO_FILTERS);
	const own = Number(assets.summary.hero.total.amount);
	const owe = Number(buildDebts(h, view, c).summary.hero.total.amount);
	const runoff = home.rows.flatMap((r) => r.columns.flat()).find((x) => x.id === 'runoff');
	const pairs: [string, unknown, unknown][] = [
		['net worth', Number(home.hero.net?.amount), own - owe],
		['owned', add(part(home, 'liquidity', 'stack').items.map((i) => i.fig)), own],
		['owed', Number(runoff?.asideFig?.amount), owe],
		['the ring’s own', Number(ring.own.amount), own],
		['the ring’s owed', Number(ring.owe.amount), owe],
		['the countries', add(part(home, 'by-country', 'meters').items.map((i) => i.fig)), own - owe]
	];
	if (view === HOUSEHOLD)
		pairs.push(['the members', add(part(home, 'by-member', 'meters').items.map((i) => i.fig)), own - owe]);
	if (c !== 'GBP') {
		pairs.push(['the loans', add(ring.loans.map((l) => l.fig)), owe]);
		pairs.push(['the kinds', ring.kinds.map((k) => k.fig.amount), assets.summary.byKind?.map((k) => k.fig.amount)]);
	}
	return pairs
		.filter(([, a, b]) => JSON.stringify(a) !== JSON.stringify(b))
		.map(([what, a, b]) => `${what}: Home says ${String(a)}, and it is ${String(b)}`);
}

describe('MA-486: Home, Assets and Debts say one total of the same records', () => {
	it.each(VIEWS.flatMap((view) => CURRENCIES.map((c) => [view, c] as const)))(
		'MA-486: household-v5, %s in %s',
		(view, c) => {
			expect(faults(new StubHousehold(), view, c)).toEqual([]);
		}
	);

	it.each(
		VIEWS.flatMap((view) => CURRENCIES.map((c) => [view, c] as const)).filter(
			([v, c]) => v === HOUSEHOLD || c !== 'GBP'
		)
	)('MA-486: a household that rounds awkwardly, %s in %s', (view, c) => {
		expect(faults(awkward(), view, c)).toEqual([]);
	});

	it('MA-486: in pounds the sums are the totals, as they were', () => {
		for (const h of [new StubHousehold(), awkward()])
			for (const view of VIEWS) {
				expect(inDisplay(h, view, 'GBP')).toEqual(totals(h, view));
				expect(netWorth(h, 'GBP', view)).toBe(totals(h, view).net);
			}
	});

	it('MA-486: a loan kept in the page’s currency reads its own balance on the ring', () => {
		const h = awkward();
		const inr = buildOwnOwe(h, HOUSEHOLD, 'INR').loans;
		for (const d of h.debts.filter((x) => x.ccy === 'INR' && x.balance > 0))
			expect(inr.find((l) => l.id === d.id)?.fig.amount).toBe(String(Math.round(d.balance)));
	});
});

describe('MA-486: splits that add up', () => {
	const of = (...values: string[]) => values.map(exactOf);

	it('a part that is held reads its own figure, and the others share the rest', () => {
		const parts = of('100.6', '50.3', '20.3');
		expect(shareHeld(parts, [true, false, false], 171n, 'INR')).toEqual([101n, 50n, 20n]);
		expect(shareHeld(parts, [true, false, false], 172n, 'INR')).toEqual([101n, 51n, 20n]);
		// nothing is left to take the unit, or less than nothing: every part shares the total
		expect(shareHeld(of('100.5', '100.5'), [true, true], 201n, 'INR')).toEqual([101n, 100n]);
		expect(shareHeld(of('100.6', '0.1'), [true, false], 100n, 'INR')).toEqual([100n, 0n]);
	});

	it('a part with nothing is given nothing, however far the total stands from the parts', () => {
		expect(shareOut(of('10.9', '0'), 12n, 'USD')).toEqual([12n, 0n]);
		expect(shareOut(of('10.9', '4.2'), 13n, 'USD')).toEqual([9n, 4n]);
		expect(shareOut(of('0', '0'), 0n, 'EUR')).toEqual([0n, 0n]);
	});
});
