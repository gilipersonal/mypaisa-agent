import { describe, expect, it } from 'vitest';
import { wallsUp } from '#lib/pictures/homes-form.ts';
import type { DebtDrawn, LoanDraw } from '#lib/wealth/debt-drawn.ts';
import { placeAgain } from '../../through/again.ts';
import { caseOf, LOANS } from '../loan/golden.ts';
import { hardOf } from '../loan/hard.ts';
import { modelOf } from './look.ts';
import { buildFor, lineAt, ROOF, shareAt, wideAt } from './measure.ts';
import { daySaid, heldOf, monthAt, monthNo, monthsOf, SAME_COURSES, type Held } from './places.ts';
import { cardOf, DEBTS } from './testing.ts';

describe('the places of a loan that is paid off', () => {
	const held = heldOf(DEBTS.mortgage);

	it('MA-505: every month is a place, from the day it was borrowed to the last payment', () => {
		const rows = DEBTS.mortgage.draw.months ?? [];
		expect(held.dial.last).toBe(rows.length);
		expect(held.dial.rise).toBe(held.dial.last);
		expect(held.dial.now).toBe(DEBTS.mortgage.draw.soFar?.payments);
		expect(held.left?.(0)).toBe(1);
		expect(held.left?.(held.dial.last)).toBe(0);
	});
	it('MA-505: what is left is the document’s own length, and evenly between two months', () => {
		const rows = DEBTS.mortgage.draw.months ?? [];
		const [a, b] = [rows[9]?.leftY ?? 0, rows[10]?.leftY ?? 0];
		expect(held.left?.(10)).toBe(a);
		expect(held.left?.(10.5)).toBeCloseTo((a + b) / 2, 8);
	});
	it('MA-505: it stops where something happened, in order, one stop a place, each named', () => {
		expect(held.stops.map((stop) => stop.id)).toEqual(['start', 'overpaid', 'today', 'fixed', 'end']);
		expect(held.stops.map((stop) => stop.at)).toEqual(held.stops.map((stop) => stop.at).toSorted((a, b) => a - b));
		expect(held.stops[0]).toMatchObject({ name: 'Borrowed', short: 'by Jul 2021', done: true });
		expect(held.stops.at(-1)).toMatchObject({ name: 'The last payment', done: false });
		expect(held.signs.map(({ sign }) => sign).toSorted()).toEqual(['flag', 'gate', 'sign']);
	});
	it('MA-505: a payment is as the server split it, and there is none before the first', () => {
		expect(held.post(0)).toBeNull();
		expect(held.post(1)).toEqual({ off: 0.3, interest: 0.7, ahead: false });
		expect(held.post(held.dial.last)?.ahead).toBe(true);
		expect(held.post(held.dial.last + 1)).toBeNull();
	});
	it('MA-505: a payment whose split is not on record is one block, and one paid on top says so', () => {
		const [first, ...rest] = DEBTS.mortgage.draw.months ?? [];
		if (!first) throw new Error('no months');
		const fig = { amount: '1456', currency: 'GBP' } as const;
		const months = [{ ...first, pay: { fig, over: fig } }, ...rest];
		const own = heldOf({ ...DEBTS.mortgage, draw: { ...DEBTS.mortgage.draw, months } });
		expect(own.post(1)).toEqual({ off: 0, interest: 0, whole: true, over: true, ahead: false });
	});
	it('MA-505: a document from before the payments were sent has a whole block for each', () => {
		expect(heldOf(DEBTS.older).post(3)).toEqual({ off: 0, interest: 0, whole: true, ahead: false });
	});
	it('MA-505: the garden is older as the loan is, and the sun lower at its end', () => {
		expect(held.age(0)).toBeLessThan(held.age(100));
		expect(held.age(held.dial.last)).toBe(1);
		expect(held.hour(held.dial.last)).toBeGreaterThan(held.hour(held.dial.now));
		expect(heldOf(DEBTS.clear).hour(0)).toBeLessThan(heldOf(DEBTS.clear).hour(16));
	});
});

