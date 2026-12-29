// MA-496: a loan that does not fall, one with no end on record and one that is cleared, as they are drawn, in every state
// their documents can be in, shown and hidden.
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { DrawnSheet } from '../loan/picture.ts';
import { SAMPLES } from '../samples/samples.ts';
import { beside } from './Level.svelte';
import LevelCase from './LevelCase.svelte';
import { CLEARED, PLANNED, WALKED } from './samples.ts';

const HOME = SAMPLES.homeloan;
const OPEN = SAMPLES.balance;
const ALL = { HOME, OPEN, PLANNED, CLEARED, WALKED };
const ROOMS = [
	{ wide: true, width: 1116, height: 624 },
	{ wide: true, width: 712, height: 420 },
	{ wide: false, width: 390, height: 560 },
	{ wide: false, width: 320, height: 300 }
];
const draw = (sheet: DrawnSheet, more = {}): string => render(LevelCase, { props: { sheet, ...more } }).body;
/** What is read, without the markup. */
const words = (html: string): string =>
	html
		.split('<')
		.map((s) => s.slice(s.indexOf('>') + 1))
		.join('')
		.split(/\s+/)
		.join(' ');
const slider = (html: string): string => /<div[^>]*role="slider"[^>]*>/.exec(html)?.[0] ?? '';

describe('MA-496: the pages of a level, an open and a cleared loan', () => {
	it.each(Object.entries(ALL))('MA-496: %s is whole at every width, shown and hidden', (_, sheet) => {
		for (const room of ROOMS)
			for (const hidden of [false, true]) {
				const html = draw(sheet, { ...room, hidden });
				expect(html).not.toMatch(/NaN|undefined|Infinity|\[object/);
				expect(html).toContain('dl-scene');
				expect(words(html), 'no em dash is read').not.toContain('—');
			}
	});

	it('MA-496: its figures and its events stand in the card', () => {
		expect(beside).toEqual(['stats', 'events']);
	});

	it('MA-496: a level loan is walked by a slider and by its steps, a month at a time', () => {
		const html = draw(HOME);
		expect(slider(html)).toContain('aria-valuemax="37"');
		expect(slider(html)).toContain('aria-valuenow="0"');
		expect(slider(html)).toContain('Fri 1 Jan, ₹16,473 of interest. Nothing comes off the loan itself until Jan 2030');
		expect(html).toMatch(/aria-label="A month back"[^>]*aria-disabled="true"/);
		expect(html).toMatch(/aria-label="A month on"[^>]*aria-disabled="false"/);
		expect(words(html)).toContain('Walk to Jan 2030');
		expect(html).toMatch(/aria-label="See the interest"/);
		expect(html, 'today the figure is the record’s own').toContain('data-frame="value"');
	});

	it('MA-496: at its end all of it is cleared at once, and the way is back', () => {
		const html = draw(HOME, { at: 37 });
		expect(words(html)).toContain('You are free of this in Jan 2030');
		expect(words(html)).toContain(
			'All ₹23,12,064 is cleared at once and the ₹16,473 a month stops, after ₹6,09,518 of'
		);
		expect(words(html)).toContain('Back to today');
		expect(words(html)).toContain('left in Jan 2030');
		expect(html).not.toContain('data-frame="value"');
		expect(html).toMatch(/aria-label="A month on"[^>]*aria-disabled="true"/);
		expect(draw(HOME, { at: 900 }), 'no further than that').toBe(html);
	});

	it('MA-496: a level loan with no interest has the hill alone', () => {
		const html = draw(PLANNED);
		expect(html).not.toContain('See the interest');
		expect(words(html)).toContain('You’ll be free of this in Sep 2027');
		expect(words(draw(PLANNED, { at: 3 }))).toContain('to go');
	});

	it('MA-496: an open loan has no walk, no month and no way to one; it says what is missing', () => {
		const html = draw(OPEN);
		expect(slider(html)).toBe('');
		expect(html).not.toMatch(/A month (back|on)|lvl-year/);
		expect(words(html)).toContain('No end date is on record');
		expect(words(html).match(/Not on record/g)).toHaveLength(2);
		expect(words(html)).toContain('The line gets its end from a payment or a planned payoff');
		expect(html, 'an admin can add it').toMatch(/aria-haspopup="dialog"/);
	});

	it('MA-496: a member who may not correct it is given no button', () => {
		const sections = OPEN.sections.map((s) =>
			s.kind === 'details' ? { ...s, rows: s.rows.map(({ edit: _edit, ...row }) => row) } : s
		);
		const html = draw({ ...OPEN, admin: false, sections });
		expect(html).not.toContain('Add the end date');
		expect(words(html)).toContain('The line gets its end from a payment or a planned payoff');
	});

	it('MA-496: a cleared loan owes nothing; its past is walked a year at a time where it is known', () => {
		expect(words(draw(CLEARED))).toContain('You owe nothing on this');
		expect(slider(draw(CLEARED))).toBe('');
		const html = draw(WALKED);
		expect(words(html)).toContain('You owe nothing on this');
		expect(html).toMatch(/aria-label="A year back"[^>]*aria-disabled="false"/);
		expect(slider(html)).toContain('Walk back over the loan, year by year');
		expect(words(draw(WALKED, { at: -400 }))).toContain('£9,600 borrowed.');
	});

	it('MA-496: hidden, no amount is in the page or in what is read aloud, and the interest is not drawn', () => {
		for (const at of [-24, 0, 5, 37])
			for (const sheet of Object.values(ALL))
				for (const wide of [true, false]) {
					const html = draw(sheet, { hidden: true, at, wide });
					expect(html).not.toMatch(/23,12,064|48,27,936|71,40,000|16,473|6,09,518|20,984|6,769|4,200|9,600|7,200/);
					expect(html).not.toContain('See the interest');
				}
		expect(slider(draw(HOME, { hidden: true }))).toContain('Fri 1 Jan, hidden of interest.');
	});
});
