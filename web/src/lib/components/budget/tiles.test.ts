import { describe, expect, it } from 'vitest';
import { buildBudget } from '#lib/stub/budget-page.ts';
import { BUDGET_DAY, FIRST_MONTH, addCategory } from '#lib/stub/budget-plan.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import type { BudgetCategory, BudgetView, SpendingDetail } from '#lib/wealth/budget.ts';
import { maskedMoney } from '#lib/privacy/mask.ts';
import {
	LIST_LIMIT,
	MAX_TILES,
	OTHER,
	PHONE_LIMIT,
	foldList,
	limitFor,
	otherTile,
	placeOpen,
	spendTiles,
	sumFigs,
	tileShare,
	tileTone
} from './tiles.ts';

const at = (hm: string) => new Date(`${BUDGET_DAY}T${hm}:00`);
const CLOSE = SCENES.budget_close;
/** The categories by plan, largest first, as the page orders them (a stable sort: ties keep the plan's order). */
const byPlan = (rows: readonly { category: string; plan: number }[]) => [...rows].sort((a, b) => b.plan - a.plan);
const view = (h: StubHousehold, month?: string): BudgetView =>
	buildBudget(h, { month, view: 'household', currency: 'GBP' }, at('08:10'));
const spending = (v: BudgetView) =>
	v.details.find((d) => d.kind === 'spending') as SpendingDetail & { line: 'spending' };
const gbp = (amount: string) => ({ amount, currency: 'GBP' as const });
/** The category of that name; a test that asks for one that is not there fails. */
function named(rows: readonly BudgetCategory[], id: string): BudgetCategory {
	const row = rows.find((r) => r.id === id);
	if (!row) throw new Error(`no category ${id}`);
	return row;
}

/** A household with one category more than household-v5's, as board 4 draws a category the chat added. */
function withKids() {
	const h = new StubHousehold();
	addCategory(h, 'Kids’ activities', '60', 'UK', at('08:17'));
	return h;
}