describe('the other ways', () => {
	it('MA-505: a level loan keeps its whole rock until its day, and then all of it falls at once', () => {
		const held = heldOf(DEBTS.level);
		const end = held.dial.last;
		expect([0, 1, 40, end - 1, end - 0.6].map((at) => held.left?.(at))).toEqual([1, 1, 1, 1, 1]);
		expect([end - 0.4, end].map((at) => held.left?.(at))).toEqual([0, 0]);
		expect(held.dial.rise).toBe(end);
	});
	it('MA-505: what is not drawn down yet is glass, and the walls stand as high as what is', () => {
		const held = heldOf(DEBTS.building);
		expect(held.what).toBe('home_loan_building');
		expect(held.there).toBeCloseTo(DEBTS.building.draw.leftY, 6);
		expect(held.built).toBeCloseTo(DEBTS.building.draw.leftY, 6);
		expect(held.left?.(0)).toBe(1);
		expect(held.stops.some(({ id }) => id === 'start')).toBe(false);
	});
	it('MA-505 R2-f401: a home being built has its walls as far up as its loan is drawn, all of them once all of it is', () => {
		const { draw, ...d } = DEBTS.building;
		const { undrawn: _undrawn, ...whole } = draw;
		const walls = (is: DebtDrawn) => wallsUp(modelOf(is).look(false));
		const all: DebtDrawn = { ...d, draw: { ...whole, leftY: 1, top: draw.top } };
		expect([heldOf(all).built, walls(all), walls(DEBTS.building)]).toEqual([1, 1, 0.3238]);
		expect(walls({ ...d, draw: { ...draw, way: 'open', months: [] } }), 'with no payment on record').toBe(0.3238);
		const reads = DEBTS.reads.draw.reads;
		expect(walls({ ...d, draw: { ...draw, way: 'open', months: [], reads } }), 'known by its readings').toBe(0.3238);
		// no limit on record: nobody knows how much of it is drawn
		expect(heldOf({ ...d, draw: { ...whole, leftY: 1, topIs: 'today' } }).built).toBeNull();
		expect(wallsUp(modelOf(all).look(true))).toBe(0);
	});
	it('MA-505 R2-f401: what is drawn of another loan is never said to be repaid', () => {
		const letter = { ...DEBTS.building, what: 'personal_loan' } as const;
		expect(modelOf(letter).look(false).full).toBeUndefined();
	});
	it('MA-505: a cleared loan stands at today, past its last payment, with its chain on the grass', () => {
		const held = heldOf(DEBTS.clear);
		expect(held.dial.now).toBe(held.dial.last);
		expect(held.dial.rise).toBe(12);
		expect(held.left?.(held.dial.now)).toBe(0);
		expect(held.coil).toBe(true);
		const pay = DEBTS.clear.draw.months?.[4]?.pay;
		expect(held.post(5)).toEqual({ off: pay?.offY, interest: pay?.interestY, ahead: false });
		expect(held.post(14)).toBeNull();
	});
	it('MA-505: an open loan has one day, no measured rock and an empty place for all that is missing', () => {
		const held = heldOf(DEBTS.open);
		expect(held.left).toBeNull();
		expect(held.day).toBe('1 Aug 2026');
		expect(held.gaps).toEqual(['payment', 'rate', 'ends']);
		expect(held.dial).toMatchObject({ last: 0, whole: true, rise: null });
		expect(held.chained).toBe(true);
	});
	it('MA-505: what is on record leaves no empty place', () => {
		const { draw } = DEBTS.open;
		const marks = [{ id: 'next', day: '2027-01-01' }] as NonNullable<typeof draw.marks>;
		expect(heldOf({ ...DEBTS.open, draw: { ...draw, marks } }).gaps).toEqual(['ends']);
		const ends = heldOf({ ...DEBTS.open, end: { ...DEBTS.open.end, recorded: '2030-01-01' } });
		expect(ends.gaps).toEqual(['payment', 'rate']);
	});
	it('MA-505: an open loan of which no day is known is not carved', () => {
		const { read: _read, ...draw } = DEBTS.open.draw;
		const held = heldOf({ ...DEBTS.open, draw });
		expect(held.day).toBeNull();
		expect(held.stops[0]?.short).toBe('Today');
	});
	it('MA-505: a loan read twice turns from one reading to the next', () => {
		const held = heldOf(DEBTS.reads);
		expect(held.stops.map(({ short }) => short)).toEqual(['1 Feb 2025', '1 Aug 2026']);
		expect([0, 0.5, 1].map((at) => held.left?.(at))).toEqual([1, 0.75, 0.5]);
		expect(held.dial.rise).toBeNull();
	});
	it('MA-505 R2-f201: a loan whose payment is filled in opens at today, however its island had been turned', () => {
		const is = heldOf(caseOf('interest_only').drawn);
		const was = heldOf(caseOf('nothing_known').drawn);
		for (const turns of [-1, 1, 3]) expect(placeAgain(was, turns, is)).toBe(is.dial.now);
		const read = heldOf(hardOf('rate_readings').drawn);
		for (const { at } of read.stops) expect(placeAgain(read, at, is)).toBe(is.dial.now);
	});
	it('MA-505 R2-f202: an earlier reading that arrives leaves the page on the day it stood on', () => {
		const { drawn } = hardOf('rate_readings');
		const draw = drawn.draw as LoanDraw;
		const [first] = draw.reads ?? [];
		if (!first) throw new Error('no readings');
		const was = heldOf(drawn);
		const is = heldOf({ ...drawn, draw: { ...draw, reads: [{ ...first, day: '2020-01-15' }, ...(draw.reads ?? [])] } });
		const dayAt = ({ stops }: Held, at: number) => stops.find((stop) => stop.at === at)?.name;
		expect(was.stops.map(({ name }) => name)).toEqual(['1 Jun 2026', '1 Oct 2026', '24 Dec 2026']);
		for (const { at, name } of was.stops) expect(dayAt(is, placeAgain(was, at, is))).toBe(name);
		// two of one day are two places
		const twice = heldOf({ ...drawn, draw: { ...draw, reads: [first, ...(draw.reads ?? [])] } });
		expect(new Set(twice.stops.map(({ id }) => id)).size).toBe(twice.stops.length);
	});
	it('MA-505: read twice and then cleared, it ends free', () => {
		const over = { over: 'nothing', rate: true, payment: true, bill: 'none' } as const;
		const held = heldOf({ ...DEBTS.reads, draw: { ...DEBTS.reads.draw, way: 'clear' } }, over);
		expect(held.stops.map(({ id }) => id)).toEqual(['read-2025-02-01', 'read-2026-08-01', 'end']);
		expect(held.left?.(2)).toBe(0);
		expect(held.dial.rise).toBe(2);
		expect([held.same(0, 0), held.same(2, 1)]).toEqual([1, 0]);
	});
	it('MA-505: cleared with no past on record, it is free and has one place', () => {
		const held = heldOf({ ...DEBTS.open, draw: { ...DEBTS.open.draw, way: 'clear' } });
		expect(held.dial).toMatchObject({ last: 0, rise: 0 });
		expect([held.left?.(0), held.same(0, 1), held.gaps.length]).toEqual([0, 0, 0]);
	});
	it('MA-505: every loan there is a page of has an island whose numbers hold', () => {
		for (const [name, sheet] of LOANS) {
			const held = heldOf(sheet.drawn);
			expect(held.dial.now, name).toBeLessThanOrEqual(held.dial.last);
			expect(held.stops.length, name).toBeGreaterThan(0);
			expect(held.courses, name).toBeGreaterThan(0);
			for (const at of [0, held.dial.now, held.dial.last / 2, held.dial.last]) {
				const left = held.left?.(at) ?? 0;
				expect(left >= 0 && left <= 1, `${name} at ${String(at)}`).toBe(true);
			}
		}
	});
});

