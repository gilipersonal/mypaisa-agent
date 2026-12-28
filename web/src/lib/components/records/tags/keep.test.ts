// MA-491 (2a): what a page kept to a word holds. A count is a count of the rows sent; every amount is one the page was
// sent, which the made-up household proves by giving each its own.
import { describe, expect, it } from 'vitest';
import type { ListGroup } from '#lib/wealth/records.ts';
import { LIQUIDITIES, NATURES, TAG_WORDS } from '#lib/wealth/tags.ts';
import {
	KEY,
	countOf,
	figOf,
	hides,
	holds,
	keptGroups,
	keptIn,
	meaningOf,
	nameOf,
	partOf,
	recordsText,
	totalOf,
	wordsOf,
	type Choice
} from './keep.ts';
import { ofRecord, ofRow } from './meaning.ts';
import { PAGE, gbp } from './tag-cases.ts';
import { TagView } from './view.svelte.ts';

const PARTS = PAGE.summary.hero.parts;
const group = (id: string): ListGroup => {
	const g = PAGE.groups.find((x) => x.id === id);
	if (!g) throw new Error(id);
	return g;
};
const view = () => new TagView(() => PAGE);

describe('a page kept to a word', () => {
	it('MA-491 AC1: the key asks both questions and holds each of the seven words once', () => {
		expect(KEY.map((g) => g.label)).toEqual(['Can it be moved?', 'Liquid now', 'Non-liquid']);
		expect(KEY.flatMap((g) => g.words).sort()).toEqual([...NATURES, ...LIQUIDITIES].sort());
	});

	it('MA-491 AC2: the dark card’s three figures are the words they are the sum of', () => {
		expect(PARTS.map(totalOf)).toEqual(['now', 'fixed_term', 'locked']);
		expect(wordsOf('now')).toEqual(['liquid', 'marketable']);
		expect(wordsOf('locked')).toEqual(['locked_in', 'illiquid']);
		const of: Choice[] = ['liquid', 'marketable', 'fixed_term', 'locked_in', 'illiquid', 'immovable', 'movable', 'now'];
		expect(of.map(partOf)).toEqual(['now', 'now', undefined, 'locked', 'locked', undefined, undefined, undefined]);
		expect([nameOf('now'), nameOf('locked'), nameOf('locked_in')]).toEqual(['Liquid now', 'Locked', 'Locked in']);
		expect(meaningOf('locked')).toBe('Not before a date or an age, or only by a sale.');
		expect(meaningOf('illiquid')).toBe(TAG_WORDS.illiquid.means);
		expect(totalOf({ id: 'debt', label: '', note: '' })).toBeUndefined();
	});

	it('MA-491 AC3: how many is counted, and how much is the figure sent for it, never a sum', () => {
		expect(countOf('locked', PAGE.tags)).toBe(7);
		expect(figOf('locked', PAGE.tags, PARTS)).toEqual(gbp('638211'));
		expect(figOf('locked_in', PAGE.tags, PARTS)).toEqual(gbp('98198'));
		expect(figOf('now', PAGE.tags, [])).toBeUndefined();
		expect([recordsText(1), recordsText(15)]).toEqual(['1 record', '15 records']);
	});

	it('MA-491 AC3: a figure of the dark card and the word it presses say the same, though the api rounds each by itself', () => {
		for (const part of PARTS) {
			const choice = totalOf(part);
			expect(choice && figOf(choice, PAGE.tags, PARTS)).toEqual(part.fig);
		}
		expect(PAGE.tags.find((t) => t.id === 'fixed_term')?.total).not.toEqual(PARTS[1]?.fig);
		expect(figOf('fixed_term', PAGE.tags, [])).toEqual(gbp('19554'));
	});

	it('MA-491 AC3: a kind is whole, or its records with the word and its split’s own figure, or none', () => {
		expect(keptIn(group('property'), 'illiquid')).toMatchObject({ whole: true, figs: [gbp('540011')], moved: true });
		const some = keptIn(group('deposits'), 'locked_in');
		expect(some.whole).toBe(false);
		expect(some.rows.map((r) => r.id)).toEqual(['ppf_1', 'policy_1', 'policy_2', 'policy_3']);
		expect(some.figs).toEqual([gbp('11784')]);
		expect(keptIn(group('cash'), 'locked_in')).toMatchObject({ rows: [], whole: false, figs: [], moved: false });
	});

	it('MA-491 AC3: what a kind rose by is shown with some of its records only when it is all theirs', () => {
		expect(keptIn(group('deposits'), 'fixed_term').moved).toBe(true);
		expect(keptIn(group('deposits'), 'locked_in').moved).toBe(false);
	});

	it('MA-491 AC3: a row carries a word by either of its tags, and a row with none carries none', () => {
		const [home] = group('property').rows;
		if (!home) throw new Error('home');
		expect((['immovable', 'illiquid', 'locked', 'movable', 'now'] as const).map((w) => holds(home, w))).toEqual([
			...[true, true, true],
			...[false, false]
		]);
		const { tags: _tags, ...bare } = home;
		expect(holds(bare, 'immovable')).toBe(false);
	});

	it('MA-491 AC3: the smallest household lists a kind under each word it holds, with that word’s own figure', () => {
		const both = keptGroups(PAGE.groups, 'movable');
		expect(both.map((g) => g.id)).toEqual(['pensions', 'deposits', 'cash']);
		const [part, ...others] = keptGroups(PAGE.groups, 'fixed_term');
		expect(others).toEqual([]);
		expect(part).toMatchObject({
			id: 'deposits-fixed_term',
			label: 'Deposits · Fixed term · 6 of 10',
			total: gbp('19553')
		});
		expect(part?.rows).toHaveLength(6);
		expect(part && 'rest' in part).toBe(false);
		const { split: _split, ...bare } = group('deposits');
		expect(keptGroups([bare], 'fixed_term')).toEqual([]);
	});

	it('MA-491: gives way to a kind an address names that the word leaves out', () => {
		const kept = keptGroups(PAGE.groups, 'fixed_term');
		const [first] = PAGE.groups;
		expect(first && hides('fixed_term', kept, first.id)).toBe(true);
		expect(first && hides(undefined, PAGE.groups, first.id)).toBe(false); // no word, and every kind is there
		expect(hides(undefined, PAGE.groups, 'no-such-kind')).toBe(false);
		expect(hides('fixed_term', kept)).toBe(false); // no kind is asked for
	});
});

