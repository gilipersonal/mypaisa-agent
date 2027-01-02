import { describe, expect, it } from 'vitest';
import { endless, only, WHOLE } from './cases.ts';
import { monthOf, sayMonth } from './months.ts';
import { heard, told } from './say.ts';
import { Walk, type RangePage } from './walk.svelte.ts';

const walkIn = (page: RangePage = WHOLE) => new Walk(() => page);
const at = (w: Walk) => [w.front?.short, sayMonth(w.month)];
const next = (w: Walk) => {
	const to = w.beside(1);
	return typeof to === 'string' ? to : to?.short;
};
const before = (w: Walk) => {
	const to = w.beside(-1);
	return typeof to === 'string' ? to : to?.short;
};

describe('MA-496: one hand for the paper and the islands', () => {
	it('MA-496: it begins today with the first to end in front', () => {
		const w = walkIn();
		expect(at(w)).toEqual(['Phone plan', 'Nov 2026']);
		expect([next(w), before(w)]).toEqual(['Phone plan', undefined]);
	});

	it('MA-496: Next goes from end to end, and Back the same way home', () => {
		const w = walkIn();
		const seen: unknown[] = [];
		for (let i = 0; i < 6; i++) {
			w.step(1);
			seen.push(at(w));
		}
		expect(seen).toEqual([
			['Phone plan', 'Mar 2027'],
			['Harbour', 'Sep 2027'],
			['Car loan', 'Feb 2029'],
			['Lake View', 'Jan 2030'],
			['Banyan Bank', 'Jul 2030'],
			['Mortgage', 'Oct 2045']
		]);
		expect(next(w)).toBeUndefined();
		for (let i = 0; i < 5; i++) w.step(-1);
		expect(at(w)).toEqual(['Phone plan', 'Mar 2027']);
		expect(before(w)).toBe('today');
		w.step(-1);
		expect(at(w)).toEqual(['Phone plan', 'Nov 2026']);
	});

	it('MA-496: a loan brought to the front takes the walker to its end', () => {
		const w = walkIn();
		w.take('car');
		expect(at(w)).toEqual(['Car loan', 'Feb 2029']);
		expect(w.folded).toContain('car');
	});

	it('MA-496: a hand on the walker brings the next to end, once the last has had its moment', () => {
		const w = walkIn();
		const to = (month: string) => {
			w.walked(monthOf(month));
			return w.front?.short;
		};
		expect(to('2027-02')).toBe('Phone plan');
		expect(to('2027-05')).toBe('Phone plan');
		expect(to('2027-06')).toBe('Harbour');
		expect(to('2028-01')).toBe('Car loan');
		expect(to('2099-01')).toBe('Mortgage');
		expect(sayMonth(w.month)).toBe('Oct 2045');
		expect(to('2020-01')).toBe('Phone plan');
		expect(w.n).toBe(0);
	});

	it('MA-496: between two months the walker is where the hand is, and the words are of the nearest', () => {
		const w = walkIn();
		w.walked(w.today + 3.4);
		expect(w.at - w.today).toBeCloseTo(3.4);
		expect(w.n).toBe(3);
	});

	it('MA-496: near to one, the walker waits, and only the loans go by', () => {
		const w = walkIn();
		w.comeNear('bnpl_1');
		expect([w.lifted, next(w), before(w)]).toEqual(['bnpl_1', 'Harbour', undefined]);
		w.step(1);
		expect(at(w)).toEqual(['Harbour', 'Nov 2026']);
		w.walked(w.today + 40);
		expect(w.front?.short).toBe('Harbour');
		w.away();
		expect(w.lifted).toBeNull();
	});

	it('MA-496: one already paid off at that month is seen as it is today', () => {
		const w = walkIn();
		w.take('car');
		w.comeNear('bnpl_1');
		expect(at(w)).toEqual(['Phone plan', 'Nov 2026']);
	});

	it('MA-496: from a loan brought forward with its end still to come, Next goes to that end', () => {
		const w = walkIn();
		w.comeNear('personal_loan_1');
		w.away();
		expect(next(w)).toBe(w.front?.short);
	});

	it('MA-496: one with no end can be in front, and has no mountain to stand as', () => {
		const w = walkIn(only((d) => d.id === 'car', endless));
		expect(w.last).toBeUndefined();
		w.comeNear('car');
		expect([w.lifted, next(w), before(w)]).toEqual([null, undefined, undefined]);
		w.take('car');
		expect(w.n).toBe(0);
	});

	it('MA-496: with nothing owed there is nobody in front, and nothing to step to', () => {
		const w = walkIn(only(() => false));
		w.step(1);
		w.comeNear('car');
		w.walked(w.today + 5);
		expect([w.front, w.near, w.beside(1), w.n]).toEqual([undefined, false, undefined, 0]);
	});

	it('MA-502 R1-f705 QA-s3: a kind the search brings is its loans alone, the card and the paid off among them, until one that is not', () => {
		const w = walkIn();
		const cars = { what: 'car_loan', name: 'Car loans', each: 'car loan', ids: ['home_loan_1', 'mortgage', 'card'] };
		w.take('car');
		w.gather(cars);
		expect(w.shown.map((l) => l.id).sort()).toEqual(['home_loan_1', 'mortgage']);
		expect([w.n, w.near, cars.ids.includes(w.front?.id ?? '')]).toEqual([0, false, true]);
		// the arrows go along these, and the paper under them is all that is owed
		const met = new Set<string | undefined>();
		for (let i = 0; i < 9; i++) {
			w.step(1);
			met.add(w.front?.id);
		}
		expect([...met].every((id) => cars.ids.includes(id ?? ''))).toBe(true);
		expect(w.loans.length).toBeGreaterThan(w.shown.length);
		w.apart();
		expect([w.together, w.shown.length]).toEqual([undefined, w.loans.length]);
		w.gather(cars);
		w.take('car');
		expect([w.together, w.front?.id]).toEqual([undefined, 'car']);
		// a kind with no island leaves every one where it is
		w.gather({ ...cars, what: 'credit_card', ids: ['card'] });
		expect(w.shown).toHaveLength(w.loans.length);
	});

	it('MA-502 R1-f705: another view lets go of those brought together that are not in it', () => {
		let page = $state.raw(WHOLE);
		const w = new Walk(() => page);
		w.gather({ what: 'x', name: 'Two', each: 'one', ids: ['mortgage', 'car'] });
		page = only((d) => d.id !== 'mortgage');
		w.settle();
		expect(w.together?.ids).toEqual(['car']);
		page = only((d) => d.id === 'card');
		w.settle();
		expect(w.together).toBeUndefined();
	});

	it('MA-496: another view keeps what it has still, and drops what it has not', () => {
		let page = $state.raw(WHOLE);
		const w = new Walk(() => page);
		w.take('mortgage');
		page = only((d) => d.id !== 'mortgage');
		w.settle();
		expect(w.front?.short).toBe('Phone plan');
		expect(w.month).toBeLessThanOrEqual(w.t.at(-1) ?? 0);
	});
});

describe('MA-496: what is said as he walks', () => {
	it('MA-496: what is left, what ended, and what that frees', () => {
		const w = walkIn();
		expect(told(w, w.today, false)).toBe('Today, £319,303 owed.');
		expect(heard(w, monthOf('2027-03'), false)).toBe(
			'Mar 2027: Phone plan is paid off. £313,670 left. It frees £125 a month.'
		);
		expect(heard(w, monthOf('2045-10'), false)).toBe(
			'Oct 2045: The mortgage is paid off. Debt-free. It frees £1,456 a month.'
		);
	});

	it('MA-496: with amounts hidden no figure is said', () => {
		const w = walkIn();
		for (const m of w.t) expect(heard(w, m, true)).not.toMatch(/[£₹]\s?\d/);
	});
});