describe('what it says of itself', () => {
	it('MA-503 R1-f405: a word this app has no picture of yet stands as any other loan, and a card’s as a card', () => {
		const word = 'moon_base' as never;
		for (const d of [DEBTS.mortgage, DEBTS.open, DEBTS.clear])
			expect(heldOf({ ...d, what: word }).what).toBe('other_loan');
		expect(heldOf({ ...cardOf('part'), what: word }).what).toBe('other_loan');
	});
	it('MA-504 R1-a5: how much of a loan is repaid is its own rock’s share, and is said of no other and of none unknown', () => {
		const full = (d: DebtDrawn, place?: number, hidden = false) => modelOf(d).look(hidden, place).full;
		const { dial, left } = heldOf(DEBTS.letter);
		expect(full(DEBTS.letter)).toBeCloseTo(1 - (left?.(dial.now) ?? NaN), 1);
		expect(full(DEBTS.letter, dial.last)).toBe(1);
		const on = Array.from({ length: Math.ceil(dial.last) + 1 }, (_, i) => full(DEBTS.letter, i) ?? NaN);
		expect(on).toEqual([...on].sort((a, b) => a - b));
		for (const d of [DEBTS.bnpl, DEBTS.mortgage, DEBTS.car, DEBTS.open, cardOf('part')])
			expect(full(d)).toBeUndefined();
		expect(full(DEBTS.letter, 0, true)).toBeUndefined();
	});
});

