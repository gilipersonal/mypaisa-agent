// MA-496: what a loan that does not fall is drawn from, what is said on the way, and where things stand in its picture.
import { describe, expect, it } from 'vitest';
import type { DebtDrawn, LoanDraw } from '#lib/wealth/debt-drawn.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import type { RidgeView } from '../parts.ts';
import { caseOf } from '../loan/golden.ts';
import { SAMPLES } from '../samples/samples.ts';
import { laidOf, lampsOf, namedOf, padsOf, plateBy, plateOn, sameLay, TIGHT, wedgeOf, type Room } from './lay.ts';
import { endField, missingOf } from './missing.ts';
import { bank, veil } from './mist.ts';
import { CLEARED, PLANNED, WALKED } from './samples.ts';
import { dayWords, gatheredOf, monthNo, monthWords, peakOf, walkOf, yearsOn, type LoanDrawn } from './walk.ts';
import { lineAt, lineSpoken, spoken, thingOf } from './words.ts';

const of = (sheet: { drawn: DebtDrawn }): LoanDrawn => sheet.drawn as LoanDrawn;
const HOME = of(SAMPLES.homeloan);
const OPEN = of(SAMPLES.balance);
const planned = of(PLANNED);
const cleared = of(CLEARED);
const walked = of(WALKED);
const JAN_2030 = monthNo('2030-01');
const having = (drawn: LoanDrawn, draw: Partial<LoanDraw>): LoanDrawn => ({
	...drawn,
	draw: { ...drawn.draw, ...draw }
});
const said = (drawn: LoanDrawn, at: number) => {
	const line = lineAt(drawn, walkOf(drawn), at);
	return [spoken(line.title, false), spoken(line.say, false)];
};

