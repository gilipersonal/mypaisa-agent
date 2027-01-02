// MA-505 QA-d9, MA-501 QA-d9: a record's page while the view chosen is of a member with nothing on the list. The list's
// own "nothing is on record" was said of whatever was open, under the record's own heading. The households are made up.
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assetQuery, assetsQuery, debtQuery, debtsQuery, overviewQuery } from '#lib/api/queries.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import { PAGE_ASKS } from '#lib/components/header/ask.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { SAMPLES } from '#lib/components/debts/samples/samples.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { NO_FILTERS, type RecordSheet } from '#lib/wealth/records.ts';

const at = vi.hoisted(() => ({ view: 'mani', phone: false, between: false }));
vi.mock('@tanstack/svelte-query', async (actual) => {
	const real = await actual<typeof import('@tanstack/svelte-query')>();
	/** With `between`, what is shown is the last view's while the next is read. */
	const createQuery = (...asked: Parameters<typeof real.createQuery>) =>
		new Proxy(real.createQuery(...asked), {
			get: (query, name) => (at.between && name === 'isPlaceholderData' ? true : (Reflect.get(query, name) as unknown))
		});
	return { ...real, createQuery };
});
vi.mock('#lib/components/header/choice.svelte.ts', async (actual) => ({
	...(await actual<typeof import('#lib/components/header/choice.svelte.ts')>()),
	useHeaderChoice: () => ({ view: at.view, currency: 'GBP', setView: () => undefined, setCurrency: () => undefined })
}));
vi.mock('svelte/reactivity', async (actual) => ({
	...(await actual<typeof import('svelte/reactivity')>()),
	MediaQuery: class {
		get current() {
			return at.phone;
		}
	}
}));
beforeEach(() => {
	at.view = 'mani';
	at.phone = false;
	at.between = false;
});

const PAGES = {
	debts: { id: 'mortgage', title: 'Mortgage · Nationwide', list: 'Debts', nothing: 'Nothing is owed', page: '/debts' },
	assets: {
		id: 'home',
		title: 'Home, Reading',
		list: 'Assets',
		nothing: 'Nothing owned is on record yet',
		page: '/assets'
	}
} as const;
type Side = keyof typeof PAGES;
const SIDES = Object.keys(PAGES) as Side[];

const v5 = new StubWealthSource(new StubHousehold());
const bare = new StubWealthSource(new StubHousehold({ empty: true }));
const never = () => new Promise<never>(() => undefined);
const source = new Proxy({} as WealthSource, { get: () => never });

/** A page with nothing on its list for `at.view`, and the record `id` read, missing or still being read. */
async function drawn(
	side: Side,
	o: { id?: string | undefined; record?: 'read' | 'waiting' | RecordSheet } = {}
): Promise<string> {
	const client = new QueryClient();
	client.setQueryData(overviewQuery(source, at.view, 'GBP').queryKey, await v5.overview('household', 'GBP'));
	if (side === 'debts') {
		const empty = await bare.debts('household', 'GBP');
		expect(empty.empty).toBe(true);
		client.setQueryData(debtsQuery(source, at.view, 'GBP').queryKey, empty);
		if (o.id && o.record !== 'waiting')
			client.setQueryData(
				debtQuery(source, o.id, 'GBP').queryKey,
				typeof o.record === 'object' ? o.record : await v5.debt(o.id, 'GBP')
			);
	} else {
		const empty = await bare.assets('household', 'GBP', NO_FILTERS);
		expect(empty.empty).toBe(true);
		client.setQueryData(assetsQuery(source, at.view, 'GBP', NO_FILTERS).queryKey, empty);
		if (o.id && o.record !== 'waiting')
			client.setQueryData(assetQuery(source, o.id, 'GBP').queryKey, await v5.asset(o.id, 'GBP'));
	}
	return render(PageAskCase, { props: { page: side, source, client, ...(o.id && { id: o.id }) } }).body;
}
/** What is read: no markup, and one space where there was any. */
function words(html: string): string {
	let out = html;
	for (let was = ''; was !== out;) {
		was = out;
		out = out.replace(/<[^>]*>/g, ' ');
	}
	return out.replace(/\s+/g, ' ');
}
const heading = (html: string) => words(/<h1[^>]*>.*?<\/h1>/s.exec(html)?.[0] ?? '').trim();

