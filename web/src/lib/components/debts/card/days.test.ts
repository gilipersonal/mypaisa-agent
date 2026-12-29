// MA-496: the card's days. Every state its document can be in, from the made-up household's Harbour card.
import { describe, expect, it } from 'vitest';
import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
import {
	askedAt,
	backOf,
	between,
	dayAfter,
	dayAt,
	dayName,
	daysOf,
	flagOf,
	heard,
	holderOf,
	leavesOf,
	lineOf,
	plateAt,
	shortDay,
	spoken,
	stands,
	swellsOf,
	tellAt,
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
		expect([daysOf(1), daysOf(2)]).toEqual(['1 day', '2 days']);
	});
});

describe('MA-496: the waves of each state', () => {
	it('MA-496: paid on no day of record goes down one place past its last day, which has no date', () => {
		const { draw, w } = first('clear');
		expect(w).toMatchObject({ id: 'last', due: 19, falls: 20, rest: 20, last: 20, unknown: true, high: 1 });
		expect(w.today).toBeUndefined();
		expect([stands(w, 19), stands(w, 20)]).toEqual([true, false]);
		expect(dayAt(w, 20)).toBeUndefined();
		expect(plateAt(w, 20)).toBe('Paid');
		expect(flagOf(draw, w, 20)).toEqual({ at: 20, head: 'Paid in full', paid: true, foot: 'was due Fri 20 Nov' });
		expect(lineOf(draw, w, 20)).toBe('Paid in full');
		expect(spoken(tellAt(draw, w, 4, true), false)).toBe(
			'It asked for £1,458, or £25 at the least, by Fri 20 Nov. It was paid in full; the day is not on record.'
		);
		expect(heard(draw, w, 4, true, false)).toMatch(/^Thu 5 Nov\. It asked for/);
	});

	it('MA-496: paid on a day of record goes down on that day, and its days go on to the due one', () => {
		const { draw, w } = first('paidDay');
		expect(w).toMatchObject({ falls: 17, rest: 17, last: 19 });
		expect(w.unknown).toBeUndefined();
		expect(flagOf(draw, w, 17)).toMatchObject({ at: 17, head: 'Paid in full', foot: 'Wed 18 Nov' });
		expect(lineOf(draw, w, 17)).toBe('Paid in full, Wed 18 Nov');
		expect(spoken(tellAt(draw, w, 18, true), false)).toBe(
			'Nothing is owed on this statement, paid in full on Wed 18 Nov.'
		);
		expect(leavesOf(draw, w, 17)[2]).toEqual({ name: 'Days left', big: 'None', foot: 'paid 18 Nov' });
	});

	it('MA-496: owed, it stands, and the boat rests on today', () => {
		const { draw, w } = first('owed');
		expect(w).toMatchObject({ rest: 8, today: 8, due: 19, last: 19, high: 1 });
		expect(stands(w, 19)).toBe(true);
		expect(plateAt(w, 8)).toBe('Today, 2 Dec');
		expect(tellAt(draw, w, 8, true)).toEqual(draw.say);
		expect(spoken(tellAt(draw, w, 9, true), false)).toBe(
			'On Thu 3 Dec: £1,458 to pay, or £25 at the least, by Sun 13 Dec.'
		);
		expect(heard(draw, w, 9, true, false)).toMatch(/^On Thu 3 Dec: /);
		expect(leavesOf(draw, w, 8).map((l) => [l.name, l.big ?? l.fig?.amount, l.foot])).toEqual([
			['Minimum', '25', 'at the least'],
			['Due', '13 Dec', 'Sunday'],
			['Days left', '11', 'from today']
		]);
		expect(leavesOf(draw, w, 9)[2]).toMatchObject({ big: '10', foot: 'from 3 Dec' });
		expect(lineOf(draw, w, 18)).toBe('1 day left, due Sun 13 Dec');
	});

	it('MA-496: part paid, it is as high as what is left, and says so', () => {
		const { draw, w } = first('part');
		expect(w).toMatchObject({ high: 0.3141, part: true, least: 0.14 });
		expect(askedAt(draw, w, 8)?.amount).toBe('458');
		expect(spoken(tellAt(draw, w, 9, true), false)).toContain('£458 left to pay');
	});

	it('MA-496: past its due day it says how late, never a day left', () => {
		const { draw, w } = first('late');
		expect(w).toMatchObject({ rest: 31, last: 31, long: 31, due: 19 });
		expect(leavesOf(draw, w, 31)[2]).toEqual({ name: 'Days late', big: '12', foot: 'on 2 Dec' });
		expect(lineOf(draw, w, 31)).toBe('Was due Fri 20 Nov');
		expect(flagOf(draw, w, 31)).toEqual({ at: 31, head: 'Was due', foot: 'Fri 20 Nov', loose: true });
		expect(flagOf(draw, w, 3)).toEqual({ at: 19, head: 'Due', foot: 'Fri 20 Nov' });
	});

	it('MA-496: with no due day and no minimum it makes neither up', () => {
		const { draw, w } = first('noDue');
		expect(w.due).toBeUndefined();
		expect(leavesOf(draw, w, 8).map((l) => l.big)).toEqual(['None', 'No day', 'None set']);
		expect(flagOf(draw, w, 8)).toBeUndefined();
		expect(lineOf(draw, w, 8)).toBe('No due day on record');
		expect(spoken(tellAt(draw, w, 2, true), false)).toBe('On Thu 26 Nov: £1,458 to pay. No due day is on record.');
	});

	it('MA-496: a balance with no statement is a wave with no days', () => {
		const { draw, w } = first('balance');
		expect(w).toMatchObject({ id: 'balance', last: 0 });
		expect(w.day).toBeUndefined();
		expect(plateAt(w, 0)).toBe('Today');
		expect(flagOf(draw, w, 0)).toBeUndefined();
		expect(lineOf(draw, w, 0)).toBe('No statement on record');
		expect(askedAt(draw, w, 0)).toBeUndefined();
	});

	it('MA-496: in credit nothing is to pay, and nobody is told it was paid', () => {
		const { draw, w } = first('credit');
		expect(stands(w, w.rest)).toBe(false);
		// its due day is still to come, so it is not said to have been
		expect(flagOf(draw, w, w.rest)).toEqual({ at: 20, head: 'Nothing to pay', paid: true });
		expect(lineOf(draw, w, w.rest)).toBe('Nothing to pay');
		// nor is a least it asks, or a day it is due, said of a statement with nothing left on it
		const now = { amount: '40', currency: 'GBP' } as const;
		expect(leavesOf(draw, w, w.rest, now)).toEqual([
			{ name: 'To pay', big: 'Nothing', foot: 'is owed' },
			{ name: 'Days left', big: 'None', foot: 'it is paid' },
			{ name: 'In credit', fig: now, foot: 'today' }
		]);
	});

	it('MA-496: a statement that was paid is down, though something has been spent since', () => {
		const { draw, w } = first('spentSince');
		expect(w).toMatchObject({ falls: 10, rest: 18, today: 18, due: 19, last: 19, since: true, high: 1 });
		expect(w.unknown).toBeUndefined();
		expect([stands(w, 9), stands(w, 10), stands(w, w.rest)]).toEqual([true, false, false]);
		expect(plateAt(w, w.rest)).toBe('Today, 2 Dec');
		expect(flagOf(draw, w, w.rest)).toEqual({ at: 10, head: 'Paid in full', foot: 'Tue 24 Nov', paid: true });
		expect(lineOf(draw, w, w.rest)).toBe('Statement paid in full, Tue 24 Nov');
		expect(tellAt(draw, w, w.rest, true)).toEqual(draw.say);
		expect(askedAt(draw, w, w.rest)).toBeUndefined();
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
		expect(askedAt(draw, w, 4)?.amount).toBe('1458');
		expect(leavesOf(draw, w, 4, now).map((l) => l.name)).toEqual(['Minimum', 'Due', 'Days left']);
		expect(spoken(tellAt(draw, w, 4, true), false)).toBe(
			'On Wed 18 Nov: £1,458 to pay, or £25 at the least, by Thu 3 Dec.'
		);
		expect(lineOf(draw, w, 4)).toBe('15 days left, due Thu 3 Dec');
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
		expect(tellAt(draw, undefined, 0, true)).toEqual(draw.say);
		expect(lineOf(draw, undefined, 0)).toBe('');
		expect(heard(draw, undefined, 0, true, false)).toContain('Nothing is owed');
	});
});

