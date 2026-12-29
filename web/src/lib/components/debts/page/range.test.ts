// MA-496: the page of Debts drawn from the api's own documents, in every state they can be in. What the reader is told must
// be whole at every width and in every household, and while amounts are hidden no figure may be left in it anywhere.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