describe('a card', () => {
	it('MA-505: has its front today and its back on the statement’s day, whose rock is whole', () => {
		const held = heldOf(cardOf('part'));
		expect(held.dial).toMatchObject({ last: 1, whole: true, step: Math.PI });
		expect(held.stops.map(({ id }) => id)).toEqual(['today', 'statement']);
		expect(held.left?.(0)).toBeCloseTo(0.6923, 4);
		expect(held.left?.(1)).toBeCloseTo(1, 8);
	});
	it.each([
		['credit', 0],
		['cleared_on_a_day', 0],
		['owed', 1],
		['owed_no_statement', 1]
	])('MA-505: %s stands at its own share', (state, left) => {
		expect(heldOf(cardOf(state)).left?.(0)).toBe(left);
	});
	it('MA-505: with no statement there is nothing to turn and nothing measured', () => {
		const held = heldOf(cardOf('no_statement'));
		expect(held.dial.last).toBe(0);
		expect(held.left).toBeNull();
	});
});

describe('what the rock is measured by', () => {
	it('MA-505: the line stands at the share that is left, of what there is of the rock', () => {
		const rock = { depth: 3, foot: 3 };
		expect(lineAt(1, rock)).toBe(ROOF);
		expect(lineAt(0, rock)).toBeCloseTo(ROOF - 3, 8);
		expect(lineAt(0, rock, 0.5)).toBeCloseTo(ROOF - 1.5, 8);
		expect(wideAt(ROOF, rock)).toBeGreaterThan(wideAt(ROOF - 3, rock));
	});
	it('MA-505: hidden, no place tells one share from another', () => {
		const held = heldOf(DEBTS.mortgage);
		const shares = [0, 66, 200, 291].map((pos) => shareAt(held, { pos, free: 0, hidden: 1 }));
		expect(new Set(shares)).toEqual(new Set([1]));
		expect(shareAt(held, { pos: 292, free: 1, hidden: 1 })).toBe(0);
		expect(shareAt(heldOf(DEBTS.open), { pos: 0, free: 0, hidden: 1 })).toBeNull();
		expect(shareAt(heldOf(cardOf('part')), { pos: 0, free: 0, hidden: 1 })).toBe(1);
	});
	it('MA-505: a home, a car, a paper and a card each stand on their own rock', () => {
		const scenes = [DEBTS.villa, DEBTS.car, DEBTS.bnpl, cardOf('part')].map((d) => buildFor(heldOf(d)).scene);
		expect(scenes).toEqual(['home', 'car', 'letter', 'card']);
		expect(buildFor(heldOf(DEBTS.open)).rock.depth).toBeLessThan(buildFor(heldOf(DEBTS.bnpl)).rock.depth);
	});
});

describe('days and months', () => {
	it('MA-505: are read from the document’s own', () => {
		expect(monthNo('2026-12-02') - monthNo('2025-12')).toBe(12);
		expect(daySaid('2026-08-01')).toBe('1 Aug 2026');
		expect(monthsOf({ today: '2026-12-02', draw: DEBTS.open.draw })).toBeNull();
	});
	it('MA-505: a field of the wheel is the month nearest the one in front', () => {
		expect([monthAt(0, 66), monthAt(6, 66), monthAt(3, 66)]).toEqual([72, 66, 63]);
	});
	it('MA-505: it is what its document says it is, in as many courses as can be told apart', () => {
		expect(heldOf(DEBTS.villa).what).toBe('home_loan');
		expect(heldOf({ ...DEBTS.mortgage, draw: { ...DEBTS.mortgage.draw, course: 0.001 } }).courses).toBe(40);
		expect(heldOf(DEBTS.older).courses).toBe(SAME_COURSES);
	});
});
