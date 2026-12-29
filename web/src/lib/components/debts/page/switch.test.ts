// MA-496: Debts is the range and the islands where its document can be drawn, and what it was before everywhere else. A
// debt's own page, the head and the error are the same either way, and the range's place, held while the page is read, is
// fetched only when it is drawn.
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { debtQuery, debtsQuery } from '#lib/api/queries.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import type { DebtsPage } from '#lib/wealth/records.ts';
import { SAMPLES } from '../samples/samples.ts';

const asked = vi.hoisted(() => [] as string[]);
vi.mock('./RangeShape.svelte', () => {
	asked.push('place');
	return { default: () => undefined };
});

const never = () => new Promise<never>(() => undefined);
const source = new Proxy({} as WealthSource, { get: () => never });
const { drawn: _drawn, ...plain } = SAMPLES.debts;
const draw = (page?: DebtsPage, id?: string): string => {
	const client = new QueryClient();
	if (page) client.setQueryData(debtsQuery(source, 'household', 'GBP').queryKey, page);
	if (id) client.setQueryData(debtQuery(source, id, 'GBP').queryKey, SAMPLES.mortgage);
	return render(PageAskCase, { props: { page: 'debts', source, client, ...(id && { id }) } }).body;
};
/** The first card of the page as it was. */
const WAS = 'part by part';

// the page asks for these as it is drawn: they are there before a test can end
beforeAll(async () => {
	await Promise.all([import('./DebtsRange.svelte'), import('#lib/components/debts/loan/open.ts')]);
});
beforeEach(() => {
	asked.length = 0;
});

describe('MA-496: which page of Debts is drawn', () => {
	it('MA-496: a document that cannot be drawn is the page as it was, and asks for no place of the range’s', async () => {
		expect(draw(plain as DebtsPage)).toContain(WAS);
		await vi.dynamicImportSettled();
		expect(asked).toEqual([]);
	});

	it('MA-496: while it is read the range’s place is held, and nothing of the page as it was', async () => {
		expect(draw()).not.toContain(WAS);
		await vi.dynamicImportSettled();
		expect(asked).toEqual(['place']);
	});

	it('MA-496: a document that can be drawn is the range, and nothing of the page as it was', () => {
		const html = draw(SAMPLES.debts);
		expect(html).not.toContain(WAS);
		expect(html).toContain('Debts');
	});

	it('MA-496: a debt’s own page keeps its head and its way back', () => {
		const html = draw(SAMPLES.debts, 'mortgage');
		expect(html).toContain('/debts"');
		expect(html).toContain('Mortgage');
	});
});
