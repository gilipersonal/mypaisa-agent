// MA-496: a loan that stands level and whose past is on record. The walk begins today, not at its first payment, goes both
// ways from there, and what is before today is said and drawn as past.
import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import { spoken } from '../card/days.ts';
import { caseOf, LOANS } from '../loan/golden.ts';
import { monthNo, rowAt, walkOf } from './walk.ts';
import { lineAt } from './words.ts';

const WILLOW = caseOf('interest_only');
const { drawn } = WILLOW;
const walk = walkOf(drawn);
const months = drawn.draw.months ?? [];
const made = drawn.draw.soFar?.payments ?? 0;
const pays: Fig = { amount: '720', currency: 'GBP' };
const said = (at: number) => {
	const line = lineAt(drawn, walk, at, pays);
	return [spoken(line.title, false), spoken(line.say, false)];
};

describe('MA-496: a level loan whose past is on record', () => {
	it('MA-496: today is its last payment made, wherever its first month is', () => {
		expect(made, 'the case has a past').toBeGreaterThan(12);
		expect(walk.now).toBe(monthNo(months[made - 1]?.month ?? ''));
		expect(walk.now).toBe(monthNo(drawn.today));
		expect(walk.first).toBe(monthNo(months[0]?.month ?? '') - 1);
		expect(walk.t[0]).toBe(walk.first);
		expect(walk.end).toBe(monthNo(drawn.end.month ?? ''));
	});

	it('MA-496: so does every other loan that does not fall: never a month before today, nor after it', () => {
		const level = LOANS.filter(([, s]) => ['level', 'open'].includes(s.drawn.draw.way));
		expect(level.length).toBeGreaterThan(6);
		for (const [name, sheet] of level)
			for (const hidden of [false, true])
				expect(walkOf(sheet.drawn, hidden).now, name).toBe(monthNo(sheet.drawn.today));
	});

	it('MA-496: hidden, the walk is the same and every month as high as the next', () => {
		const shut = walkOf(drawn, true);
		expect([shut.first, shut.now, shut.end]).toEqual([walk.first, walk.now, walk.end]);
		expect(shut.t).toEqual(walk.t);
		expect(new Set(shut.v)).toEqual(new Set([1, 0]));
	});

	it('MA-496: a month is read by its own row, on either side of today', () => {
		expect(rowAt(walk, walk.first)).toBeUndefined();
		expect(rowAt(walk, walk.now)?.n).toBe(made);
		expect(rowAt(walk, walk.now + 1)?.n).toBe(made + 1);
	});

	it('MA-496: today is the one payment that is next, not all of them so far', () => {
		expect(said(walk.now)[0]).toBe('Fri 1 Jan, £720 of interest');
		expect(said(walk.now)[1]).toContain('Nothing comes off the loan itself until');
	});

	it('MA-496: a month before today is said as past, and one after it as what will be', () => {
		const [title, say] = said(walk.now - 12);
		expect(title).toBe(`Dec 2025, ${String(made - 12)} payments made`);
		expect(say).toMatch(/of interest paid by then\. The loan was as high as it is today\.$/);
		expect(said(walk.now + 12)[1]).toMatch(/of interest by then\. The loan is still as high as today\.$/);
		expect(said(walk.first)).toEqual(['The start', '£180,000 borrowed.']);
	});
});