describe.each(SIDES)('MA-505 QA-d9: a record’s page on %s for a member with nothing on the list', (side) => {
	const { id, title, list, nothing, page } = PAGES[side];

	it('MA-505 QA-d9: says whose it is not, is a way back, asks about the list, and never that nothing is on record', async () => {
		const html = await drawn(side, { id });
		expect(words(html)).toContain(`${title} is not ${side === 'debts' ? 'Mani’s' : 'on Mani’s list'}`);
		expect(words(html)).not.toContain(nothing);
		expect(words(html)).toContain(`Ask about ${PAGE_ASKS[side].about}`);
		const ways = [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gs)].map(([, to, text]) => [
			to,
			words(text ?? '').trim()
		]);
		expect(ways).toContainEqual([page, `Go to ${list}`]);
	});

	it('MA-505 QA-d9: on a phone the heading and the line under it are the list’s, and no longer the record’s', async () => {
		at.phone = true;
		const html = await drawn(side, { id });
		const sheet = await (side === 'debts' ? v5.debt(id, 'GBP') : v5.asset(id, 'GBP'));
		expect(heading(html)).toBe(list);
		expect(words(html)).not.toContain(side === 'debts' ? sheet.sub : sheet.over);
		expect(html).not.toContain('dl-under-sky');
	});

	it('MA-505 QA-d9: one at no address is still said to be at none', async () => {
		at.phone = true;
		const html = await drawn(side, { id: 'no_such_record' });
		expect(heading(html)).toBe('Not found');
		expect(words(html)).toContain('No record at this address');
		expect(words(html)).not.toContain(nothing);
	});

	it('MA-505 QA-d9: while it is read nothing is said of whose it is', async () => {
		const text = words(await drawn(side, { id, record: 'waiting' }));
		expect(text).toContain('Reading the record');
		expect(text).not.toContain(nothing);
		expect(text).not.toContain('Mani’s');
	});

	it('MA-505 QA-d9: the household’s own view never says a record is not the household’s', async () => {
		at.view = 'household';
		at.phone = true;
		const html = await drawn(side, { id });
		expect(heading(html)).toBe((await (side === 'debts' ? v5.debt(id, 'GBP') : v5.asset(id, 'GBP'))).title);
		expect(words(html)).not.toContain(`${title} is not`);
	});

	it('MA-505 QA-d9: while the next view is read, nothing is said of it from the one that was left', async () => {
		at.between = true;
		const text = words(await drawn(side, { id }));
		expect(text).not.toContain(`${title} is not`);
		expect(text).not.toContain(nothing);
		expect(text).toContain(`Update ${title}`);
	});

	it('MA-505 QA-d9: the reader is never called “Me” in a sentence', async () => {
		at.view = 'akash';
		const text = words(await drawn(side, { id }));
		expect(text).toContain(`${title} is not `);
		expect(text).not.toMatch(/Me’s|Me (?:has|owns)/);
	});

	it('the list alone still says that nothing is on record', async () => {
		expect(words(await drawn(side))).toContain(nothing);
	});
});

it('MA-505 QA-d9: a debt paid off is on nobody’s list, so its page is drawn and is never said to be another’s', async () => {
	const { cleared } = SAMPLES;
	at.phone = true;
	const html = await drawn('debts', { id: cleared.id, record: cleared });
	expect(heading(html)).toBe(cleared.title);
	expect(words(html)).not.toMatch(/Mani’s|Nothing is owed/);
});
