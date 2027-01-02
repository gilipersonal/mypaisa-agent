// MA-496: what the sky says to someone who cannot see it: the one in front by its name and when it ends, and nothing about
// the chains or the amounts, which are not its own.
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { SkyIsle, SkyProps } from '../parts.ts';
import Sky from './Sky.svelte';

const isle = (id: string, name: string, say: string, end: number | null): SkyIsle => ({
	id,
	name,
	say,
	end,
	what: 'personal_loan',
	tone: 'c3',
	nth: 0
});
const ROW = [
	isle('bnpl_1', 'Phone plan', 'until Mar 2027', 24326),
	isle('personal_loan_1', 'Northgate', 'until Sep 2027', 24332),
	isle('mortgage', 'Mortgage', 'until Oct 2045', 24549)
];
const drawn = (more: Partial<SkyProps> = {}): string =>
	render(Sky, {
		props: { isles: ROW, front: 'personal_loan_1', at: 24323, view: null, hidden: false, plate: true, ...more }
	}).body;

describe('MA-496: the sky in words', () => {
	it('MA-496: the one in front is a button that says its name, when it ends and which of them it is', () => {
		const html = drawn();
		expect(html.match(/<button/g)).toHaveLength(1);
		expect(html).toContain('aria-label="Northgate, until Sep 2027. 2 of 3"');
		expect(html).toContain('--tone:');
		expect(html).not.toContain('#');
	});

	it('MA-496: everything drawn is hidden from a screen reader', () => {
		expect(drawn()).toMatch(/<canvas aria-hidden="true"/);
		expect(drawn()).toMatch(/debt-sky-reach" aria-hidden="true"/);
	});

	it('MA-496: a page that has its own words for it leaves the plate out, and so does one with no loan', () => {
		expect(drawn({ plate: false })).not.toContain('<button');
		expect(drawn({ isles: [], front: '' })).not.toContain('<button');
	});

	it('MA-496: a loan the page does not know is never said: the first one is', () => {
		expect(drawn({ front: 'gone' })).toContain('aria-label="Phone plan, until Mar 2027. 1 of 3"');
	});

	it('MA-496: no word of it says what a chain is for, nor an amount', () => {
		for (const hidden of [false, true]) expect(drawn({ hidden })).not.toMatch(/chain|link|[£₹]/i);
	});
});
