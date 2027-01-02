// MA-502: an answer as it lies on the page, and the order the keys meet it in.
import { describe, expect, it } from 'vitest';
import { countOf, kindOf, layOut, stepIn, type Layout } from './lay.ts';
import { source } from './made-up.ts';
import { answer, indexOf } from './match.ts';
import type { FindMark } from './types.ts';

const index = indexOf(source());
const lay = (text: string, marks: FindMark[] = [], o: { hidden?: boolean; lately?: string[] } = {}): Layout => {
	const hidden = o.hidden ?? false;
	return layOut(index, answer(index, { text, marks, sort: 'big' }, hidden), { hidden, lately: o.lately ?? [] });
};
const keys = (list: readonly { key: string }[]) => list.map((o) => o.key);

describe('MA-502: the wall', () => {
	it('MA-502: the kinds largest first and their finer types after; in the ring’s order while amounts are hidden', () => {
		const wall = lay('');
		expect(keys(wall.tiles)).toEqual(['T:property', 'T:pensions', 'T:investments', 'T:deposits', 'T:cash']);
		expect(keys(wall.cells).slice(0, 4)).toEqual(['S:house', 'S:flat', 'S:building', 'S:workplace_pension']);
		expect(wall.tiles[0]?.count).toBe(3);
		const [first, ...rest] = index.source.types;
		const other = { ...index, source: { ...index.source, types: first ? [...rest, first] : [] } };
		const at = answer(other, { text: '', marks: [], sort: 'big' }, true);
		expect(keys(layOut(other, at, { hidden: true, lately: [] }).tiles)[0]).toBe('T:pensions');
	});

	it('MA-502: the finer types go by size only for who may see it; hidden, in the order of the words of What', () => {
		const from = source();
		const turned = indexOf({ ...from, records: from.records.toReversed() });
		const cells = (hidden: boolean) =>
			keys(layOut(turned, answer(turned, { text: '', marks: [], sort: 'big' }, hidden), { hidden, lately: [] }).cells);
		const of = (list: string[]) =>
			list.filter((k) => ['S:share', 'S:mutual_fund', 'S:oeic', 'S:commodity'].includes(k));
		expect(of(cells(false))).toEqual(['S:share', 'S:oeic', 'S:mutual_fund', 'S:commodity']);
		expect(of(cells(true))).toEqual(['S:share', 'S:mutual_fund', 'S:oeic', 'S:commodity']);
	});

	it('MA-502: under them the ways to ask, each with what is there and how many', () => {
		const { ways } = lay('');
		expect(ways.map((w) => w.title)).toEqual(['When it ends', 'How soon', 'Whose', 'Where', 'Who holds it']);
		expect(ways[0]?.options.map((o) => o.form === 'way' && o.label)).toEqual(['This year', '2027', '2028', '2031']);
		// a bank that holds one thing is found by its name, and is no line of the wall
		expect(ways.at(-1)?.options.map((o) => o.form === 'way' && o.label)).toEqual(['Lotus Bank', 'Northgate']);
	});

	it('MA-502: a way with nothing to choose between is not there', () => {
		const one = source();
		const uk = indexOf({ ...one, records: one.records.filter((r) => ['home', 'pot'].includes(r.id)) });
		const wall = layOut(uk, answer(uk, { text: '', marks: [], sort: 'big' }, false), { hidden: false, lately: [] });
		expect(wall.ways.map((w) => w.id)).toEqual(['tag', 'who']);
	});

	it('MA-502: looked at lately is at most four, and only what is still on record', () => {
		expect(lay('').groups).toEqual([]);
		const [late] = lay('', [], { lately: ['gone', 'fd1', 'home', 'ppf', 'nps', 'isa'] }).groups;
		expect(keys(late?.options ?? [])).toEqual(['R:fd1', 'R:home', 'R:ppf', 'R:nps']);
	});
});

describe('MA-502: the answers', () => {
	it('MA-502: one type stands large over its records, which say when they end', () => {
		const at = lay('fd');
		expect(at.lead.map((o) => [o.key, o.form])).toEqual([['S:fixed_deposit', 'whole']]);
		expect(at.groups.map((g) => [g.title, g.label])).toEqual([[undefined, 'Fixed deposits']]);
		expect(at.groups[0]?.options.map((o) => o.form === 'row' && o.note)).toEqual([
			'Matures Apr 2028',
			'Matures Mar 2027'
		]);
	});

	it('MA-502: two types stand side by side over what was found', () => {
		const at = lay('fund');
		expect(at.lead.map((o) => [o.key, o.form])).toEqual([
			['S:mutual_fund', 'card'],
			['S:oeic', 'card']
		]);
		expect(keys(at.groups[0]?.options ?? [])).toEqual(['R:world', 'R:growth']);
		expect(keys(at.all)).toEqual(['S:mutual_fund', 'S:oeic', 'R:world', 'R:growth']);
	});

	it('MA-502: the best record stands large, the rest under their kinds with how many there are', () => {
		const at = lay('mani');
		expect(at.lead.map((o) => [o.key, o.form])).toEqual([['R:hill', 'best']]);
		expect(at.groups.map((g) => [g.title, g.aside])).toEqual([['Deposits', '2']]);
		const akash = lay('akash').groups;
		expect(akash.length).toBeGreaterThan(2);
		expect(akash.every((g) => g.title !== undefined)).toBe(true);
		// of one kind alone it is not named again
		expect(lay('view').groups.map((g) => [g.title, g.label])).toEqual([[undefined, 'Property']]);
	});

	it('MA-502: a note every one of them would carry is not said', () => {
		const at = lay('', [{ f: 'type', v: 'investments' }]);
		expect(at.groups[0]?.options.every((o) => o.form === 'row' && o.note === '')).toBe(true);
	});

	it('MA-502: with nothing found, the nearest type or one to start from', () => {
		expect(lay('annuity').instead.map((o) => [o.key, o.form])).toEqual([['T:pensions', 'card']]);
		expect(lay('zzz').instead.map((o) => o.key)).toContain('W:type:cash');
	});

	it('MA-502: the keys go round', () => {
		const { all } = lay('fund');
		expect(stepIn(all, 'S:mutual_fund', 1)).toBe('S:oeic');
		expect(stepIn(all, 'S:mutual_fund', -1)).toBe('R:growth');
		expect([stepIn(all, null, 1), stepIn(all, null, -1), stepIn([], null, 1)]).toEqual([
			'S:mutual_fund',
			'R:growth',
			null
		]);
	});

	it('MA-502: how many, and what a record is', () => {
		const ppf = index.source.records.find((r) => r.id === 'ppf');
		const kind = ppf && kindOf(index, ppf);
		expect([kind?.each, kind && countOf(kind, 1), kind && countOf(kind, 2)]).toEqual([
			'PPF',
			'1 account',
			'2 accounts'
		]);
		expect(ppf && kindOf(index, { ...ppf, sub: undefined })?.id).toBe('deposits');
	});
});
