// MA-496: the card's days. Every state its document can be in, from the made-up household's Harbour card.
import { describe, expect, it } from 'vitest';
import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
import {
	between,
	dayAfter,
	dayAt,
	dayName,
	leavesOf,
	shortDay,
	spoken,
	stands,
	swellsOf,
	weekday,
	type Swell
} from './days.ts';
import { CASES, type CaseName } from './made-up.ts';

const TODAY = '2026-12-02';
const drawOf = (name: CaseName): CardDraw => CASES[name].drawn.draw as CardDraw;
function first(name: CaseName, i = 0): { draw: CardDraw; w: Swell } {
	const draw = drawOf(name);
	const w = swellsOf(draw, TODAY, false)[i];
	if (!w) throw new Error(`${name} has no wave ${String(i)}`);
	return { draw, w };
}

describe('MA-496: a day is read as the api wrote it, on any clock', () => {
	it('MA-496: names, counts and the days after', () => {
		expect([dayName('2026-11-20'), shortDay('2026-12-02'), weekday('2027-01-10')]).toEqual([
			'Fri 20 Nov',
			'2 Dec',
			'Sunday'
		]);
		expect(between('2026-11-01', '2026-11-20')).toBe(19);
		// over the day the clocks change, and into a new year
		expect(dayAfter('2026-10-24', 2)).toBe('2026-10-26');
		expect(dayAfter('2026-12-24', 19)).toBe('2027-01-12');
	});
});

describe('MA-496: the waves of each state', () => {
	it('MA-496: paid on no day of record goes down one place past its last day, which has no date', () => {
		const { w } = first('clear');
		expect(w).toMatchObject({ id: 'last', due: 19, falls: 20, rest: 20, last: 20, unknown: true, high: 1 });
		expect(w.today).toBeUndefined();
		expect([stands(w, 19), stands(w, 20)]).toEqual([true, false]);
		expect(dayAt(w, 20)).toBeUndefined();
	});

	it('MA-496: paid on a day of record goes down on that day, and its days go on to the due one', () => {
		const { draw, w } = first('paidDay');
		expect(w).toMatchObject({ falls: 17, rest: 17, last: 19 });
		expect(w.unknown).toBeUndefined();
		expect(leavesOf(draw, w, 17)[2]).toEqual({ name: 'Days left', big: 'None', foot: 'paid 18 Nov' });
	});

	it('MA-496: owed, it stands, and the boat rests on today', () => {
		const { draw, w } = first('owed');
		expect(w).toMatchObject({ rest: 8, today: 8, due: 19, last: 19, high: 1 });
		expect(stands(w, 19)).toBe(true);
		expect(leavesOf(draw, w, 8).map((l) => [l.name, l.big ?? l.fig?.amount, l.foot])).toEqual([
			['Minimum', '25', 'at the least'],
			['Due', '13 Dec', 'Sunday'],
			['Days left', '11', 'from today']
		]);
		expect(leavesOf(draw, w, 9)[2]).toMatchObject({ big: '10', foot: 'from 3 Dec' });
	});

	it('MA-496: part paid, it is as high as what is left, and says so', () => {
		const { w } = first('part');
		expect(w).toMatchObject({ high: 0.3141, part: true, least: 0.14 });
	});

	it('MA-496: past its due day it says how late, never a day left', () => {
		const { draw, w } = first('late');
		expect(w).toMatchObject({ rest: 31, last: 31, long: 31, due: 19 });
		expect(leavesOf(draw, w, 31)[2]).toEqual({ name: 'Days late', big: '12', foot: 'on 2 Dec' });
	});

	it('MA-496: with no due day and no minimum it makes neither up', () => {
		const { draw, w } = first('noDue');
		expect(w.due).toBeUndefined();
		expect(leavesOf(draw, w, 8).map((l) => l.big)).toEqual(['None', 'No day', 'None set']);
	});

	it('MA-496: a balance with no statement is a wave with no days', () => {
		const { w } = first('balance');
		expect(w).toMatchObject({ id: 'balance', last: 0 });
		expect(w.day).toBeUndefined();
	});

	it('MA-496: in credit nothing is to pay, and nobody is told it was paid', () => {
		const { draw, w } = first('credit');
		expect(stands(w, w.rest)).toBe(false);
		// no least it asks, or a day it is due, said of a statement with nothing left on it
		const now = { amount: '40', currency: 'GBP' } as const;
		expect(leavesOf(draw, w, w.rest, now)).toEqual([
			{ name: 'To pay', big: 'Nothing', foot: 'is owed' },
			{ name: 'Days left', big: 'None', foot: 'it is paid' },
			{ name: 'In credit', fig: now, foot: 'today' }
		]);
	});

	it('MA-496: a statement that was paid is down, though something has been spent since', () => {
		const { w } = first('spentSince');
		expect(w).toMatchObject({ falls: 10, rest: 18, today: 18, due: 19, last: 19, since: true, high: 1 });
		expect(w.unknown).toBeUndefined();
		expect([stands(w, 9), stands(w, 10), stands(w, w.rest)]).toEqual([true, false, false]);
	});

	it('MA-496: what was spent since is never under the paid statement’s due day', () => {
		const { draw, w } = first('spentSince');
		const now = { amount: '85', currency: 'GBP' } as const;
		expect(leavesOf(draw, w, w.rest, now)).toEqual([
			{ name: 'Paid', big: '24 Nov', foot: 'Tuesday' },
			{ name: 'Days left', big: 'None', foot: 'it is paid' },
			{ name: 'Spent since', fig: now, foot: 'owed today' }
		]);
		// before the day it was paid it is the statement as it stood
		expect(leavesOf(draw, w, 4, now).map((l) => l.name)).toEqual(['Minimum', 'Due', 'Days left']);
	});

	it('MA-496: with amounts hidden it is down all the same: every length is gone, and the day it was paid stays', () => {
		const draw = structuredClone(drawOf('spentSince'));
		delete draw.statement?.leftY;
		delete draw.statement?.minY;
		expect(swellsOf(draw, TODAY, true)[0]).toMatchObject({ falls: 10, rest: 18, since: true });
	});

	it('MA-496: with no statement at all there is no wave, and the api’s words stand', () => {
		const draw = drawOf('none');
		expect(swellsOf(draw, TODAY, false)).toEqual([]);
	});
});