describe('MA-496: the months of a loan that does not fall', () => {
	it('MA-496: months and days are read as dates, never as a moment in the machine’s time zone', () => {
		expect(monthNo('2030-01')).toBe(monthNo('2030-01-31'));
		expect(monthWords(JAN_2030)).toBe('Jan 2030');
		expect(monthWords(JAN_2030 - 1)).toBe('Dec 2029');
		expect(dayWords('2027-01-01')).toBe('Fri 1 Jan');
	});

	it('MA-496: it is level to its last month, and there all of it goes at once', () => {
		const walk = walkOf(HOME);
		expect(walk.end).toBe(JAN_2030);
		expect(walk.t).toHaveLength(38);
		expect(walk.v.at(-1)).toBe(0);
		expect(new Set(walk.v.slice(0, -1))).toEqual(new Set([HOME.draw.leftY]));
		expect(walk.months).toHaveLength(37);
	});

	it('MA-496: with no months on record the end alone makes it, and a payment this month is a step', () => {
		const walk = walkOf(planned);
		expect(monthWords(walk.end ?? 0)).toBe('Sep 2027');
		expect(walk.t).toHaveLength(10);
		expect(walk.v).toEqual([...Array<number>(9).fill(planned.draw.leftY), 0]);
		const soon = having(HOME, { months: (HOME.draw.months ?? []).map((m, i) => (i ? m : { ...m, month: '2026-12' })) });
		expect(walkOf(soon).now, 'it begins the month before').toBe(monthNo('2026-11'));
		const { month: _month, ...noMonth } = planned.end;
		expect(walkOf({ ...planned, end: noMonth }).end, 'and with no end it has none').toBeNull();
		const { month: _end, ...ofMonths } = HOME.end;
		expect(walkOf({ ...having(HOME, {}), end: ofMonths }).end, 'the last month says it').toBe(JAN_2030);
	});

	it('MA-496: an open loan has no end', () => {
		const walk = walkOf(OPEN);
		expect(walk.end).toBeNull();
		expect(new Set(walk.v).size).toBe(1);
	});

	it('MA-496: hidden, every one is as high as any other, and only the dates are true', () => {
		for (const one of [HOME, planned]) {
			const walk = walkOf(one, true);
			expect(walk.end).toBe(walkOf(one).end);
			expect(new Set(walk.v)).toEqual(new Set([1, 0]));
		}
		expect(new Set(walkOf(walked, true).v), 'nor is it told that the past is known').toEqual(new Set([0]));
	});

	it('MA-496: a cleared loan is flat ground, or the way down that is on record', () => {
		expect(new Set(walkOf(cleared).v)).toEqual(new Set([0]));
		const walk = walkOf(walked);
		expect(walk.v[0], 'from what was borrowed').toBe(1);
		expect(walk.v.at(-1)).toBe(0);
		expect(walk.t.at(-1), 'and no further than today').toBe(monthNo('2026-12'));
		expect(walkOf(having(walked, { topIs: 'today' })).v[0], 'or from the first that is known').toBe(0.75);
		expect(walkOf(having(walked, { years: walked.draw.years?.slice(3) ?? [] })).v.every((y) => y === 0)).toBe(true);
		const months = (HOME.draw.months ?? []).slice(-6);
		const byMonth = walkOf(having(cleared, { months }));
		expect(byMonth.t).toHaveLength(7);
		expect(byMonth.months).toHaveLength(6);
	});

	it('MA-496: what is not drawn yet is a peak up to the whole sum, only where there is one and an end', () => {
		const walk = walkOf(HOME);
		const peak = peakOf(HOME.draw, walk);
		expect(Math.max(...(peak?.v ?? []))).toBe(1);
		expect(peak?.v[0]).toBe(HOME.draw.leftY);
		expect(peak?.t.every((m) => m >= walk.now && m <= JAN_2030)).toBe(true);
		expect(peakOf(planned.draw, walkOf(planned))).toBeUndefined();
		expect(peakOf(HOME.draw, { ...walk, end: null })).toBeUndefined();
		expect(peakOf({ ...HOME.draw, leftY: 1 }, walk)).toBeUndefined();
	});

	it('MA-496: the interest gathers a payment at a time to the api’s own length, or is not drawn', () => {
		const walk = walkOf(HOME);
		const gathered = gatheredOf(HOME.draw, walk) ?? [];
		const whole = (HOME.draw.years ?? []).reduce((n, y) => n + (y.interestY ?? 0), 0);
		expect(gathered).toHaveLength(37);
		expect(gathered.at(-1)).toBeCloseTo(whole, 9);
		expect(gathered.every((y, i) => i === 0 || y > (gathered[i - 1] ?? 0))).toBe(true);
		expect(gatheredOf(planned.draw, walkOf(planned))).toBeUndefined();
		expect(gatheredOf({ ...HOME.draw, years: [] }, walk)).toBeUndefined();
	});

	it('MA-496: years are as many as have room, and none stands on another or in the water', () => {
		const walk = walkOf(HOME);
		const names = (px: number, least: number, edge?: number) =>
			yearsOn(walk, (m) => (m - walk.now) * px, least, edge).map((y) => y.year);
		expect(names(10, 56)).toEqual([2027, 2028, 2029, 2030]);
		expect(names(2, 44)).toEqual([2027, 2029]);
		expect(names(4, 44, 142)).toEqual([2027, 2028, 2029, 2030]);
		expect(names(4, 44, 130), 'the one the last would stand on goes').toEqual([2027, 2028, 2030]);
		expect(yearsOn({ ...walk, t: [walk.now, walk.now] }, (m) => m, 44)).toEqual([]);
	});
});

