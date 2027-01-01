// MA-497 (3a): finding records on Assets' islands, on the made-up household: which fit, the one figure the api has for
// them and none where it has none, and what a record did, end to end.
import { describe, expect, it } from 'vitest';
import type { AssetsPage } from '#lib/wealth/records.ts';
import {
	asksFor,
	beside,
	bestIsle,
	countText,
	figOf,
	fits,
	fitting,
	grewOf,
	inPage,
	paysOf,
	recordsOf,
	tooLong,
	type Rec
} from './find.ts';
import { pageOf } from './made-up.ts';

const page = pageOf();
const { isles } = page;
const records = recordsOf(isles, page.groups);
const isleOf = (id: string) => {
	const isle = isles.kinds.find((k) => k.id === id);
	if (!isle) throw new Error(`no island ${id}`);
	return isle;
};
const recOf = (id: string): Rec => {
	const rec = records.get(id);
	if (!rec) throw new Error(`no record ${id}`);
	return rec;
};
const gbp = (amount: string) => ({ amount, currency: 'GBP' as const });

describe('MA-497: finding records on the islands', () => {
	it('MA-497: every record stands on its island with its row, and nothing asked keeps them all', () => {
		expect(records.size).toBe(page.groups.reduce((n, g) => n + g.rows.length, 0));
		expect([...records.values()].every((r) => r.row?.id === r.thing.id)).toBe(true);
		expect(asksFor({})).toBe(false);
		expect(fitting(isleOf('deposits'), records, {})).toBe(isleOf('deposits').things);
	});

	it('MA-497: a member, a country, a word and a step each keep their own, and together keep what has them all', () => {
		const india = fitting(isleOf('deposits'), records, { where: 'IN' });
		const mani = fitting(isleOf('deposits'), records, { who: 'mani' });
		const both = fitting(isleOf('deposits'), records, { who: 'mani', where: 'IN' });
		expect(india.length).toBeGreaterThan(0);
		expect(both.every((t) => india.includes(t) && mani.includes(t))).toBe(true);
		expect(fitting(isleOf('property'), records, { word: 'liquid' })).toEqual([]);
		expect(fitting(isleOf('property'), records, { word: 'illiquid' }).length).toBeGreaterThan(0);
		const up = [...records.values()].filter((r) => fits(r, { step: { way: 'up' } }));
		expect(up.length).toBeGreaterThan(0);
		expect(up.every((r) => r.row?.moved?.some((m) => m.way === 'up'))).toBe(true);
		const shares = [...records.values()].filter((r) => fits(r, { step: { way: 'up', of: 'investments' } }));
		expect(shares.every((r) => r.kind === 'investments')).toBe(true);
		expect(shares.length).toBeLessThan(up.length);
	});

	it('MA-502: what the search found is kept to, and nobody has worked out its figure', () => {
		const only = new Set(['home', 'pune']);
		expect(asksFor({ only })).toBe(true);
		expect(fitting(isleOf('property'), records, { only }).map((t) => t.id)).toEqual(['home', 'pune']);
		expect(fitting(isleOf('deposits'), records, { only })).toEqual([]);
		expect(figOf(isleOf('property'), { only }, 2)).toBeUndefined();
	});

	it('MA-497: a record with no tags carries no word', () => {
		const { thing, kind } = recOf('home');
		const { tags: _none, ...bare } = thing;
		expect(fits({ thing: bare, kind }, { word: 'illiquid' })).toBe(false);
		expect(fits({ thing: bare, kind }, {})).toBe(true);
	});

	it('MA-497: the figure is the island’s own for one thing asked, and there is none for two', () => {
		const isle = isleOf('deposits');
		const mani = isle.who.find((p) => p.id === 'mani');
		expect(figOf(isle, {}, isle.things.length)).toBe(isle.fig);
		expect(figOf(isle, { who: 'mani' }, 3)).toBe(mani?.fig);
		expect(figOf(isle, { where: 'IN' }, 3)).toBe(isle.where.find((p) => p.id === 'IN')?.fig);
		expect(figOf(isle, { word: 'fixed_term' }, 3)).toBe(isle.soon.find((p) => p.id === 'fixed_term')?.fig);
		expect(figOf(isle, { who: 'mani', where: 'IN' }, 3)).toBeUndefined();
		expect(figOf(isle, { step: { way: 'up' } }, 3)).toBeUndefined();
	});

	it('MA-497: the island with the most of them is the one to turn to, and none when nothing fits', () => {
		expect(bestIsle(isles, records, { word: 'marketable' })).toBe('investments');
		expect(bestIsle(isles, records, { who: 'nobody' })).toBeUndefined();
	});

	it('MA-497: a list goes round, and an empty one goes nowhere', () => {
		expect(beside(['a', 'b', 'c'], 2, 1)).toBe('a');
		expect(beside(['a', 'b', 'c'], 0, -1)).toBe('c');
		expect(beside(['a', 'b', 'c'], -1, 1)).toBe('b');
		expect(beside<string>([], 0, 1)).toBeUndefined();
	});

	it('MA-497: the page’s currency is said first, and the record’s own beside it only where they differ', () => {
		const own = { amount: '100', currency: 'INR' as const };
		expect(inPage({ fig: own, alt: gbp('1') }, 'GBP')).toEqual({ main: gbp('1'), own });
		expect(inPage({ fig: gbp('1'), alt: own }, 'GBP')).toEqual({ main: gbp('1') });
		expect(inPage({ fig: own }, 'GBP')).toEqual({ main: own });
	});

	it('MA-497: how many fit is said in the island’s own words', () => {
		const isle = isleOf('property');
		expect(countText(isle, isle.things.length)).toBe(isle.count);
		expect(countText(isle, 2)).toBe(`2 of ${isle.count}`);
	});
});