describe('MA-496: the next statement', () => {
	it('MA-496: its day gone, it is not in yet; what it asks is not known', () => {
		const { draw, w } = first('clear', 1);
		expect(w).toMatchObject({ id: 'next', late: true, rest: 1, today: 1, due: 19 });
		expect(leavesOf(draw, w, 1)[0]).toEqual({ name: 'Minimum', big: 'Not yet', foot: 'known' });
	});

	it('MA-496: to come, it stands clear of the one before; with no due day it has one place', () => {
		const [last, next] = swellsOf(drawOf('paidDay'), TODAY, false);
		expect(next?.from).toBeGreaterThanOrEqual((last?.last ?? 0) + 9);
		expect(next?.rest).toBe(0);
		const { draw, w } = first('first');
		expect(w).toMatchObject({ id: 'next', from: 0, last: 0, long: 19 });
		expect(leavesOf(draw, w, 0)[2]?.big).toBe('None set');
	});
});

describe('MA-496: hidden amounts', () => {
	it('MA-496: the wave is the same whatever is owed, and no length of it is an amount', () => {
		const heights = (['owed', 'part', 'late', 'balance', 'spentSince'] as const).map(
			(n) => swellsOf(drawOf(n), TODAY, true)[0]
		);
		for (const w of heights) {
			expect(w?.high).toBe(1);
			expect(w?.part).toBeUndefined();
			expect(w?.least).toBeUndefined();
		}
	});

	it('MA-496: said aloud, an amount is "hidden"', () => {
		const { say } = drawOf('part');
		expect(spoken(say, false)).toBe('£458 of the £1,458 is left, by Sun 13 Dec.');
		expect(spoken(say, true)).toBe('hidden of the hidden is left, by Sun 13 Dec.');
	});
});
