import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	assetQuery,
	assetsQuery,
	correctRecordMutation,
	debtQuery,
	debtsQuery,
	investmentsQuery,
	wealthKeys
} from '#lib/api/queries.ts';
import { NO_FILTERS } from '#lib/wealth/records.ts';
import { clock } from './assets.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { V5, nonAdmins } from './oracle.ts';
import { HOLDINGS } from './record-parts.ts';
import { INVESTMENTS_ON_API, StubWealthSource } from './source.ts';

const at = () => new Date(SCENES.correction.at);
const counted = new Set(V5.totals.counted_ids);
const [other = ''] = nonAdmins().map((m) => m.id);

describe('Assets and Debts through the wealth source', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('MA-217 AC1: the queries read the pages and sheets the stub builds, under the wealth keys', async () => {
		const source = new StubWealthSource(new StubHousehold(), at);
		const rows = (await assetsQuery(source, 'household', 'GBP', NO_FILTERS).queryFn()).groups.flatMap((g) =>
			g.rows.map((r) => r.id)
		);
		expect([...rows].sort()).toEqual(
			V5.assets
				.filter((a) => counted.has(a.id))
				.map((a) => a.id)
				.sort()
		);
		expect((await assetQuery(source, 'ppfas', 'GBP').queryFn()).title).toBe('Parag Parikh Flexi Cap');
		const debts = (await debtsQuery(source, 'household', 'GBP').queryFn()).groups.flatMap((g) =>
			g.rows.map((r) => r.id)
		);
		expect([...debts].sort()).toEqual(
			V5.debts
				.filter((d) => counted.has(d.id))
				.map((d) => d.id)
				.sort()
		);
		expect((await debtQuery(source, 'hdfc', 'GBP').queryFn()).title).toBe('Home loan · HDFC');
		expect(wealthKeys.assets('household', 'GBP', NO_FILTERS)[0]).toBe('wealth');
	});

	it('MA-217 AC3: a correction is kept, or refused with its reason', async () => {
		const source = new StubWealthSource(new StubHousehold(), at);
		const correct = correctRecordMutation(source).mutationFn;
		const { record, field, from, to } = SCENES.correction;
		await expect(
			correct({ recordId: record, field, value: String(to), seen: String(from), id: 'r1' })
		).resolves.toEqual({
			version: 1,
			changed: true,
			by: 'Akash',
			day: dayLabel(new StubHousehold().today),
			time: clock(at())
		});
		expect((await source.asset(record, 'GBP')).value.amount).toBe(String(to));
		await expect(correct({ recordId: record, field, value: '1', seen: String(from), id: 'r2' })).rejects.toThrow(
			'changed at another door'
		);
		const member = new StubWealthSource(new StubHousehold({ me: other }), at);
		await expect(
			member.correctRecord({ recordId: record, field, value: '1', seen: String(from), id: 'r3' })
		).rejects.toThrow('only an admin can correct a figure.');
		await expect(
			source.correctRecord({ recordId: 'card', field: 'rate', value: '1', seen: '0', id: 'r4' })
		).rejects.toThrow('cannot be corrected here');
	});

	it('MA-459 AC16: every investment together is the api’s alone, so the stub refuses it', async () => {
		const source = new StubWealthSource(new StubHousehold(), at);
		const query = investmentsQuery(source, 'mashu', 'INR');
		expect(query.queryKey).toEqual(['wealth', 'investments', 'mashu', 'INR']);
		await expect(query.queryFn()).rejects.toThrow(INVESTMENTS_ON_API);
	});

	it('MA-217: the review switches read slowly, fail, or put three prices a close behind', async () => {
		const failing = new StubWealthSource(new StubHousehold(), at, 'R1', {}, 'fail');
		await expect(failing.debts('household', 'GBP')).rejects.toThrow('could not be read');
		const behind = new StubWealthSource(new StubHousehold(), at, 'R1', {}, 'behind');
		const nasdaq = V5.assets.find((a) => a.id === 'nasdaq');
		expect((await behind.asset('nasdaq', 'GBP')).value.amount).toBe(
			String(Math.round((nasdaq?.value ?? NaN) - (HOLDINGS.nasdaq?.move ?? NaN)))
		);
		vi.useFakeTimers();
		const slow = new StubWealthSource(new StubHousehold(), at, 'R1', {}, 'slow');
		const read = slow.debt('car', 'GBP');
		vi.advanceTimersByTime(4000);
		expect((await read).title).toBe('Car loan · Close Brothers');
	});
});
