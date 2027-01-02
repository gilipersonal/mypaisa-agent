// MA-489, MA-501: whose a record is, where the page says it, on a fund with one figure on record and two pieces missing. The
// drawings that stood here went with MA-501's island; what they held of the record stays true of the page. Made-up people.
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { assetQuery } from '#lib/api/queries.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import type { Drawing, Picture } from '#lib/wealth/picture.ts';
import type { RecordSheet } from '#lib/wealth/records.ts';

const inr = (amount: string) => ({ amount, currency: 'INR' as const });
const fund = (picture: Partial<Picture>): RecordSheet => ({
	id: 'mutual_fund_2',
	kind: 'asset',
	what: 'mutual_fund',
	over: 'Mutual fund · India',
	title: 'Mutual funds',
	sub: '',
	value: inr('196000'),
	chips: [],
	sections: [],
	admin: true,
	ask: 'Ask about it',
	update: 'Update it',
	picture: {
		today: '2026-12-27',
		rest: [{ text: 'This is 12% of everything in Investments. Two pieces are missing.' }],
		asks: [{ title: 'Say what was put in, and when', note: 'Then it shows its gain.', ask: 'What was put in was' }],
		...picture
	}
});
const draw = (...owners: string[]): Drawing => ({
	kind: 'slice',
	share: 0.121,
	of: 'everything in Investments',
	total: { amount: '13373', currency: 'GBP' },
	count: 4,
	owners: owners.map((name) => ({
		name,
		share: 1 / owners.length,
		fig: inr(String(196000 / owners.length))
	})),
	pieces: ['What was put in, and when', 'The consolidated statement']
});
const whose = (text: string) => [
	{ id: 'whose', label: 'Whose', text, lights: ['each', 'owner:0', 'owner:1', 'whose'] }
];
/** The record's own card, as it is read. */
function words(sheet: RecordSheet): string {
	const source = new StubWealthSource(new StubHousehold());
	const client = new QueryClient();
	client.setQueryData(assetQuery(source, sheet.id, 'GBP').queryKey, sheet);
	const { body } = render(PageAskCase, { props: { page: 'assets', source, client, hidden: false, id: sheet.id } });
	return body
		.slice(body.indexOf('<article class="rec"'), body.indexOf('</article>'))
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ');
}

describe('MA-489: one figure, with pieces missing', () => {
	it('MA-489: with a piece missing, a shared record is never called one owner’s (R1-f301)', () => {
		const shared = words(fund({ draw: draw('Akash', 'Mashu'), facts: whose('Akash and Mashu, half each') }));
		expect(shared).toContain('₹1,96,000');
		expect(shared).toContain('Whose Akash and Mashu, half each');
		expect(shared).not.toContain('all of it');
		const own = words(fund({ draw: draw('Mashu'), facts: whose('Mashu’s, all of it') }));
		expect(own).toContain('Whose Mashu’s, all of it');
	});
});
