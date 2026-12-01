import { describe, expect, it } from 'vitest';
import type { DisplayCurrency, Fig, Moved, MovedPart } from '#lib/wealth/overview.ts';
import { buildMoved, explainChange, type MovedScenario } from './attribution.ts';
import { StubHousehold } from './household.ts';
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

const VIEWS = [
	['household', 'Household'],
	['arun', 'Me'],
	['asha', 'Asha']
] as const;
const CURRENCIES: DisplayCurrency[] = ['GBP', 'INR', 'USD', 'EUR'];
const READY: MovedScenario[] = ['october', 'markets-fell', 'net-fell'];

function moved(h: StubHousehold, view: string, label: string, currency: DisplayCurrency, s: MovedScenario = 'october') {
	const built = buildMoved(h, view, label, currency, s);
	if (!built) throw new Error('no card');
	return built;
}

const part = (m: Moved, id: MovedPart['id']) => m.parts.find((p) => p.id === id);

describe('MA-95 AC2: what moved net worth adds up', () => {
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

	it('MA-95 AC2: Asha’s October agrees with her cash flow card: spending sits under Arun, as Budget puts it', () => {
		const m = moved(new StubHousehold(), 'asha', 'Asha', 'GBP').moved;
		// £3,050 pay + £80 of the rent − £406 of the mortgage interest; the rest as Markets £215, Currency −£246, Accrual £104.
		expect(signed(part(m, 'saved')?.fig)).toBe(2724);
		expect(signed(part(m, 'markets')?.fig)).toBe(215);
		expect(signed(part(m, 'currency')?.fig)).toBe(-246);
		expect(signed(part(m, 'accrual')?.fig)).toBe(104);
		expect(part(m, 'other')).toBeUndefined();
		expect(signed(m.total?.fig)).toBe(2797);
		expect(
			part(m, 'saved')
				?.note.map((x) => x.text ?? '')
				.join('')
		).toBe('take-home , less half the mortgage interest ');
	});

	it('MA-95 AC2: the change ends at the hero’s net worth today, in every view and currency', () => {
		const h = new StubHousehold();
		for (const [view, label] of VIEWS)
			for (const currency of CURRENCIES) {
				const m = moved(h, view, label, currency).moved;
				const hero = buildOverview(h, view, currency).hero.net?.amount;
				expect(String(amountsIn(m.head?.line ?? [])[1])).toBe(hero);
			}
	});

	it('MA-95 AC2: the saving split adds up to Saved, and its shares to 100%', () => {
		const h = new StubHousehold();
		for (const [view, label] of VIEWS)
			for (const currency of CURRENCIES) {
				const built = moved(h, view, label, currency);
				const saved = signed(part(built.moved, 'saved')?.fig);
				const rows = built.saving?.rows ?? [];
				expect(sum(rows.map((r) => Number(r.fig.amount)))).toBe(saved);
				expect(amountsIn(built.saving?.aside ?? [])).toEqual([saved]);
				expect(sum(rows.map((r) => Number(r.shareText.replace('%', ''))))).toBe(100);
				expect(sum(rows.map((r) => r.share))).toBeCloseTo(1, 9);
			}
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

	it('MA-95 AC2: the two members’ parts add up to the household’s, in pounds', () => {
		const h = new StubHousehold();
		const of = (view: string) => explainChange(h, view)?.parts.map((p) => Number(p.amount)) ?? [];
		const house = of(HOUSEHOLD);
		const arun = of('arun');
		const asha = of('asha');
		house.forEach((v, i) => {
			expect((arun[i] ?? 0) + (asha[i] ?? 0)).toBe(v);
		});
		const start = (view: string) => Number(explainChange(h, view)?.start);
		expect(start('arun') + start('asha')).toBe(start(HOUSEHOLD));
	});

	it('MA-95 AC2: Saved is take-home less spending and loan interest, as its line says', () => {
		const m = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP').moved;
		const saved = part(m, 'saved');
		const [income = 0, spending = 0, interest = 0] = amountsIn(saved?.note ?? []);
		expect(income - spending - interest).toBe(signed(saved?.fig));
		const savingNote = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP').saving?.rows.find(
			(r) => r.id === 'principal'
		);
		const [emis = 0, less = 0] = amountsIn(savingNote?.note ?? []);
		expect(emis - less).toBe(Number(savingNote?.fig.amount));
		expect(less).toBe(interest);
	});

	it('ranks the parts by size, with the parts with nothing in them on one quiet line', () => {
		const m = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP').moved;
		expect(m.parts.map((p) => p.label)).toEqual(['Saved', 'Markets', 'Currency', 'Accrual']);
		const sizes = m.parts.map((p) => Math.abs(signed(p.fig)));
		expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
		expect(m.zero?.text).toBe(
			'Revaluations, corrections and other: none. Nothing revalued, corrected, opened or closed in October.'
		);
		expect(m.aside).toBe('October, to Mon 26 Oct');
		expect(m.why).toBe('Why did net worth change in October?');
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
		const fell = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP', 'markets-fell').moved;
		expect(signed(part(fell, 'markets')?.fig)).toBe(-2400);
		expect(fell.head?.fig).toEqual({ amount: '1724', currency: 'GBP', pre: '▲ ' });
		const down = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP', 'net-fell').moved;
		expect(down.parts[0]?.label).toBe('Markets');
		expect(down.head?.up).toBe(false);
		expect(down.total?.fig).toEqual({ amount: '676', currency: 'GBP', pre: '▼ ' });
		expect(down.head?.line[0]?.text).toBe('Net worth fell, from ');
	});

	it('in rupees the currency part turns round: the pound’s rise on the UK records', () => {
		const m = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'INR').moved;
		const currency = part(m, 'currency');
		expect(currency?.up).toBe(true);
		expect(m.parts[1]?.id).toBe('currency');
		expect(currency?.note[0]?.text).toBe('the pound rose, ₹112.02 to ₹112.50, on the UK records');
		expect(m.head?.fig.amount).toBe('805331');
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

	it('on the first day of a month: no parts yet, October closed one tap away, and no saving card', () => {
		const built = moved(new StubHousehold(), HOUSEHOLD, 'Household', 'GBP', 'first-day');
		expect(built.saving).toBeUndefined();
		expect(built.moved.parts).toEqual([]);
		expect(built.moved.aside).toBe('November, from Sun 1 Nov');
		expect(built.moved.previous?.note).toBe('closed · saved, markets, currency, accrual');
		expect(built.moved.previous?.moved.total?.fig.amount).toBe('5304');
	});

	it('names whose view it is: Asha’s, or the member’s own', () => {
		const asha = moved(new StubHousehold(), 'asha', 'Asha', 'GBP').moved;
		expect(asha.aside).toBe('Asha · October, to Mon 26 Oct');
		expect(asha.head?.line[0]?.text).toBe('Asha’s net worth rose, from ');
		expect(part(asha, 'markets')?.note[0]?.text).toBe('2 funds: Parag Parikh Flexi Cap and NASDAQ 100 ETF');
		const me = moved(new StubHousehold(), 'arun', 'Me', 'GBP').moved;
		expect(me.why).toBe('Why did my net worth change in October?');
	});

	it('holds a record added since the night’s figures in Other, so the parts still add up to the hero', () => {
		const h = new StubHousehold();
		h.add(monzoSavings('5000', 'arun'), new Date('2026-10-26T09:41:00'), 'added in the chat');
		const m = moved(h, HOUSEHOLD, 'Household', 'GBP').moved;
		const other = part(m, 'other');
		expect(signed(other?.fig)).toBe(5000);
		expect(other?.records[0]?.href).toMatch(/^\/assets\//);
		expect(String(amountsIn(m.head?.line ?? [])[1])).toBe(buildOverview(h, HOUSEHOLD, 'GBP').hero.net?.amount);
		expect(m.zero?.text).toBe('Revaluations and corrections: none. Nothing revalued or corrected in October.');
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
		expect(explainChange(new StubHousehold({ empty: true }), HOUSEHOLD)).toBeUndefined();
		expect(buildMoved(new StubHousehold({ empty: true }), HOUSEHOLD, 'Household', 'GBP')).toBeUndefined();
	});
});
