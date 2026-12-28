// MA-491 (2a "States of matter", picked 27 Dec 2026): the two tags on a row and a record's page, the key over the kinds and
// the dark card's three figures, as a member sees and hears them, on a made-up household.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import type { Change } from '#lib/wealth/change.ts';
import type { AssetsPage, ListGroup, ListRow } from '#lib/wealth/records.ts';
import { LIQUIDITIES, NATURES, TAG_WORDS } from '#lib/wealth/tags.ts';
import { keptGroups, type Choice } from './keep.ts';
import { ofRow } from './meaning.ts';
import { PAGE, gbp, type TagCase } from './tag-cases.ts';
import TagCases from './TagCases.svelte';
import { TagView } from './view.svelte.ts';

const html = (c: TagCase, on = false) => render(TagCases, { props: { c, on } }).body;
/** The words of a rendering, tags and hydration marks gone, for reading. */
const words = (h: string) =>
	h
		.split(/<[^>]*>/)
		.join(' ')
		.replaceAll('&nbsp;', ' ')
		.replace(/\s+/g, ' ')
		.trim();
const count = (h: string, part: string) => h.split(part).length - 1;
const kept = (choice?: Choice) => {
	const view = new TagView(() => PAGE);
	if (choice) view.pick(choice);
	return view;
};
const list = (choice?: Choice, open?: string, on = false) =>
	html({ kind: 'list', groups: PAGE.groups, view: kept(choice), ...(open ? { open } : {}) }, on);
const rowOf = (kind: string, id: string): ListRow => {
	const row = PAGE.groups.find((g) => g.id === kind)?.rows.find((r) => r.id === id);
	if (!row) throw new Error(id);
	return row;
};
/** Every amount in pounds on a page, in the order it stands there. */
const amounts = (h: string) => words(h).match(/£[\d,.]+k?/g) ?? [];

