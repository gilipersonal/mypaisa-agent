/** MA-35 AC5: the household's pause flag as the stub keeps it, and the runs a pause skipped. */
import { describe, expect, it } from 'vitest';
import type { KeyValue } from '#lib/chat/outbox.ts';
import { HouseholdClock } from './clock.ts';
import { StubPause, missedRuns } from './pause.ts';

function store(): KeyValue & { map: Map<string, string> } {
	const map = new Map<string, string>();
	return {
		map,
		getItem: (k) => map.get(k) ?? null,
		setItem: (k, v) => map.set(k, v),
		removeItem: (k) => map.delete(k)
	};
}

const blocked: KeyValue = {
	getItem: () => {
		throw new Error('blocked');
	},
	setItem: () => {
		throw new Error('blocked');
	},
	removeItem: () => {
		throw new Error('blocked');
	}
};

describe('MA-35 AC5: the household’s pause flag', () => {
	it('MA-35 AC5: kept in storage, so every member opened in this browser sees it, until resumed', () => {
		const s = store();
		new StubPause(s).pause({ by: 'a', at: '2026-12-02T21:10:00Z' });
		expect(new StubPause(s).get()).toEqual({ by: 'a', at: '2026-12-02T21:10:00Z' });
		new StubPause(s).resume();
		expect(new StubPause(s).get()).toBeUndefined();
	});

	it('MA-35 AC5: a value it cannot read is no pause; blocked storage keeps it for the page', () => {
		const s = store();
		for (const raw of ['{', 'null', '{"by":""}', '{"by":"a"}', '1']) {
			s.map.set('mp.stub.pause', raw);
			expect(new StubPause(s).get()).toBeUndefined();
		}
		const page = new StubPause(blocked);
		page.pause({ by: 'a', at: 'x' });
		expect(page.get()).toEqual({ by: 'a', at: 'x' });
		page.resume();
		expect(page.get()).toBeUndefined();
		const none = new StubPause();
		none.pause({ by: 'b', at: 'y' });
		expect(none.get()?.by).toBe('b');
	});

	it('MA-35 AC5: the runs a pause skipped: each night’s prices, each morning’s Projection run', () => {
		// London keeps UTC in December, so these are London's hours whatever zone the test runs in
		const at = (h: number, d = 2) => new Date(Date.UTC(2026, 11, d, h, 0));
		expect(missedRuns(at(21), at(21, 2))).toEqual([]);
		expect(missedRuns(at(21), at(8, 3))).toEqual(['Wednesday night’s prices', 'this morning’s Projection run']);
		expect(missedRuns(at(5), at(23))).toEqual(['this morning’s Projection run', 'tonight’s prices']);
		expect(missedRuns(at(21), at(7, 4))).toEqual([
			'Wednesday night’s prices',
			'Thursday morning’s Projection run',
			'Thursday night’s prices',
			'this morning’s Projection run'
		]);
	});

	it('MA-35 AC5: the runs are London’s, in summer time too, and named on the household’s day', () => {
		// 1 Jul: London is an hour ahead of UTC, so 05:30 UTC is 06:30 in London, after the 06:00 run
		const july = (h: number, m: number, d = 1) => new Date(Date.UTC(2026, 6, d, h, m));
		expect(missedRuns(july(4, 30), july(5, 30))).toEqual(['this morning’s Projection run']);
		expect(missedRuns(july(5, 30), july(6, 0))).toEqual([]);
		expect(missedRuns(july(20, 30), july(21, 30))).toEqual(['tonight’s prices']);
		// on a clock moved to the household's day (Wed 2 Dec), a week on reads as that week's days
		const clock = new HouseholdClock('2026-12-02', new Date(Date.UTC(2026, 11, 9, 21, 0)));
		expect(missedRuns(new Date(Date.UTC(2026, 11, 9, 21)), new Date(Date.UTC(2026, 11, 10, 8)), clock)).toEqual([
			'Wednesday night’s prices',
			'this morning’s Projection run'
		]);
	});
});
