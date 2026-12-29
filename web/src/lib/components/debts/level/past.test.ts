// MA-496: a loan that stands level and whose past is on record. The walk begins today, not at its first payment, goes both
// ways from there, and what is before today is said and drawn as past.
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import { caseOf, LOANS } from '../loan/golden.ts';
import { SAMPLES } from '../samples/samples.ts';
import { lampsOf, namedOf } from './lay.ts';
import LevelCase from './LevelCase.svelte';
import { gatheredOf, monthNo, rowAt, walkOf, type LoanDrawn } from './walk.ts';
import { costOf, lineAt, spoken } from './words.ts';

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
const page = (more = {}): string => render(LevelCase, { props: { sheet: WILLOW, ...more } }).body;
const slider = (html: string): string => /<div[^>]*role="slider"[^>]*>/.exec(html)?.[0] ?? '';
const words = (html: string): string =>
	html
		.split(/<[^<>]*>/)
		.join('')
		.replaceAll(/\s+/g, ' ');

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

	it('MA-496: the cost of the wait tells what is paid from what is still to come', () => {
		const cost = costOf(walk);
		expect(spoken(cost.title, false)).toBe('£72,720 of interest in all');
		expect(spoken(cost.say, false)).toMatch(/^£38,880 of it is still to come\./);
		const today = walkOf(SAMPLES.homeloan.drawn as LoanDrawn);
		expect(spoken(costOf(today).title, false)).toMatch(/ of interest to come$/);
	});

	it('MA-496: the interest inside the hill is named where there is room, the last month always', () => {
		const xs = walk.t.map((_, i) => 90 + i * 3);
		const named = namedOf(walk, false, xs);
		expect(named.at(-1)).toBe(walk.months.length - 1);
		expect(named.length).toBeGreaterThan(1);
		named.forEach((i, n) => {
			if (n > 0) expect((xs[i + 1] ?? 0) - (xs[(named[n - 1] ?? 0) + 1] ?? 0)).toBeGreaterThanOrEqual(90);
		});
		expect(gatheredOf(drawn.draw, walk)).toHaveLength(walk.months.length);
	});

	it('MA-496: lights are for the payments still to come, no closer than can be told apart', () => {
		const laid = { width: 700, height: 460, ground: 400, top: 200, xs: walk.t.map((_, i) => 90 + i * 1.6) };
		const lamps = lampsOf(laid, walk, true);
		expect(lamps.length).toBeGreaterThan(0);
		expect(lamps.every((l) => l.month > walk.now && l.month < (walk.end ?? 0))).toBe(true);
		lamps.forEach((l, i) => {
			if (i > 0) expect(l.x - (lamps[i - 1]?.x ?? 0)).toBeGreaterThan(l.w);
		});
	});
});

describe('MA-496: its page', () => {
	it('MA-496: opens at today, with a way back and a way on', () => {
		const html = page();
		expect(slider(html)).toContain(`aria-valuenow="${String(walk.now - walk.first)}"`);
		expect(html).toMatch(/aria-label="A month back"[^>]*aria-disabled="false"/);
		expect(html).toMatch(/aria-label="A month on"[^>]*aria-disabled="false"/);
		expect(words(html)).toContain('Walk to Jun 2031');
		expect(words(html)).not.toContain('Back to today');
	});

	it('MA-496: from before today the way back is today, and the figure is what was left then', () => {
		const html = page({ at: -12 });
		expect(words(html)).toContain('Back to today');
		expect(words(html)).toContain('left in Dec 2025');
		expect(html).not.toContain('data-frame="value"');
		expect(page({ at: -900 }), 'no further back than its start').toContain('borrowed');
	});

	it('MA-496: hidden, no amount is on it on either side of today', () => {
		for (const at of [-900, -12, 0, 12, 900])
			for (const wide of [true, false]) expect(page({ at, wide, hidden: true })).not.toMatch(/[£₹]\s?\d/);
	});
});