describe('MA-496: what is said on the way', () => {
	it('MA-496: today it is the next payment, by its day, and that nothing comes off', () => {
		expect(said(HOME, walkOf(HOME).now)).toEqual([
			'Fri 1 Jan, ₹16,473 of interest',
			'Nothing comes off the loan itself until Jan 2030, when it is all cleared at once.'
		]);
		const { marks: _marks, ...bare } = HOME.draw;
		const { lump: _lump, ...end } = HOME.end;
		expect(said({ ...HOME, draw: bare, end }, walkOf(HOME).now)).toEqual([
			'Jan 2027, ₹16,473 of interest',
			'Nothing comes off the loan itself until Jan 2030.'
		]);
	});

	it('MA-496: on the way it is the payments made and the interest so far; at the end it is free', () => {
		expect(said(HOME, walkOf(HOME).now + 1)[0]).toBe('Jan 2027, 1 payment made');
		expect(said(HOME, walkOf(HOME).now + 3)).toEqual([
			'Mar 2027, 3 payments made',
			'₹49,420 of interest so far. The loan is still as high as today.'
		]);
		expect(said(HOME, JAN_2030)).toEqual([
			'You are free of this in Jan 2030',
			'All ₹23,12,064 is cleared at once and the ₹16,473 a month stops, after ₹6,09,518 of interest.'
		]);
	});

	it('MA-496: with no payment on record it counts the months to go and promises no payment', () => {
		const walk = walkOf(planned);
		expect(said(planned, walk.now)[0]).toBe('You’ll be free of this in Sep 2027');
		expect(said(planned, walk.now + 8)[0]).toBe('Aug 2027, 1 month to go');
		expect(said(planned, walk.now)[1]).toContain('not on record');
		const { lump: _lump, ...end } = planned.end;
		expect(said({ ...planned, end }, walk.end ?? 0)[1]).toBe('Nothing more is owed on it after this month.');
	});

	it('MA-496: paying with no months on record, the payments are still counted', () => {
		const paying = having(planned, { toCome: 9 });
		const walk = walkOf(paying);
		expect(said(paying, walk.now)[0]).toBe('Jan 2027, the next payment');
		expect(said(paying, walk.now + 2)).toEqual(['Feb 2027, 2 payments made', 'The loan is still as high as today.']);
	});

	it('MA-496: an open loan says the api’s words, and a cleared one what was left then', () => {
		expect(said(OPEN, walkOf(OPEN).now)[0]).toBe('No end date is on record');
		const walk = walkOf(walked);
		expect(said(walked, walk.now)).toEqual(['You owe nothing on this', 'Nothing is left to pay on it.']);
		expect(said(walked, monthNo('2024-12'))).toEqual(['2024', '£2,844 paid, and £4,680 left at the end of it.']);
		expect(said(walked, walk.t[0] ?? 0)).toEqual(['Dec 2022', '£9,600 borrowed.']);
		expect(said(having(walked, { topIs: 'today' }), walk.t[0] ?? 0)[1]).toBe('Before the first year on record.');
		const byMonth = having(cleared, { months: (HOME.draw.months ?? []).slice(-6) });
		expect(said(byMonth, monthNo('2029-09'))).toEqual(['Sep 2029', '₹23,12,064 was left after it.']);
	});

	it('MA-496: the island says what it is, and promises nothing the record does not say was bought', () => {
		const at = (drawn: LoanDrawn, more = 0) => {
			const walk = walkOf(drawn);
			const { name, say } = thingOf(drawn, walk, walk.now + more);
			return `${name}: ${say}`;
		};
		expect(at(HOME)).toBe('Flat, Lake View: under construction');
		expect(at(HOME, 37)).toBe('Flat, Lake View: free of this in Jan 2030');
		expect(at({ ...HOME, beingBuilt: false })).toBe('Flat, Lake View: yours in Jan 2030');
		expect(at(planned)).toBe('Personal loan: ends Sep 2027');
		expect(at(OPEN)).toBe('Personal loan: no end date on record');
		expect(at(cleared)).toBe('The car: all yours');
		expect(at(walked, -12)).toBe('The car: yours in 2026');
		expect(at({ ...cleared, kind: 'personal_loan' })).toBe('Car loan: nothing owed');
		expect(at({ ...walked, kind: 'personal_loan' }, -12)).toBe('Car loan: nothing owed from 2026');
	});

	it('MA-496: hidden, no amount is read aloud', () => {
		const line = lineAt(HOME, walkOf(HOME), JAN_2030);
		expect(lineSpoken(line, true)).toBe(
			'You are free of this in Jan 2030. All hidden is cleared at once and the hidden a month stops, after hidden of interest.'
		);
	});
});