describe('MA-381 AC4: the spending plan as tiles, largest plan first, the small ones as “Other N”', () => {
	it('folds the lines past seven into “Other N”: the seven largest plans as tiles', () => {
		const rows = spending(view(withKids())).rows;
		const plans = byPlan([...CLOSE.plan, { category: 'Kids’ activities', plan: 60 }]);
		expect(rows).toHaveLength(plans.length);
		expect(plans.length).toBeGreaterThan(MAX_TILES);
		const { tiles, other } = spendTiles(rows);
		expect(tiles).toHaveLength(MAX_TILES - 1);
		expect(tiles.map((r) => r.id)).toEqual(plans.slice(0, MAX_TILES - 1).map((p) => p.category));
		const folded = plans.slice(MAX_TILES - 1);
		expect(other).toHaveLength(folded.length);
		const o = otherTile(other);
		expect(o.title).toBe(`Other ${String(folded.length)}`);
		expect(o.names).toBe(folded.map((p) => p.category).join(', '));
		// The open month: the plan, added up; each small line keeps its own plan and stays whole when opened.
		const sum = String(folded.reduce((t, p) => t + p.plan, 0));
		expect(o.plan).toEqual([gbp(sum)]);
		expect(o.fig).toEqual([gbp(sum)]);
		expect(o.share).toBeUndefined();
	});

	it('shows every category as its own tile while there are eight or fewer', () => {
		const rows = spending(view(new StubHousehold())).rows.slice(0, 8);
		expect(spendTiles(rows)).toEqual({ tiles: rows, other: [] });
		expect(otherTile([]).share).toBeUndefined();
	});

	it('in a closed month fills each bar to what was spent against its plan, amber and “▲ over” past it', () => {
		const rows = spending(view(new StubHousehold(), FIRST_MONTH)).rows;
		const plans = byPlan(CLOSE.plan);
		expect(rows.map((r) => r.id)).toEqual(plans.map((p) => p.category));
		for (const p of CLOSE.plan) {
			const row = named(rows, p.category);
			expect(tileTone(row)).toBe(p.actual > p.plan ? 'over' : p.actual < p.plan ? 'under' : 'plain');
			expect(tileShare(row.meter)).toBe(Math.min(100, Math.round((p.actual / p.plan) * 1000) / 10));
		}
		expect(tileTone({ right: [{ text: 'on plan' }] })).toBe('plain');
		// The lines past seven fold into Other, its bar what they spent against their plans.
		const folded = plans.slice(MAX_TILES - 1);
		const o = otherTile(spendTiles(rows).other);
		expect(o.title).toBe(`Other ${String(folded.length)}`);
		const plan = folded.reduce((t, p) => t + p.plan, 0);
		const spent = CLOSE.plan.filter((p) => folded.includes(p)).reduce((t, p) => t + p.actual, 0);
		expect(o.plan).toEqual([gbp(String(plan))]);
		expect(o.fig).toEqual([gbp(String(spent))]);
		expect(o.share).toBe(Math.min(100, Math.floor((spent * 1000) / plan) / 10));
	});

	it('says how a month still open stands: its plan, with no bar', () => {
		const rows = spending(view(new StubHousehold())).rows;
		expect(rows.every((r) => tileShare(r.meter) === undefined && tileTone(r) === 'plain')).toBe(true);
		expect(tileShare({ fill: 10, tick: 0, aria: '' })).toBe(100);
		expect(tileShare({ fill: 0, tick: 0, aria: '' })).toBe(0);
	});

	it('opens a tile in place, and keeps a category open where a correction moves it across the fold', () => {
		const tiles = [{ id: 'Groceries' }, { id: 'Transport' }];
		const other = [{ id: 'Giving' }, { id: 'Health' }];
		expect(placeOpen(undefined, undefined, tiles, other)).toEqual({ tile: undefined, inner: undefined });
		expect(placeOpen('Groceries', undefined, tiles, other)).toEqual({ tile: 'Groceries', inner: undefined });
		expect(placeOpen(OTHER, undefined, tiles, other)).toEqual({ tile: OTHER, inner: undefined });
		expect(placeOpen(OTHER, 'Health', tiles, other)).toEqual({ tile: OTHER, inner: 'Health' });
		// Groceries' plan corrected down past the fold: Other opens, with Groceries open inside it.
		expect(placeOpen('Groceries', undefined, [{ id: 'Transport' }], [{ id: 'Groceries' }])).toEqual({
			tile: OTHER,
			inner: 'Groceries'
		});
		// Health's plan corrected up out of Other: its own tile opens.
		expect(placeOpen(OTHER, 'Health', [{ id: 'Health' }], [{ id: 'Giving' }])).toEqual({
			tile: 'Health',
			inner: undefined
		});
		expect(placeOpen(OTHER, 'Gone', tiles, other)).toEqual({ tile: OTHER, inner: undefined });
		expect(placeOpen(OTHER, undefined, tiles, [])).toEqual({ tile: undefined, inner: undefined });
		expect(placeOpen('Gone', undefined, tiles, other)).toEqual({ tile: undefined, inner: undefined });
	});

	it('adds money as decimal strings, one sum for each currency, never converting', () => {
		expect(sumFigs([gbp('0.1'), gbp('0.2')])).toEqual([gbp('0.3')]);
		expect(sumFigs([gbp('1456'), gbp('347.50'), gbp('350.5')])).toEqual([gbp('2154')]);
		expect(sumFigs([gbp('-12.25'), gbp('2')])).toEqual([gbp('-10.25')]);
		expect(sumFigs([gbp('60'), { amount: '25000', currency: 'INR' }, gbp('40')])).toEqual([
			gbp('100'),
			{ amount: '25000', currency: 'INR' }
		]);
		expect(sumFigs([])).toEqual([]);
		const mixed = otherTile([
			{
				id: 'A',
				key: '',
				right: [],
				fig: gbp('10'),
				plan: { fig: { amount: '900', currency: 'INR' } },
				rises: { key: '', label: '', from: '' },
				meter: { fill: 1, tick: 1, aria: '' }
			},
			{
				id: 'B',
				key: '',
				right: [],
				fig: gbp('5'),
				plan: { fig: gbp('5') },
				rises: { key: '', label: '', from: '' },
				meter: { fill: 1, tick: 1, aria: '' }
			}
		]);
		expect(mixed.plan).toHaveLength(2);
		expect(mixed.share).toBeUndefined();
		const free = otherTile([
			{
				id: 'A',
				key: '',
				right: [],
				fig: gbp('3'),
				plan: { fig: gbp('0') },
				rises: { key: '', label: '', from: '' },
				meter: { fill: 3, tick: 0, aria: '' }
			}
		]);
		expect(free.share).toBe(100);
	});
});

describe('MA-381 AC2: a list shows eight rows (five under 600 px), then the rest as one line and “Show all”', () => {
	const rows = Array.from({ length: 13 }, (_, n) => n);

	it('cuts a long list at its limit, and shows every row once opened', () => {
		expect(limitFor(false)).toBe(LIST_LIMIT);
		expect(limitFor(true)).toBe(PHONE_LIMIT);
		expect(foldList(rows, LIST_LIMIT)).toEqual({ shown: rows.slice(0, 8), rest: rows.slice(8) });
		expect(foldList(rows, PHONE_LIMIT).shown).toHaveLength(5);
		expect(foldList(rows, PHONE_LIMIT).rest).toHaveLength(8);
		expect(foldList(rows, LIST_LIMIT, true)).toEqual({ shown: rows, rest: [] });
	});

	it('leaves a list of eight or fewer whole', () => {
		expect(foldList(rows.slice(0, 8), LIST_LIMIT)).toEqual({ shown: rows.slice(0, 8), rest: [] });
		expect(foldList([], LIST_LIMIT)).toEqual({ shown: [], rest: [] });
	});
});

describe('MA-381 AC6: with amounts hidden the tiles keep their bars and their words', () => {
	it('fills the same share and keeps “over” and “under”, while every amount reads as the mask', () => {
		const rows = spending(view(new StubHousehold(), FIRST_MONTH)).rows;
		const over = CLOSE.plan.find((p) => p.actual > p.plan);
		const row = named(rows, over?.category ?? '');
		expect(tileShare(row.meter)).toBe(100);
		expect(row.right.filter((p) => p.text).map((p) => p.text)).toEqual(['▲ ', ' over']);
		const [sum] = otherTile(spendTiles(rows).other).fig;
		expect(sum && maskedMoney(sum.amount, sum.currency, true)).toBe('£••••');
	});
});
