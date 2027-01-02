// How the scene opens what it is given: the first arrives, and one that takes its place opens where the last one stood.
import { describe, expect, it } from 'vitest';
import { Openings, placeAgain } from './again.ts';
import { fiveStops, MONTHS, type Part } from './testing.ts';
import type { Stop, Subject } from './types.ts';

const stops = (...ids: string[]): Stop[] =>
	ids.map((id, at) => ({ id, at, name: 'Valued', short: '2024', done: true }));
const dated = (now: number, ...ids: string[]): Subject<Part> =>
	fiveStops({ dial: { last: ids.length - 1, now, step: 1, rest: 'stops' }, stops: stops(...ids) });

describe('a subject that takes another’s place', () => {
	it('MA-501 R1-f202: at today’s figure it stays at today’s, when an earlier date has come before it', () => {
		const was = dated(0, 'now');
		expect(placeAgain(was, 0, dated(1, 'bought', 'now'))).toBe(1);
		expect(placeAgain(dated(1, 'a', 'b'), 1, dated(2, 'a', 'new', 'b'))).toBe(2);
		// the api counts its dates, so what was the first is now the second
		expect(placeAgain(dated(0, 'value:0'), 0, dated(1, 'value:0', 'value:1'))).toBe(1);
		// and back again
		expect(placeAgain(dated(1, 'bought', 'now'), 1, was)).toBe(0);
	});
	it('MA-501 R1-f202: at another date it stays on that date, and one that has gone leaves today’s', () => {
		const was = dated(2, 'a', 'b', 'now');
		expect(placeAgain(was, 1, dated(3, 'new', 'a', 'b', 'now'))).toBe(2);
		expect(placeAgain(was, 1, was)).toBe(1);
		expect(placeAgain(was, 0.8, was)).toBe(1);
		expect(placeAgain(was, 1, dated(1, 'a', 'now'))).toBe(1);
		expect(placeAgain(was, 0, dated(1, 'c', 'now'))).toBe(1);
	});
	it('MA-505 R1-f202: a loan’s months are counted from its first, so it keeps as far from today as it was', () => {
		const was = fiveStops({ dial: MONTHS, stops: [] });
		const is = fiveStops({ dial: { ...MONTHS, now: 132, last: 312 }, stops: [] });
		expect([placeAgain(was, 120, is), placeAgain(was, 100, is), placeAgain(was, 300, is)]).toEqual([132, 112, 312]);
		expect(placeAgain(is, 2, was)).toBe(0);
	});
	it('MA-505 R2-f201: turns and readings are no months, so a loan that has them now opens at its today', () => {
		const is = fiveStops({ dial: { ...MONTHS, now: 47, last: 60 }, stops: [] });
		const turned = fiveStops({ dial: { last: 0, now: 0, step: 1, rest: 'stops', whole: true }, stops: stops('today') });
		for (const place of [-1, 1, 3]) expect(placeAgain(turned, place, is), `turned ${String(place)}`).toBe(47);
		const spun = fiveStops({ dial: { ...turned.dial, rest: 'places' }, stops: [] });
		expect(placeAgain(spun, 1, is)).toBe(47);
		const read = dated(2, 'read-2026-06-01', 'read-2026-10-01', 'read-2026-12-24');
		for (const place of [0, 1, 2]) expect(placeAgain(read, place, is), `reading ${String(place)}`).toBe(47);
		// and the other way: the payment that made its months was taken off the record
		expect(placeAgain(is, 50, read)).toBe(2);
	});
	it('MA-505 R1-f202: what is turned whole stays as it was turned', () => {
		const card = fiveStops({ dial: { last: 0, now: 0, step: 1, rest: 'places', whole: true } });
		expect(placeAgain(card, 3, card)).toBe(3);
		expect(placeAgain(dated(1, 'a', 'b'), 0, card)).toBe(0);
	});
});

describe('the arrival', () => {
	it('MA-501 R1-f204: the first subject arrives unless the page says not to, and no other does', () => {
		const [one, two] = [dated(0, 'now'), dated(1, 'bought', 'now')];
		const first = new Openings();
		expect(first.next(one, undefined)).toEqual({ arrives: true });
		first.opened(one, { to: 0 });
		expect(first.next(two, undefined)).toEqual({ place: 1, arrives: false });
		expect(new Openings().next(one, true)).toEqual({ arrives: true });
		expect(new Openings().next(one, false)).toEqual({ arrives: false });
	});
});
