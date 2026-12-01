import { afterEach, describe, expect, it, vi } from 'vitest';
import { assetQuery, assetsQuery, correctRecordMutation, debtQuery, debtsQuery, wealthKeys } from '#lib/api/queries.ts';
import { NO_FILTERS } from '#lib/wealth/records.ts';
import { StubHousehold } from './household.ts';
import { StubWealthSource } from './source.ts';

const at = () => new Date(2026, 9, 26, 9, 52);

describe('Assets and Debts through the wealth source', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('MA-217 AC1: the queries read the pages and sheets the stub builds, under the wealth keys', async () => {
		const source = new StubWealthSource(new StubHousehold(), at);
		expect((await assetsQuery(source, 'household', 'GBP', NO_FILTERS).queryFn()).groups).toHaveLength(5);
		expect((await assetQuery(source, 'ppfas', 'GBP').queryFn()).title).toBe('Parag Parikh Flexi Cap');
		expect((await debtsQuery(source, 'household', 'GBP').queryFn()).groups).toHaveLength(2);
		expect((await debtQuery(source, 'hdfc', 'GBP').queryFn()).title).toBe('Home loan · HDFC');
		expect(wealthKeys.assets('household', 'GBP', NO_FILTERS)[0]).toBe('wealth');
	});

	it('MA-217 AC3: a correction is kept, or refused with its reason', async () => {
		const source = new StubWealthSource(new StubHousehold(), at);
		const correct = correctRecordMutation(source).mutationFn;
		await correct({ recordId: 'home', field: 'value', value: '428000', seen: '415000' });
		expect((await source.asset('home', 'GBP')).value.amount).toBe('428000');
		await expect(correct({ recordId: 'home', field: 'value', value: '1', seen: '415000' })).rejects.toThrow(
			'changed at another door'
		);
		const member = new StubWealthSource(new StubHousehold({ me: 'asha' }), at);
		await expect(
			member.correctRecord({ recordId: 'home', field: 'value', value: '1', seen: '415000' })
		).rejects.toThrow('only an admin can correct a figure.');
		await expect(source.correctRecord({ recordId: 'card', field: 'rate', value: '1', seen: '0' })).rejects.toThrow(
			'cannot be corrected here'
		);
	});

	it('MA-217: the review switches read slowly, fail, or put three prices a close behind', async () => {
		const failing = new StubWealthSource(new StubHousehold(), at, 'R1', {}, 'fail');
		await expect(failing.debts('household', 'GBP')).rejects.toThrow('could not be read');
		const behind = new StubWealthSource(new StubHousehold(), at, 'R1', {}, 'behind');
		expect((await behind.asset('nasdaq', 'GBP')).value.amount).toBe('507');
		vi.useFakeTimers();
		const slow = new StubWealthSource(new StubHousehold(), at, 'R1', {}, 'slow');
		const read = slow.debt('car', 'GBP');
		vi.advanceTimersByTime(4000);
		expect((await read).title).toBe('Car loan · Close Brothers');
	});
});
