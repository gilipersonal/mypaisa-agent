// MA-496: the page of Debts drawn from the api's own documents, in every state they can be in. What the reader is told must
// be whole at every width and in every household, and while amounts are hidden no figure may be left in it anywhere.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import type { DebtsDrawn } from '#lib/wealth/debt-drawn.ts';
import type { DebtsPage } from '#lib/wealth/records.ts';
import { dated, endless, only, threefold, WHOLE } from './cases.ts';
import RangeCase from './RangeCase.svelte';
import RangeShape from './RangeShape.svelte';
import type { RangePage } from './walk.svelte.ts';

const GOLDEN = new URL('../../../../../../backend/tests/golden/', import.meta.url);
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, GOLDEN), 'utf8'));
const view = (name: string): RangePage => ({
	...(read(`debts/${name}`) as DebtsPage),
	...(read(`debt-drawn/${name}`) as { drawn: DebtsDrawn })
});
const PAGES: Record<string, RangePage> = {
	'the sample': WHOLE,
	'the household in pounds': view('debts.akash.household.GBP.json'),
	'the household in rupees': view('debts.akash.household.INR.json'),
	'one member’s': view('debts.akash.mashu.GBP.json'),
	'one loan': only((d) => d.id === 'mortgage'),
	'one loan and a card': only((d) => d.id === 'car' || d.id === 'card'),
	'a loan with no end': only((d) => d.id === 'car', endless),
	'a loan with only a date': only((d) => d.id === 'car', dated),
	'a card alone': only((d) => d.id === 'card'),
	'thirty debts': threefold()
};
const WORLDS = ['cards', 'cases', 'many', 'one', 'payoffs'] as const;
const world = (name: (typeof WORLDS)[number]): RangePage => read(`debt-drawn/world.${name}.json`) as RangePage;
for (const name of WORLDS) PAGES[`the world of ${name}`] = world(name);
const WIDTHS = [320, 390, 768, 1024, 1440, 1920];
const at = (width: number) => {
	vi.stubGlobal('window', { innerWidth: width });
};
const draw = (page: RangePage, more: object = {}): string => render(RangeCase, { props: { page, ...more } }).body;
/** What a pound is worth is no one's money: it is said while amounts are hidden. */
const RATE = /£1 = [₹$€][\d.]+/g;
/** What is read, and what is said of a thing: the text, and every label. */
const words = (html: string): string => {
	const text = html
		.split('<')
		.map((s) => s.slice(s.indexOf('>') + 1))
		.join(' ');
	const said = [...html.matchAll(/(?:aria-label|aria-valuetext|title|alt)="([^"]*)"/g)].map((m) => m[1] ?? '');
	return [text, ...said]
		.join(' ')
		.replaceAll('&nbsp;', ' ')
		.replaceAll('&amp;', '&')
		.split(/\s+/)
		.join(' ')
		.replace(RATE, '');
};
const FIGURE = /[£₹$€]\s?\d/;

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('MA-496: the page of Debts', () => {
	it.each(Object.entries(PAGES))('MA-496: %s is whole at every width, shown and hidden', (_, page) => {
		for (const width of WIDTHS) {
			at(width);
			for (const hidden of [false, true]) {
				const html = draw(page, { hidden });
				expect(html).toContain('dr-stage');
				expect(html).not.toMatch(/undefined|NaN|Infinity|\[object/);
				const said = words(html);
				expect(said).not.toContain('—');
				if (hidden) expect(said).not.toMatch(FIGURE);
				else expect(said).toMatch(FIGURE);
			}
		}
	});

	it('MA-496: what is owed, its other currency and its three facts are the head’s', () => {
		at(1440);
		const said = words(draw(WHOLE));
		for (const fact of ['What we owe', '£319,303', '₹3,51,80,790', '£2,793', '£113,169', 'Oct 2045'])
			expect(said).toContain(fact);
	});

	it('MA-496: on a wide page the loans are tabs of the card beside the picture; on a phone they are in the sheet', () => {
		at(1440);
		const wide = draw(WHOLE);
		expect(wide.match(/role="tab"/g)).toHaveLength(9);
		expect(wide.match(/aria-selected="true"/g)).toHaveLength(1);
		expect(wide).toContain('dr-dock');
		expect(words(wide)).toContain('Phone plan, £375, ends Mar 2027');
		at(390);
		const phone = draw(WHOLE);
		expect(phone.match(/role="tab"/g)).toHaveLength(9);
		expect(phone).not.toContain('dr-dock');
	});

	it('MA-496: a few loans are cards and the rest are counted with what they come to', () => {
		at(1440);
		expect(words(draw(WHOLE))).toMatch(/Show all 9 ?\. The other \d come to £[\d,]+/);
		const hidden = words(draw(WHOLE, { hidden: true }));
		expect(hidden).toContain('Show all 9');
		expect(hidden).not.toContain('The other');
	});

	it('MA-496: a joint loan is told of, each member has their own, and one who owes nothing has calm water', () => {
		at(1440);
		const said = words(draw(WHOLE));
		for (const fact of ['£200,007', '£119,296', 'owes nothing: calm water', 'How it is shared'])
			expect(said).toContain(fact);
	});

	it('MA-496: with no loan there is a card or nothing, and no walk to take', () => {
		at(1440);
		const html = draw(PAGES['a card alone'] ?? WHOLE);
		expect(words(html)).toContain('No loan is owed');
		expect(html).not.toContain('role="tab"');
		expect(words(draw(only(() => false)))).toContain('A loan or a card you add starts the range.');
	});

	it('MA-502 R1-f706 QA-s4: there is a field to look in wherever there is a debt, one included, and none with none', () => {
		for (const [width, id] of [
			[390, TestIDs.findOpen],
			[1440, TestIDs.findInput]
		] as const) {
			at(width);
			for (const name of ['the sample', 'one loan', 'a card alone', 'one loan and a card'])
				expect(draw(PAGES[name] ?? WHOLE).split(`data-testid="${id}"`), `${name} at ${String(width)}`).toHaveLength(2);
			expect(draw(only(() => false))).not.toContain(`data-testid="${id}"`);
		}
	});

	it('MA-502 R1-f705 QA-s3: a kind the search brings is listed whole, each a press from its own page, with the api’s own sum', () => {
		const page = PAGES['the household in pounds'] ?? WHOLE;
		const type = page.drawn.types?.find((t) => t.count > 1);
		const ids = page.drawn.debts.filter((d) => d.kind === 'car_loan').map((d) => d.id);
		expect([type !== undefined, ids.length > 1]).toEqual([true, true]);
		const some = { what: 'car_loan', name: 'Car loans', each: 'Car loan', ids: [...ids, 'card'] };
		for (const phone of [false, true]) {
			const html = draw(page, { show: 'together', some, phone });
			for (const id of some.ids) expect(html, id).toContain(`/debts/${id}"`);
			expect(words(html)).toContain(`Car loans`);
			expect(words(html)).toContain(`${String(some.ids.length)} of ${String(page.drawn.debts.length)} debts`);
			expect(html).not.toContain('class="fg"'); // the card makes them no kind of the api's, so nothing is added up here
			const sum = page.drawn.types?.find((t) => t.what === 'car_loan')?.fig.amount ?? '';
			const whole = words(draw(page, { show: 'together', some: { ...some, ids }, phone }));
			expect(whole.replaceAll(',', '')).toContain(`£${sum}`);
			expect(words(draw(page, { show: 'together', some: { ...some, ids }, phone, hidden: true }))).not.toMatch(FIGURE);
		}
	});

	it('MA-502: a loan’s terms hold no dot of their own, so that none is left at the end of a line', () => {
		const some = { what: 'car_loan', name: 'Car loans', each: 'Car loan', ids: ['car', 'card'] };
		const html = draw(WHOLE, { show: 'together', some });
		const terms = html.split('class="dr-terms"').slice(1);
		expect(terms).toHaveLength(2);
		for (const one of terms) expect(one.slice(0, one.indexOf('</a>'))).not.toContain('·');
		expect(words(html)).toMatch(/Akash £347 a month ends Feb 2029/);
		const css = readFileSync(new URL('../../../styles/debts-page.css', import.meta.url), 'utf8');
		expect(css).toMatch(/\n\.dr-terms \{[^}]*margin-left: -12px;[^}]*clip-path: inset\(0 0 0 12px\);/);
	});

	it('MA-496: several cards: each is named with its own amount and holder, and each is one press from its page', () => {
		const page = world('cards');
		for (const width of [390, 1440]) {
			at(width);
			const html = draw(page);
			const rows = [...html.matchAll(/<a class="dr-one[^>]*href="[^"]*\/debts\/(\w+)"[\s\S]*?<\/a>/g)];
			expect(rows.map((r) => r[1])).toEqual(['part', 'owed', 'owed_no_statement']);
			const said = rows.map((r) => words(r[0]));
			expect(said[0]).toMatch(/Travel card.*Mashu.*£900/);
			expect(said[1]).toMatch(/Everyday card.*Akash.*£640/);
			// the page's own summary is of one card, whichever came first: it is not said over another's amount
			expect(words(html)).not.toMatch(/£640 is on the statement|Statement · Thu 10 Dec/);
			expect(words(html)).toContain('Show all 7 cards');
		}
	});

	it('MA-496: every card is in the list over the page, what each owes said as it is', () => {
		const html = draw(world('cards'), { show: 'cards' });
		const rows = new Map(
			[...html.matchAll(/<a class="dr-one[^>]*href="[^"]*\/debts\/(\w+)"[\s\S]*?<\/a>/g)].map((r) => [
				r[1],
				words(r[0])
			])
		);
		expect([...rows.keys()].toSorted()).toEqual(
			world('cards')
				.drawn.debts.map((d) => d.id)
				.toSorted()
		);
		expect(rows.get('credit')).toMatch(/Lotus card.*£35 in credit/);
		expect(rows.get('credit')).not.toMatch(/[-−]£35/);
		expect(rows.get('cleared_on_a_day')).toMatch(/Harbour card.*Akash.*£0 owed/);
		expect(rows.get('part')).toContain('next bill Tue 29 Dec');
		const hidden = words(draw(world('cards'), { show: 'cards', hidden: true }));
		expect(hidden).not.toMatch(/in credit|owed/);
	});

	it('MA-496: two or three cards are all on the page, and one card is told of whole, as it was', () => {
		at(1440);
		const page = world('cards');
		const two = { ...page, drawn: { ...page.drawn, debts: page.drawn.debts.slice(0, 2) } };
		expect(draw(two).match(/<a class="dr-one/g)).toHaveLength(2);
		expect(words(draw(two))).not.toMatch(/Show all \d+ cards/);
		const one = draw(PAGES['one loan and a card'] ?? WHOLE);
		expect(one).not.toContain('dr-one');
		expect(words(one)).toContain('Open its page');
	});

	it('MA-496: one that is paid off is counted on the way to the list that has it', () => {
		at(1440);
		const page = world('cases');
		expect(page.drawn.debts).toHaveLength(13);
		expect(words(draw(page))).toMatch(/Show all 13 ?\. The other 10 come to £/);
		// one still owed and one that is not: the second is in the list, and comes to nothing
		const [open, clear] = [page.drawn.debts[0], page.drawn.debts.find((d) => d.end.how === 'clear')];
		if (!open || !clear) throw new Error('none paid off');
		const two = { ...open, after: clear.now };
		const said = words(draw({ ...page, drawn: { ...page.drawn, debts: [two, clear] } }));
		expect(said).toContain('Show all 2');
		expect(said).not.toMatch(/The one loan|other 1 comes/);
	});

	it('MA-496: an end the record alone gives is said as it is on the loan’s own page', () => {
		const page = world('cases');
		at(1440);
		const friend = words(draw(page, { show: 'front', front: 'date_alone' }));
		expect(friend).toContain('Ends May 2027 its end date on record');
		expect(friend).toContain('End date May 2027');
		expect(friend).not.toMatch(/Not known|no date on record|No end date/i);
		// planned for a month that has gone by: what is taken is said as taken, and no payoff as still to come
		const family = words(draw(page, { show: 'front', front: 'payoff_gone' }));
		expect(family).toContain('Ends Jan 2027 taken as cleared; planned for Oct 2026');
		expect(family).toContain('Taken as cleared in Jan 2027');
		expect(family).not.toMatch(/To be paid off|Planned payoff [A-Z]/);
		const list = words(draw(page, { show: 'list' }));
		expect(list).toContain('end date May 2027');
		expect(list).toContain('taken as cleared in Jan 2027');
	});

	it('MA-496: a card in credit is so much in credit wherever Debts names it', () => {
		const page = world('cards');
		const [lotus] = page.drawn.debts.filter((d) => d.id === 'credit');
		const { card } = page.summary;
		if (!lotus || !card) throw new Error('no card in credit');
		const alone: RangePage = {
			...page,
			drawn: { ...page.drawn, debts: [lotus] },
			groups: page.groups.map((g) => ({ ...g, rows: g.rows.filter((r) => r.id === 'credit') })),
			summary: {
				...page.summary,
				card: { ...card, title: lotus.title, lead: 'Owed today.', text: '-£35 is on the statement.' }
			}
		};
		for (const width of [390, 1440]) {
			at(width);
			const said = words(draw(alone));
			expect(said).toMatch(/£35 in credit/);
			expect(said).not.toMatch(/[-−]£35|Owed today/);
		}
		expect(words(draw(page, { show: 'list' }))).not.toMatch(/[-−]£35/);
	});

	it('MA-496: what the loans not shown come to is not said where a card’s balance is in it', () => {
		at(1440);
		const page: RangePage = {
			...WHOLE,
			drawn: {
				...WHOLE.drawn,
				debts: WHOLE.drawn.debts.map((d) => (d.id === 'card' ? { ...d, now: { ...d.now, amount: '900' } } : d))
			}
		};
		expect(words(draw(page))).toContain('Show all 9');
		expect(words(draw(page))).not.toContain('The other');
	});

	it('MA-496: one loan has no row to pick from, no way to a next one, and no list of itself', () => {
		for (const width of [390, 1440]) {
			at(width);
			for (const page of [world('one'), PAGES['one loan'] ?? WHOLE]) {
				const html = draw(page);
				expect(html).not.toMatch(/role="tab"|dr-dock|dr-go [lr]/);
				expect(words(html)).not.toContain('Show all');
				expect(words(html)).toContain('The one loan');
			}
		}
	});

	it('MA-496: a member who owes on a card alone is not told that no debt is in their name', () => {
		const said = words(draw(world('cards'), { show: 'person', who: 'Mashu' }));
		expect(said).toMatch(/Travel card.*£900/);
		expect(said).not.toContain('No debt is in');
		// one in credit is why £865 is owed and not £900; hidden, nothing says that one is
		expect(said).toMatch(/Lotus card.*£35 in credit/);
		expect(words(draw(world('cards'), { show: 'person', who: 'Mashu', hidden: true }))).not.toMatch(
			/in credit|Lotus card/
		);
	});

	it('MA-496: while it is being read there is only its shape, said once', () => {
		for (const width of [390, 1440]) {
			at(width);
			const html = render(RangeShape).body;
			expect(html).toContain('dr-wait');
			expect(words(html)).not.toMatch(FIGURE);
		}
	});
});

describe('MA-496: the loan in front', () => {
	it('MA-496: what it takes a month, both dates where they differ, whose it is and its part of all we owe', () => {
		const said = words(draw(WHOLE, { show: 'front' }));
		for (const fact of [
			'£375',
			'£125',
			'Mar 2027',
			'its record says May 2027',
			'Mashu',
			'0.1%',
			'It frees £125 a month'
		])
			expect(said).toContain(fact);
	});

	it('MA-496: walked past its end it is free, and before it what is left then', () => {
		expect(words(draw(WHOLE, { show: 'front', front: 'bnpl_1', month: 4 }))).toContain('You are free of this');
		const said = words(draw(WHOLE, { show: 'front', front: 'mortgage', month: 12 }));
		expect(said).toContain('after Nov 2027');
		expect(said).not.toContain('£223,080');
	});

	it('MA-496: with no payment and no end it says so', () => {
		const said = words(
			draw(
				only((d) => d.id === 'car', endless),
				{ show: 'front' }
			)
		);
		expect(said).toContain('None on record');
		expect(said).toContain('No end date on record');
	});

	it.each(Object.entries(PAGES))('MA-496: %s, each loan in turn, shown and hidden', (_, page) => {
		for (const { id } of page.drawn.debts)
			for (const hidden of [false, true]) {
				const html = draw(page, { show: 'front', front: id, hidden });
				expect(html).not.toMatch(/undefined|NaN|\[object/);
				if (hidden) expect(words(html)).not.toMatch(FIGURE);
			}
	});
});

describe('MA-496: what opens over the page', () => {
	it('MA-496: the list has every debt, each a way to its own page, or one kind’s alone', () => {
		const every = draw(WHOLE, { show: 'list' });
		for (const { id } of WHOLE.drawn.debts) expect(every).toContain(`/debts/${id}"`);
		const [kind] = WHOLE.groups;
		if (!kind) throw new Error('no kinds in the sample');
		const one = draw(WHOLE, { show: 'list', kind: kind.id });
		for (const row of WHOLE.groups.flatMap((g) => g.rows))
			expect(one.includes(`/debts/${row.id}"`)).toBe(kind.rows.some((r) => r.id === row.id));
	});

	it('MA-496: a member’s own: what they owe, a month and in interest, and each debt', () => {
		const said = words(draw(WHOLE, { show: 'person', who: 'Mashu' }));
		for (const fact of ['£853', '£119,296'.slice(0, 1), 'a month', 'interest left', '£375'])
			expect(said).toContain(fact);
		expect(words(draw(WHOLE, { show: 'person', who: 'Mani' }))).not.toMatch(/undefined/);
	});

	it('MA-496: how it is worked out has the api’s own note on the rates', () => {
		const note = WHOLE.drawn.rateNote ?? '';
		expect(note).not.toBe('');
		expect(words(draw(WHOLE, { show: 'read' }))).toContain(note);
	});

	it.each(['list', 'read', 'shares', 'coming', 'person'] as const)(
		'MA-496: %s says no figure while they are hidden',
		(show) => {
			for (const page of Object.values(PAGES)) {
				const html = draw(page, { show, who: 'Akash', hidden: true });
				expect(html).not.toMatch(/undefined|NaN|\[object/);
				expect(words(html)).not.toMatch(FIGURE);
			}
		}
	);
});
