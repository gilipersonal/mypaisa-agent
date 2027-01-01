// MA-496: a loan's end is said one way on its page: the month its payments make wins and the record's own stands beside it,
// an end date alone is given as one, and a payoff that has gone by is never promised.
import { describe, expect, it } from 'vitest';
import type { DebtEnd } from '#lib/wealth/debt-drawn.ts';
import type { Stat } from '#lib/wealth/records.ts';
import { spoken } from '../card/days.ts';
import { lineAt, thingOf } from '../level/words.ts';
import { walkOf } from '../level/walk.ts';
import { caseOf, LOANS, ownOf } from '../loan/golden.ts';
import { sayingsOf, wayOf } from '../loan/walk.ts';
import { endsStat, goneBy, recordSays } from './ends.ts';

const tile = (note = 'after 3 payments', text = 'Mar 2027'): Stat => ({ id: 'ends', label: 'Ends', text, note });
const end = (more: Partial<DebtEnd>): DebtEnd => ({ how: 'payments', say: [], ...more });
const text = (bits: Parameters<typeof spoken>[0]) => spoken(bits, false);

describe('MA-496: the end of a loan among its figures', () => {
	it('MA-496: is as it came where the record has nothing else to say, and so is every other figure', () => {
		expect(endsStat(tile(), end({ month: '2027-03', label: 'Mar 2027' }))).toEqual(tile());
		const rate: Stat = { ...tile(), id: 'rate' };
		expect(endsStat(rate, end({ recorded: 'May 2027' }))).toBe(rate);
		const told = tile('its end date on record, which has gone', 'May 2027');
		expect(endsStat(told, end({ how: 'none', recorded: 'May 2027' })), 'the api has said it').toBe(told);
	});

	it('MA-496: says the record’s own month beside the one its payments make', () => {
		const said = endsStat(tile(), end({ month: '2027-03', label: 'Mar 2027', recorded: 'May 2027' }));
		expect([said.text, said.note]).toEqual(['Mar 2027', 'after 3 payments; its record says May 2027']);
		expect(endsStat(tile(''), end({ recorded: 'May 2027' })).note).toBe('its record says May 2027');
	});

	it('MA-496: is the date on record where that is all there is', () => {
		const said = endsStat(
			tile('no payment or payoff on record', 'Not on record'),
			end({ how: 'none', recorded: 'May 2027' })
		);
		expect([said.text, said.note]).toEqual(['May 2027', 'its end date on record']);
	});

	it('MA-496: is taken, not planned, once the planned payoff has gone by', () => {
		const gone = end({ how: 'payoff', month: '2027-01', label: 'Jan 2027', recorded: 'Oct 2026' });
		expect(goneBy(gone)).toBe(true);
		const said = endsStat(tile('the planned payoff', 'Jan 2027'), gone);
		expect([said.text, said.note]).toEqual(['Jan 2027', 'taken as cleared; planned for Oct 2026']);
		expect(goneBy(end({ how: 'payoff', month: '2027-01' }))).toBe(false);
		expect(recordSays(end({}))).toBeUndefined();
	});
});

describe('MA-496: the plate, the tile and the words agree', () => {
	it('MA-496: an end date alone is on the island’s plate, and is not called missing', () => {
		const { drawn } = caseOf('date_alone');
		const walk = walkOf(drawn);
		expect(drawn.end.recorded, 'the case has one').toBe('May 2027');
		expect(thingOf(drawn, walk, walk.now).say).toBe('its record says May 2027');
		const line = lineAt(drawn, walk, walk.now);
		expect(text(line.title)).toBe('How it comes down is not on record');
		expect(text(line.say)).toContain('Its end date is May 2027.');
	});

	it('MA-496: a planned payoff that has gone by is said in the api’s words, and nobody is promised to be free', () => {
		const { drawn } = caseOf('payoff_gone');
		const walk = walkOf(drawn);
		for (const at of walk.t) {
			const line = lineAt(drawn, walk, at);
			const all = `${thingOf(drawn, walk, at).say}. ${text(line.title)}. ${text(line.say)}`;
			expect(all).not.toMatch(/free of this|yours/);
			expect(text(line.say)).toBe(text(drawn.end.say));
			expect(text(line.title)).toBe('Its planned payoff: Oct 2026');
			expect(thingOf(drawn, walk, at).say).toBe('taken as cleared in Jan 2027');
		}
	});

	it('MA-496: a loan that repays says both months today, wherever its page is opened', () => {
		const sheet = ownOf('bnpl_1');
		const way = wayOf(sheet, sheet.drawn, false);
		const said = sayingsOf(sheet, sheet.drawn, way)(way.now);
		expect(text(said.line)).toContain('Its payments clear it in Mar 2027. On record it ends May 2027.');
	});

	it('MA-496: and one whose record agrees says no more than it did', () => {
		for (const [name, sheet] of LOANS.filter(([, s]) => s.drawn.draw.way === 'repays' && !s.drawn.end.recorded)) {
			const way = wayOf(sheet, sheet.drawn, false);
			const said = sayingsOf(sheet, sheet.drawn, way)(way.now);
			expect(text(said.line), name).not.toContain('On record');
		}
	});
});