describe('MA-496: where things stand', () => {
	const DESK: Room = {
		width: 1116,
		height: 624,
		side: 370,
		foot: 0,
		phone: false,
		pill: false,
		strip: 84,
		peak: true,
		ends: true
	};
	const PHONE: Room = {
		width: 390,
		height: 560,
		side: 0,
		foot: 84,
		phone: true,
		pill: true,
		strip: 0,
		peak: true,
		ends: true
	};
	const SHORT: Room = { ...PHONE, width: 320, height: 300 };
	const view = (more: Partial<RidgeView> = {}): RidgeView =>
		({
			width: 700,
			height: 600,
			ground: 500,
			x: (m: number) => (m - walkOf(HOME).now) * 15,
			y: () => 350,
			...more
		}) as RidgeView;
	const walk = walkOf(HOME);

	it('MA-496: the hill stands over whatever covers the foot, and leaves room for the island beyond its cliff', () => {
		for (const room of [DESK, PHONE, SHORT, { ...DESK, width: 712, side: 0, height: 420 }]) {
			const { ridge, sky, isle, roof } = padsOf(room);
			expect(ridge.bottom, 'the button or the strip has room under it').toBeGreaterThan(
				Math.max(room.foot, room.strip)
			);
			expect(room.height - ridge.bottom, 'and the hill has some height').toBeGreaterThan(room.height * 0.3);
			expect(roof).toBeGreaterThan(0);
			expect(roof).toBeLessThan(1);
			expect(sky.right).toBe(room.side);
			expect(isle).toBeLessThan(room.width - room.side);
		}
		expect(300 - 84, 'the short one is short').toBeLessThan(TIGHT);
	});

	it('MA-496: with no end there is no cliff and no water: it goes on under the mist', () => {
		for (const room of [DESK, PHONE, SHORT]) {
			const { ridge } = padsOf({ ...room, ends: false, peak: false });
			expect(ridge.right).toBeLessThan(0);
			expect(ridge.left).toBe(0);
		}
	});

	it('MA-496: no room is kept for a button that is not there', () => {
		for (const ends of [true, false]) {
			const bare = padsOf({ ...PHONE, ends, pill: false }).ridge.bottom;
			expect(bare).toBeLessThan(padsOf({ ...PHONE, ends }).ridge.bottom);
			expect(bare, 'but for the years').toBeGreaterThan(PHONE.foot + 30);
		}
	});

	it('MA-496: once it lies flat the hill is remembered where it was, on the new ground', () => {
		const stood = laidOf(view(), walk);
		expect(stood.top).toBe(350);
		const flat = laidOf(view({ y: () => 499 }), walk, stood);
		expect(flat.top).toBe(350);
		expect(sameLay(stood, flat)).toBe(true);
		expect(sameLay(undefined, stood)).toBe(false);
		expect(sameLay(stood, laidOf(view({ ground: 480 }), walk))).toBe(false);
		expect(laidOf(view({ y: () => 499 }), walk).top, 'one that was never higher is flat').toBe(499);
	});

	it('MA-496: there is a light for each payment but the last, and none where the hill is too low', () => {
		const laid = laidOf(view(), walk);
		expect(lampsOf(laid, walk, false)).toHaveLength(36);
		expect(lampsOf(laid, walk, true).every((l) => l.y > laid.top && l.y < laid.ground)).toBe(true);
		expect(lampsOf({ ...laid, top: laid.ground - 8 }, walk, false)).toEqual([]);
		expect(lampsOf(laid, { ...walk, end: null }, false)).toEqual([]);
	});

	it('MA-496: the interest is drawn on the hill’s own scale and stops at its edge', () => {
		const laid = laidOf(view(), walk);
		const gathered = gatheredOf(HOME.draw, walk) ?? [];
		const wedge = wedgeOf(laid, gathered, HOME.draw.leftY);
		expect(wedge?.h).toBeCloseTo(((gathered.at(-1) ?? 0) / HOME.draw.leftY) * 150, 6);
		expect(wedge?.w).toBe(36 * 15);
		expect(wedge?.at(36).x).toBe(wedge?.w);
		expect(wedge?.at(0).up).toBeGreaterThan(0);
		expect(wedge?.path).not.toMatch(/NaN|undefined/);
		expect(wedgeOf(laid, [], 1)).toBeUndefined();
		expect(wedgeOf(laid, gathered, 0)).toBeUndefined();
	});

	it('MA-496: each December and the end are named; on a phone the end alone', () => {
		expect(namedOf(walk, false).map((i) => walk.months[i]?.label)).toEqual(['Dec 2027', 'Dec 2028', 'Jan 2030']);
		expect(namedOf(walk, true)).toEqual([36]);
		expect(namedOf(walkOf(planned), false)).toEqual([]);
	});

	it('MA-496: the island’s plate is over it, clear of the other, and under it once it is let go', () => {
		const plate = { w: 140, h: 46 };
		const isle = { x: 300, top: 120, foot: 260, wide: 140 };
		const up = plateOn(isle, plate, { from: 0, to: 390, floor: 400 }, false);
		expect(up).toMatchObject({ x: 230, y: 68, side: 'up', tip: 70 });
		expect(plateOn(isle, plate, { from: 236, to: 390, floor: 400 }, false).x).toBe(242);
		expect(plateOn(isle, plate, { from: 300, to: 390, floor: 400 }, false).x, 'never out of the picture').toBe(244);
		expect(plateOn({ ...isle, top: 10 }, plate, { from: 0, to: 390, floor: 400 }, false).y).toBe(2);
		expect(plateOn(isle, plate, { from: 0, to: 390, floor: 400 }, true)).toMatchObject({ y: 266, side: 'down' });
		expect(
			plateOn(isle, plate, { from: 0, to: 390, floor: 300 }, true),
			'at its left, not over the walker'
		).toMatchObject({
			x: 88,
			side: 'left',
			tip: 23
		});
	});

	it('MA-496: the peak’s plate covers neither the way back nor the walker', () => {
		const plate = { w: 176, h: 46 };
		const man = { x: 120, y: 420 };
		const wide = { width: 746, phone: false, man };
		expect(plateBy({ x: 260, y: 200 }, plate, wide)).toMatchObject({ x: 68, side: 'left' });
		expect(plateBy({ x: 260, y: 70 }, plate, wide).side, 'under the button').toBe('right');
		expect(plateBy({ x: 260, y: 350 }, plate, wide).side, 'over the walker').toBe('right');
		expect(plateBy({ x: 100, y: 200 }, plate, wide).side, 'out of the picture').toBe('right');
		const phone = plateBy({ x: 60, y: 90 }, plate, { width: 390, phone: true, man });
		expect(phone).toMatchObject({ x: 6, y: 34, side: 'up', tip: 54 });
	});

	it('MA-496: the mist is always the same cut for the same place, and whole at any size', () => {
		expect(bank(0, 10, 120, 200, 26, 3)).toEqual(bank(0, 10, 120, 200, 26, 3));
		for (const m of [bank(0, 0, -4, 0, 18, 1), bank(0, 0, 90, 300, 18, 4), veil(10, 10, 5, 14), veil(20, 400, 5, 20)]) {
			expect(m.w).toBeGreaterThanOrEqual(0);
			expect(m.back + m.front).not.toMatch(/NaN|undefined|Infinity/);
		}
	});
});