describe('which word the page is kept to', () => {
	it('MA-491 AC4: a press keeps it, the same press or none lets it go, and another takes its place', () => {
		const v = view();
		expect(v.chosen).toBeUndefined();
		v.pick('locked_in');
		expect(v.chosen).toBe('locked_in');
		v.pick('locked_in');
		expect(v.chosen).toBeUndefined();
		v.pick('locked');
		v.pick('fixed_term');
		expect(v.chosen).toBe('fixed_term');
		v.pick(undefined);
		expect(v.chosen).toBeUndefined();
		expect([v.records, v.count('locked')]).toEqual([15, 7]);
	});

	it('MA-491 AC4: it holds for a page that has the word, and waits on one that has not', () => {
		let page: typeof PAGE | undefined = PAGE;
		const v = new TagView(() => page);
		v.pick('marketable');
		expect(v.chosen).toBeUndefined();
		v.pick('illiquid');
		page = undefined;
		expect([v.chosen, v.records, v.totals.length, v.fig('locked')]).toEqual([undefined, 0, 0, undefined]);
		page = PAGE;
		expect(v.chosen).toBe('illiquid');
	});

	it('MA-491 AC4: the list makes the change while it is drawn, and is told where the press was', () => {
		const v = view();
		const seen: unknown[] = [];
		const leave = v.taken((choice, turn, from) => {
			seen.push([choice, from]);
			turn();
		});
		v.pick('locked', 'card');
		v.pick('locked');
		expect(seen).toEqual([
			['locked', 'card'],
			[undefined, undefined]
		]);
		leave();
		v.pick('liquid', 'record');
		expect([seen.length, v.chosen]).toEqual([2, 'liquid']);
	});
});

describe('what a tag says when it is pressed', () => {
	const ppf = group('deposits').rows[6];
	if (!ppf?.tags) throw new Error('ppf');
	const tags = ppf.tags;

	it('MA-491 AC5: on a record’s page, its own sentence and the figure of Assets it counts in', () => {
		expect(ofRecord(tags, 'liquidity')).toEqual({
			id: 'locked_in',
			says: 'Pays on Mon 31 Mar 2031, not before.',
			foot: 'On Assets it is part of “Locked”.'
		});
		expect(ofRecord(tags, 'nature')).toEqual({ id: 'movable' });
		expect(ofRecord({ nature: 'movable', liquidity: 'fixed_term' }, 'liquidity')).toEqual({ id: 'fixed_term' });
	});

	it('MA-491 AC5: on Assets, both words, each with the records it would show', () => {
		const v = view();
		const [near, moved] = ofRow(ppf, tags, v);
		expect(near).toMatchObject({ id: 'locked_in', name: 'PPF · Lotus Bank' });
		expect([near?.act?.label, moved?.act?.label]).toEqual(['Show only these 5', 'Show only these 13']);
		near?.act?.go();
		expect(v.chosen).toBe('locked_in');
		const [again] = ofRow(ppf, tags, v);
		expect(again?.act?.label).toBe('Show all 15');
		again?.act?.go();
		expect(v.chosen).toBeUndefined();
	});

	it('MA-491 AC5: off the page of assets there is nothing to show only', () => {
		expect(ofRow(ppf, tags, undefined).every((m) => m.act === undefined)).toBe(true);
	});
});
