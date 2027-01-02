// MA-501 QA2-a1: a record whose page is open, as it is read again in another currency: it keeps what it has until the new
// figures are in, and is never another record. The records are made up.
import { QueryClient, QueryObserver, type QueryKey } from '@tanstack/query-core';
import { afterEach, describe, expect, it } from 'vitest';
import type { DisplayCurrency } from '../wealth/overview.ts';
import type { RecordSheet } from '../wealth/records.ts';
import { assetQuery, debtQuery } from './queries.ts';
import type { WealthSource } from './wealth.ts';

/** What was asked for, answered when the test says so. */
const asked = new Map<string, (title: string) => void>();
const read = (id: string, currency: DisplayCurrency): Promise<RecordSheet> =>
	new Promise((done) => {
		asked.set(`${id} ${currency}`, (title) => {
			done({ id, title } as RecordSheet);
		});
	});
const source = { asset: read, debt: read } as unknown as WealthSource;
const answer = async (what: string): Promise<void> => {
	asked.get(what)?.(what);
	await new Promise((done) => setTimeout(done));
};

let leave: (() => void) | undefined;
afterEach(() => {
	leave?.();
	asked.clear();
});

describe.each([
	['an asset', assetQuery],
	['a debt', debtQuery]
] as const)('MA-501 QA2-a1: the page of %s', (_, query) => {
	function opened(id: string) {
		const client = new QueryClient();
		client.mount();
		const page = new QueryObserver<RecordSheet, Error, RecordSheet, RecordSheet, QueryKey>(client, {
			...query(source, id, 'GBP'),
			retry: false
		});
		const off = page.subscribe(() => undefined);
		leave = () => {
			off();
			client.unmount();
			client.clear();
		};
		return {
			title: () => page.getCurrentResult().data?.title,
			turn: (to: string, currency: DisplayCurrency) => {
				page.setOptions({ ...query(source, to, currency), retry: false });
			}
		};
	}
	it('MA-501 QA2-a1: keeps its figures until it is read in the other currency, and through two changes at once', async () => {
		const { title, turn } = opened('a');
		expect(title()).toBeUndefined();
		await answer('a GBP');
		turn('a', 'INR');
		expect(title()).toBe('a GBP');
		turn('a', 'USD');
		expect(title()).toBe('a GBP');
		await answer('a USD');
		expect(title()).toBe('a USD');
	});
	it('MA-501 QA2-a1: never stands on another record while its own is read', async () => {
		const { title, turn } = opened('a');
		await answer('a GBP');
		turn('b', 'GBP');
		expect(title()).toBeUndefined();
		await answer('b GBP');
		expect(title()).toBe('b GBP');
	});
});