describe('MA-496: what an open loan’s record does not say', () => {
	const stats = (...ids: string[]): SheetSection => ({
		kind: 'stats',
		title: '',
		aside: '',
		cols: 2,
		stats: ids.map((id) => ({ id, label: id, text: '', note: '' }))
	});
	it('MA-496: only what is missing is named', () => {
		const open = SAMPLES.balance as unknown as RecordSheet;
		expect(missingOf(open)).toEqual([
			{ id: 'ends', label: 'Ends', say: 'The line gets its end from a payment or a planned payoff' },
			{ id: 'payment', label: 'Next payment', say: 'Add it with Update' }
		]);
		const says = (admin: boolean) => missingOf({ ...open, admin }).at(-1)?.say;
		expect([says(true), says(false)], 'only an admin has Update').toEqual([
			'Add it with Update',
			'An admin can add it'
		]);
		expect(missingOf({ admin: true, sections: [stats('payment')] }).map((m) => m.id)).toEqual(['ends']);
		expect(missingOf({ admin: true, sections: [stats('ends', 'payment')] })).toEqual([]);
	});

	it('MA-496: an end date can be added wherever none is on record, also where the api says so among the figures', () => {
		expect(endField(SAMPLES.balance)).toBe('ends');
		expect(endField(caseOf('nothing_known'))).toBe('ends');
		expect(endField(caseOf('date_alone')), 'one is on record').toBeUndefined();
		expect(endField({ ...SAMPLES.balance, sections: [stats('payment')] })).toBeUndefined();
	});
});
