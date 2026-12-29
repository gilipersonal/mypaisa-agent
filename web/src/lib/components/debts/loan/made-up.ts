/** For the tests only (MA-496): a car loan whose past is not on record, so that its way starts today. No sample has one.
 * Four payments of £250 against £960 left, its figures made up and added up by hand. */
import type { LoanDraw, LoanMonth } from '#lib/wealth/debt-drawn.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { SAMPLES } from '../samples/samples.ts';
import type { DrawnSheet } from './picture.ts';

const gbp = (amount: string): Fig => ({ amount, currency: 'GBP' });

const month = (at: string, label: string, n: number, left: string, leftY: number, paid: string): LoanMonth => ({
	month: at,
	label,
	n,
	left: gbp(left),
	leftY,
	paid: gbp(paid)
});

/** `terms`: whether its rate is on record, so that a payment is known to be part loan, part interest. */
export function carLoan(terms = true): DrawnSheet & { drawn: { draw: LoanDraw } } {
	const months = [
		month('2027-01', 'Jan 2027', 1, '726', 0.7563, '250'),
		month('2027-02', 'Feb 2027', 2, '488', 0.5083, '500'),
		month('2027-03', 'Mar 2027', 3, '246', 0.2563, '750'),
		month('2027-04', 'Apr 2027', 4, '0', 0, '1000')
	];
	const split = [
		['16', '234', '24', '750'],
		['28', '472', '12', '500'],
		['36', '714', '4', '250'],
		['40', '960', '0', '0']
	] as const;
	const cuts = [
		{ off: 0.234, interest: 0.016, interestLeft: 0.024, left: 0.726 },
		{ off: 0.472, interest: 0.028, interestLeft: 0.012, left: 0.488 },
		{ off: 0.714, interest: 0.036, interestLeft: 0.004, left: 0.246 },
		{ off: 0.96, interest: 0.04, interestLeft: 0, left: 0 }
	];
	const base = SAMPLES.mortgage;
	const draw: LoanDraw = {
		kind: 'loan',
		way: 'repays',
		top: gbp('960'),
		topIs: 'today',
		leftY: 1,
		toCome: 4,
		toGo: 4,
		since: 'today',
		all: gbp('1000'),
		months: months.map((m, i) => {
			const [interest, off, interestLeft, still] = split[i] ?? split[0];
			return terms
				? {
						...m,
						interest: gbp(interest),
						off: gbp(off),
						interestLeft: gbp(interestLeft),
						still: gbp(still),
						...(cuts[i] && { cut: cuts[i] })
					}
				: m;
		})
	};
	const { on: _on, ...drawn } = base.drawn;
	return {
		...base,
		title: 'Car loan · Fern',
		over: 'Car loan · UK · Mashu’s',
		sub: 'ends Apr 2027',
		value: gbp('960'),
		chips: [],
		sections: base.sections.filter((s) => s.kind === 'files'),
		drawn: {
			...drawn,
			kind: 'car_loan',
			tone: 'c4',
			title: 'Car loan',
			end: {
				how: 'payments',
				month: '2027-04',
				label: 'Apr 2027',
				say: [{ text: 'Its last payment is in Apr 2027.' }]
			},
			draw
		}
	};
}

/** A view of a picture 1000 px wide whose ground is at 400 and whose top is at 100. */
export function viewOf(way: { first: number; last: number; t: readonly number[]; v: readonly number[] }) {
	const x = (m: number) => ((m - way.first) / (way.last - way.first)) * 1000;
	return {
		width: 1000,
		height: 460,
		ground: 400,
		x,
		y: (m: number) => 400 - 300 * (way.v[way.t.indexOf(m)] ?? 0),
		foot: () => null
	};
}