describe('MA-497: what a record did', () => {
	const change = (way: 'up' | 'down') => ({
		way,
		good: way === 'up',
		fig: gbp('20'),
		size: 'small' as const,
		note: [{ fig: gbp('20') }, { text: ' more than the ' }, { fig: gbp('80') }, { text: ' put in' }]
	});
	const base = recOf('home').thing;
	const rec = (more: object, kind: Rec['kind'] = 'investments'): Rec => {
		const { change: _c, up: _u, down: _d, ...bare } = base;
		return { thing: { ...bare, ...more }, kind };
	};

	it('MA-497: what went in and what it rose by are lengths of one bar', () => {
		expect(grewOf(rec({ change: change('up'), up: 0.2 }), false)).toEqual({
			verb: 'Put in',
			put: gbp('80'),
			share: 0.8,
			way: 'up'
		});
	});

	it('MA-497: a fall is the part of what went in that is gone', () => {
		expect(grewOf(rec({ change: change('down'), down: 0.25 }, 'property'), false)).toMatchObject({
			verb: 'Paid',
			share: 0.8,
			way: 'down'
		});
	});

	it('MA-497: hidden, or not known, the two are halves, for a length would tell', () => {
		expect(grewOf(rec({ change: change('up'), up: 0.2 }), true)?.share).toBe(0.5);
		expect(grewOf(rec({ change: change('up') }), false)?.share).toBe(0.5);
		expect(grewOf(rec({}), false)).toBeUndefined();
	});

	it('MA-497: what it pays on its day is said once, and not when it is what it is worth already', () => {
		const due = (row: object) =>
			({ summary: { maturing: { rows: [{ id: 'a', ...row }] } } }) as unknown as Pick<AssetsPage, 'summary'>;
		const inr = { amount: '5000', currency: 'INR' as const };
		expect(paysOf('a', due({ fig: inr, sub: gbp('45') }), gbp('40'))).toEqual({ main: gbp('45'), own: inr });
		expect(paysOf('a', due({ fig: gbp('45') }), gbp('40'))).toEqual({ main: gbp('45') });
		expect(paysOf('a', due({ fig: gbp('40') }), gbp('40'))).toBeUndefined();
		expect(paysOf('b', due({ fig: gbp('40') }), gbp('40'))).toBeUndefined();
	});
});

describe('MA-497: amounts side by side', () => {
	it('MA-497: all of them are written in short when one has no room whole', () => {
		const inr = (amount: string) => ({ amount, currency: 'INR' as const });
		expect(tooLong([inr('8690708'), undefined], 10)).toBe(false);
		expect(tooLong([inr('8690708'), inr('21789861')], 10)).toBe(true);
	});
});
