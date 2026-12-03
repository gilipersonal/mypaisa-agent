import { describe, expect, it } from 'vitest';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { buildOwnOwe } from '#lib/stub/home-charts.ts';
import { adminOf } from '#lib/stub/oracle.ts';
import { monzoSavings } from '#lib/stub/records.ts';
import type { RingPart } from '#lib/wealth/overview.ts';
import { INNER, OUTER, dashOf, restingPart, stepRow } from './ring.ts';

function board() {
	const h = new StubHousehold();
	h.add(monzoSavings('5000', [adminOf().id]), new Date(SCENES.first_record.registered), 'added in the chat');
	return buildOwnOwe(h, 'household', 'GBP');
}

describe('the ring’s segments', () => {
	it('draws each with a 1 px gap at its ends, as the board does', () => {
		expect(dashOf({ from: 0, arc: 0.5 }, OUTER.r)).toEqual({ dasharray: '496.02 1000', dashoffset: '-1.99' });
		expect(dashOf({ from: 0.99, arc: 0.01 }, OUTER.r)).toEqual({ dasharray: '6.02 1000', dashoffset: '-991.99' });
		expect(dashOf({ from: 0, arc: 0.3 }, INNER.r)).toEqual({ dasharray: '294.78 1000', dashoffset: '-2.61' });
		expect(dashOf({ from: 0, arc: 0.3 }, INNER.liftR).dasharray).toBe('294.95 1000');
	});

	it('lifts a chosen segment and rings a focused one 1 px wider each side', () => {
		expect(dashOf({ from: 0.5, arc: 0.2 }, OUTER.liftR)).toEqual({ dasharray: '196.16 1000', dashoffset: '-501.92' });
		expect(dashOf({ from: 0.8, arc: 0.035 }, OUTER.focusR, 1)).toEqual({
			dasharray: '35.00 1000',
			dashoffset: '-800.00'
		});
		expect(dashOf({ from: 0.3, arc: 0.02 }, INNER.focusR, 1)).toEqual({
			dasharray: '20.00 1000',
			dashoffset: '-300.00'
		});
	});

	it('MA-380 AC2: draws household-v5’s ring inside its circle, each segment where the last ends', () => {
		const o = board();
		for (const parts of [o.kinds, o.loans]) {
			let end = 0;
			for (const p of parts) {
				const d = dashOf(p, OUTER.r);
				const [len = 0] = d.dasharray.split(' ').map(Number);
				expect(-Number(d.dashoffset)).toBeGreaterThanOrEqual(end * 1000 - 0.01);
				expect(-Number(d.dashoffset) + len).toBeLessThanOrEqual((p.from + p.arc) * 1000 + 0.01);
				end = p.from + p.arc;
			}
		}
	});

	it('never draws a thin segment wider than it is', () => {
		const thin = { from: 0.5, arc: 0.0003 };
		const d = dashOf(thin, OUTER.r);
		expect(Number(d.dasharray.split(' ')[0])).toBeCloseTo(0.15, 2);
		expect(Number(d.dashoffset)).toBeCloseTo(-500.07, 2);
	});
});

describe('the centre at rest', () => {
	it('names the largest kind, or the largest loan when nothing is owned', () => {
		const o = board();
		expect(restingPart(o.kinds, o.loans)?.label).toBe('Property');
		expect(restingPart([], o.loans)?.label).toBe('Mortgage');
		expect(restingPart([], [])).toBeUndefined();
	});
});

describe('the rows as the keyboard’s path', () => {
	const ids = ['property', 'pensions', 'mortgage'];

	it('moves down and up through both lists, and to either end', () => {
		expect(stepRow(ids, 'property', 'ArrowDown')).toBe('pensions');
		expect(stepRow(ids, 'mortgage', 'ArrowDown')).toBe('mortgage');
		expect(stepRow(ids, 'pensions', 'ArrowUp')).toBe('property');
		expect(stepRow(ids, 'property', 'ArrowUp')).toBe('property');
		expect(stepRow(ids, 'pensions', 'Home')).toBe('property');
		expect(stepRow(ids, 'property', 'End')).toBe('mortgage');
		expect(stepRow(ids, undefined, 'ArrowDown')).toBe('property');
		expect(stepRow(ids, 'pensions', 'Tab')).toBe('pensions');
		expect(stepRow([], 'x', 'ArrowDown')).toBeUndefined();
	});

	it('is typed for any part', () => {
		const p: Pick<RingPart, 'from' | 'arc'> = { from: 0, arc: 1 };
		expect(dashOf(p, OUTER.r).dasharray).toBe('996.02 1000');
	});
});