describe('MA-496: the next statement', () => {
	it('MA-496: its day gone, it is not in yet; what it asks is not known', () => {
		const { draw, w } = first('clear', 1);
		expect(w).toMatchObject({ id: 'next', late: true, rest: 1, today: 1, due: 19 });
		expect(lineOf(draw, w, 1)).toBe('Tue 1 Dec, not in yet');
		expect(spoken(tellAt(draw, w, 1, false), false)).toBe(
			'Its day was Tue 1 Dec. It is not in yet. What it asks is not known. It falls due on Sun 20 Dec.'
		);
		expect(leavesOf(draw, w, 1)[0]).toEqual({ name: 'Minimum', big: 'Not yet', foot: 'known' });
		expect(askedAt(draw, w, 1)).toBeUndefined();
		expect(flagOf(draw, w, 1)).toEqual({ at: 19, head: 'Due', foot: 'Sun 20 Dec' });
	});

	it('MA-496: to come, it stands clear of the one before; with no due day it has one place', () => {
		const [last, next] = swellsOf(drawOf('paidDay'), TODAY, false);
		expect(next?.from).toBeGreaterThanOrEqual((last?.last ?? 0) + 9);
		expect(next?.rest).toBe(0);
		const { draw, w } = first('first');
		expect(w).toMatchObject({ id: 'next', from: 0, last: 0, long: 19 });
		expect(lineOf(draw, w, 0)).toBe('Next statement Tue 22 Dec');
		expect(spoken(tellAt(draw, w, 0, false), false)).toBe('It comes on Tue 22 Dec. What it asks is not known.');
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
		const { draw, w } = first('part');
		expect(heard(draw, w, 8, true, true)).toBe('Wed 2 Dec. hidden of the hidden is left, by Sun 13 Dec.');
	});
});

describe('MA-496: what is on the card itself', () => {
	it('MA-496: whose it is, and only the numbers its record holds', () => {
		expect([holderOf('Akash’s'), holderOf('Household')]).toEqual(['Akash', 'Household']);
		const row = { id: 'account_number', label: 'Account number', value: '•••• 0042' };
		const sections = (more: object) => [{ kind: 'details', rows: [{ ...row, ...more }] }] as never;
		const end = [{ text: 'A card has no end date.' }];
		expect(backOf({ sections: sections({}) }, end, false)).toEqual([
			'Account number •••• 0042',
			'A card has no end date.'
		]);
		expect(backOf({ sections: sections({ private: true }) }, end, true)).toEqual(['A card has no end date.']);
		expect(backOf({ sections: sections({ blank: true }) }, end, false)).toHaveLength(1);
		expect(backOf({ sections: sections({ id: 'rate' }) }, end, false)).toHaveLength(1);
	});
});