describe('a record’s two tags', () => {
	it('MA-491 AC1: a row says how near it is to cash, its date, then whether it can be moved', () => {
		const h = html({ kind: 'row', row: rowOf('deposits', 'ppf_1') });
		expect(words(h)).toBe(
			'AA PPF · Lotus Bank £6,172 Akash · UK Locked in until Mar 2031 , Movable , PPF · Lotus Bank. What it means'
		);
		expect([count(h, 'data-art="locked_in"'), count(h, 'data-art="movable"')]).toEqual([1, 1]);
	});

	it('MA-491 AC1: its name is the link and its tags are a press of their own, neither inside the other', () => {
		const h = html({ kind: 'row', row: rowOf('deposits', 'fd_0') });
		const link = h.slice(h.indexOf('<a '), h.indexOf('</a>'));
		expect(link).toContain('Fixed deposit 0');
		expect(link).not.toContain('<button');
		expect(count(h, `data-testid="${TestIDs.tag}"`)).toBe(1);
		// what rose stands on the row too, as a press of its own (MA-492)
		expect(words(h)).toContain('up 12.4%');
	});

	it('MA-491 AC1: a row from a server that sends no tags, and a row under a step of the trail, are as they were', () => {
		const { tags: _tags, about: _about, ...bare } = rowOf('deposits', 'ppf_1');
		const h = html({ kind: 'row', row: bare });
		expect(h).toMatch(/<a class="rr"/);
		expect(words(h)).toBe('AA PPF · Lotus Bank Akash · UK · as it was £6,172');
		const part = html({ kind: 'row', row: rowOf('deposits', 'ppf_1'), part: { way: 'in', fig: gbp('5003') } });
		expect(part).toMatch(/<a class="rr"/);
		expect(words(part)).toBe('AA PPF · Lotus Bank Akash · UK · as it was £5,003');
	});

	it('MA-492 AC2: under the step it rose by, its part is lit, and holds no press of its own in the link', () => {
		const h = html({ kind: 'row', row: rowOf('deposits', 'fd_0'), part: { way: 'up', fig: gbp('1207') } });
		expect(words(h)).toContain('up £1,207');
		expect(h).not.toContain('<button');
		const fell = html({ kind: 'row', row: rowOf('deposits', 'fd_0'), part: { way: 'down', fig: gbp('77') } });
		expect(words(fell)).toContain('▼ £77');
	});

	it('MA-491 AC5: on its page each tag is a chip with its word, blue only where it counts as liquid', () => {
		const pension = rowOf('pensions', 'pension_1').tags;
		const cash = rowOf('cash', 'cash_2').tags;
		if (!pension || !cash) throw new Error('tags');
		const near = html({ kind: 'chip', tags: pension, which: 'liquidity' });
		expect(words(near)).toBe('Locked in until 57 . What it means');
		expect(near).not.toContain('is-liquid');
		expect(words(html({ kind: 'chip', tags: pension, which: 'nature' }))).toBe('Movable . What it means');
		const matured = html({ kind: 'chip', tags: cash, which: 'liquidity' });
		expect(words(matured)).toBe('Liquid matured . What it means');
		expect(matured).toContain('is-liquid');
	});

	it('MA-491 AC5: pressed, it says the word, the record, what it means and the record’s own sentence', () => {
		const row = rowOf('pensions', 'pension_1');
		if (!row.tags) throw new Error('tags');
		const text = words(html({ kind: 'meanings', meanings: ofRow(row, row.tags, kept()) }));
		expect(text).toBe(
			`Locked in Workplace pension ${TAG_WORDS.locked_in.means} Opens at 57. Show only these 5 ` +
				`Movable ${TAG_WORDS.movable.means} Show only these 13`
		);
	});

	it('MA-491 AC1: each word has a drawing of its own, which a screen reader skips', () => {
		const drawn = [...NATURES, ...LIQUIDITIES].map((id) => html({ kind: 'meanings', meanings: [{ id }] }));
		const shapes = drawn.map((h) => (h.match(/class="tgv-[^>]*>/g) ?? []).join(' '));
		expect(new Set(shapes).size).toBe(7);
		for (const svg of drawn) expect(svg).toContain('aria-hidden="true"');
	});
});

describe('the key over the kinds', () => {
	it('MA-491 AC2: every word with how many records carry it, and one that none does is not pressed', () => {
		const h = html({ kind: 'key', view: kept() });
		expect(words(h)).toBe(
			'Can it be moved? 2 Immovable 13 Movable Liquid now 2 Liquid 0 Marketable Non-liquid 6 Fixed term 5 Locked in ' +
				'2 Illiquid All 15 records shown.'
		);
		expect(h).toContain('aria-label="Locked in, 5 records. Show only these"');
		expect(count(h, ' disabled')).toBe(1);
		expect(h).not.toContain('aria-pressed="true"');
	});

	it('MA-491 AC3: kept to a word it says what it means, how many of all, and what they come to of the dark card’s', () => {
		const text = words(html({ kind: 'key', view: kept('locked_in') }));
		expect(text).toContain(`Locked in. ${TAG_WORDS.locked_in.means} 5 of 15 records · £98,198 of the £638,211 locked`);
		expect(text).toContain('Locked in: 5 of 15 records shown.');
		// the only word of its two on the page is the whole of the figure
		expect(words(html({ kind: 'key', view: kept('liquid') }))).not.toContain('liquid now');
	});

	it('MA-491 AC2: a figure of the dark card presses both its words, and each figure is a press with its drawings', () => {
		const h = html({ kind: 'key', view: kept('locked') });
		expect(count(h, 'aria-pressed="true"')).toBe(2);
		expect(words(h)).toContain('7 of 15 records · £638,211 Locked: 7 of 15 records shown.');
		const { hero } = PAGE.summary;
		const card = html({ kind: 'hero', hero, view: kept('locked') });
		expect([count(card, '<button'), count(card, 'aria-pressed="true"'), count(card, '<svg')]).toEqual([3, 1, 5]);
		expect(html({ kind: 'hero', hero, view: kept('illiquid') })).toMatch(/lt-sum holds/);
	});

	it('MA-491 AC2: without tags on the page the dark card is as it was, and its rise stands beside its total', () => {
		const { hero } = PAGE.summary;
		const plain = html({ kind: 'hero', hero });
		expect(plain).not.toContain('<button');
		expect(plain).not.toContain('<svg');
		const change: Change = { way: 'up', good: true, fig: gbp('4242'), words: 'gained, on record', note: [] };
		expect(words(html({ kind: 'hero', hero, change }))).toContain('up £4,242, gained, on record');
	});
});

describe('the kinds kept to a word', () => {
	it('MA-491 AC2: with none picked they are all there as they are, and the key is over them', () => {
		const h = list();
		expect(count(h, `data-testid="${TestIDs.listKind}"`)).toBe(4);
		expect(h).toContain(`data-testid="${TestIDs.tagKey}"`);
		expect(words(h)).toContain('one open at a time');
	});

	it('MA-491 AC3: a kind with some says how many of its own and its own figure, and its bar stands down', () => {
		const h = list('locked_in');
		const text = words(h);
		expect(text).toContain('Deposits · 4 of 10 £11,784');
		expect(text).toContain('Pensions · 1 £86,413');
		expect(text).toContain('Property · none of 2');
		expect(text).toContain('Cash · none of 2');
		expect(text).toContain('Show all 15');
		expect(count(h, `data-testid="${TestIDs.listKind}"`)).toBe(2);
		expect(h).not.toContain('class="kb"');
		expect(text).not.toContain('£911');
	});

	it('MA-491 AC3: five or fewer of its records are all there; past five the first three, how many more, and all of them', () => {
		const few = list('locked_in', 'deposits');
		expect(count(few, 'lt-row')).toBe(4);
		for (const name of ['PPF · Lotus Bank', 'Policy, first', 'Policy, second', 'Policy, third'])
			expect(few).toContain(name);
		expect(few).not.toContain('Fixed deposit 0');
		expect(few).not.toContain(TestIDs.listShowAll);

		const many = list('fixed_term', 'deposits');
		expect(count(many, 'lt-row')).toBe(3);
		expect(words(many)).toContain('The other 3 deposits Show all 6 deposits');
		// what those three come to is on no record, so no amount is given
		expect(words(many)).not.toContain('£21,027');
	});

	it('MA-491 AC3: no amount on it is one the page was not sent', () => {
		const sent = JSON.stringify(PAGE);
		const all: Choice[] = [...NATURES, ...LIQUIDITIES, 'now', 'locked'];
		for (const choice of all)
			for (const open of PAGE.groups.map((g) => g.id))
				for (const amount of amounts(list(choice, open)))
					if (!amount.endsWith('k')) expect(sent, `${choice} ${open}`).toContain(`"${amount.replace(/[£,]/g, '')}"`);
	});

	it('MA-491 AC6: with amounts hidden the words, counts and dates stay, and no amount is there to see or hear', () => {
		const h = list('locked_in', 'deposits', true);
		expect(h).not.toMatch(/[£₹$€]\s?\d/);
		const text = words(h);
		expect(text).toContain('5 of 15 records');
		expect(text).toContain('Deposits · 4 of 10');
		expect(text).toContain('until Mar 2031');
	});

	it('MA-491 AC7: an old server’s page, and Debts, are as they were: no key, no tag, every kind a press', () => {
		const bare: ListGroup[] = PAGE.groups.map(({ split: _split, ...g }) => ({
			...g,
			rows: g.rows.map(({ tags: _tags, about: _about, change: _change, ...r }) => r)
		}));
		const old = new TagView(() => ({ groups: bare, summary: PAGE.summary }));
		old.pick('locked_in');
		for (const c of [
			{ kind: 'list', groups: bare, view: old, open: 'deposits' },
			{ kind: 'list', groups: bare, base: '/debts', open: 'deposits' }
		] satisfies TagCase[]) {
			const h = html(c);
			for (const id of [TestIDs.tagKey, TestIDs.tag, 'lt-row', 'none of']) expect(h).not.toContain(id);
			expect(count(h, `data-testid="${TestIDs.listKind}"`)).toBe(4);
			expect(words(h)).toContain('The other 7 deposits · £21,027 Show all 10 deposits');
		}
	});

	it('MA-484, MA-465: a whole kind still sends its bar to its records, and still gives what the rest come to', () => {
		const pieces: ListGroup[] = PAGE.groups.map((g) =>
			g.id === 'deposits' && g.rest
				? { ...g, rows: g.rows.map((r) => ({ ...r, part: 0.08 })), rest: { ...g.rest, part: 0.2 } }
				: g
		);
		const h = html({ kind: 'list', groups: pieces, view: kept(), open: 'deposits' });
		expect(count(h, 'class="kp-way"')).toBe(4);
		expect(words(h)).toContain('The other 7 deposits · £21,027 Show all 10 deposits');
		expect(html({ kind: 'list', groups: pieces, view: kept('fixed_term'), open: 'deposits' })).not.toContain('kp-way');
	});
});

describe('the smallest household’s list kept to a word', () => {
	const few = (choice: Choice) => html({ kind: 'few', groups: keptGroups(PAGE.groups, choice), view: kept(choice) });

	it('MA-491 AC3: a word more than five of a kind’s records carry draws three, how many more, and Show all', () => {
		const h = few('fixed_term');
		expect(words(h)).toContain('Deposits · Fixed term · 6 of 10 £19,553');
		expect(count(h, 'lt-row')).toBe(3);
		expect(words(h)).toContain('The other 3 deposits Show all 6 deposits');
		expect(count(h, `data-testid="${TestIDs.listShowAll}"`)).toBe(1);
	});

	it('MA-491 AC3: every record a word keeps is drawn or behind a Show all, and five or fewer need none', () => {
		for (const choice of [...NATURES, ...LIQUIDITIES, 'now', 'locked'] as Choice[])
			for (const group of keptGroups(PAGE.groups, choice)) {
				const h = html({ kind: 'few', groups: [group], view: kept(choice) });
				const all = count(h, 'lt-row') === group.rows.length;
				expect([group.id, count(h, TestIDs.listShowAll)]).toEqual([group.id, all ? 0 : 1]);
			}
	});

	const page = { groups: PAGE.groups, menus: [], summary: PAGE.summary } as unknown as AssetsPage;

	it('MA-491 AC3: that Show all opens on the word’s own records, not on what is kept of the whole page', () => {
		const [group] = keptGroups(PAGE.groups, 'fixed_term');
		if (!group) throw new Error('fixed_term');
		const h = html({ kind: 'all', group, view: kept('fixed_term'), page });
		expect(count(h, 'lt-row')).toBe(6);
		expect(words(h)).toContain('Deposits Fixed term · 6 deposits · £19,553');
		expect(words(h)).not.toContain('None in this country');
	});

	it('MA-489: Show all on Debts holds its loans after Assets has been read, though none of them is on that page', () => {
		const loans: ListGroup = {
			...{ id: 'loans', label: 'Loans · 2', tone: 'c1', total: gbp('9107') },
			rows: [rowOf('deposits', 'fd_1'), rowOf('deposits', 'fd_2')].map(({ tags: _tags, ...r }) => r)
		};
		const h = html({ kind: 'all', group: loans, view: kept(), page, base: '/debts' });
		expect(count(h, 'class="rr"')).toBe(2);
		expect(words(h)).toContain('£9,107');
	});
});

describe('what a kind rose and fell by, on its line', () => {
	const lit: ListGroup[] = PAGE.groups.map((g) =>
		g.id === 'deposits'
			? {
					...g,
					changes: [{ way: 'up', good: true, fig: gbp('911'), pct: '3%', size: 'small', note: [{ text: 'Rose' }] }]
				}
			: g
	);
	const line = (open?: string) => {
		const h = html({ kind: 'list', groups: lit, view: kept(), ...(open ? { open } : {}) });
		return h.slice(h.indexOf('data-line="deposits"'), h.indexOf('data-line="cash"'));
	};

	it('MA-492 AC2: a closed kind is one press, and its badge is read out; open, the badge is a press of its own', () => {
		const shut = line();
		expect(count(shut, '<button')).toBe(1);
		expect(shut).not.toContain(TestIDs.change);
		expect(words(shut)).toContain('up £911');
		const open = line('deposits');
		expect(count(open.slice(0, open.indexOf('l5-kbody')), `data-testid="${TestIDs.change}"`)).toBe(1);
	});

	it('MA-492 AC2: a press on a closed kind’s badge goes through to its line', () => {
		expect(line()).toMatch(/class="lt-lit [^"]*lt-over/);
		expect(line('deposits')).not.toContain('lt-over');
		const css = readFileSync(new URL('../../../styles/tags.css', import.meta.url), 'utf8');
		expect(css).toMatch(/\.lt-lit\.lt-over \{\s*pointer-events: none;/);
	});
});
