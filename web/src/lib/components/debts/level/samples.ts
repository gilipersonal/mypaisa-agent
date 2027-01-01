/** Three made-up documents of loans the kit's samples have none of (MA-496): one that stays level with no payment on
 * record, one that is cleared, and one that is cleared and whose past is known. For tests and for looking at the pages;
 * nothing that ships imports it. */
import type { DebtDrawn, LoanDraw, LoanYear } from '#lib/wealth/debt-drawn.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';

type Sample = RecordSheet & { drawn: DebtDrawn & { draw: LoanDraw } };

const gbp = (amount: string) => ({ amount, currency: 'GBP' }) as const;

const once: SheetSection = {
	kind: 'single',
	title: 'One balance on record',
	text: 'A line needs two. The chart starts with the next statement.'
};
const files: SheetSection = {
	kind: 'files',
	title: 'Files',
	aside: 'none yet',
	empty: 'No files yet. A loan statement sent in the chat is kept with this record, and opens from here.',
	rows: []
};

export const PLANNED: Sample = {
	id: 'personal_loan_9',
	kind: 'debt',
	admin: true,
	title: 'Personal loan · Heron',
	over: 'Personal loan · UK · Mashu’s',
	sub: 'Ends Sep 2027',
	ask: 'Ask about Personal loan · Heron',
	update: 'Update Personal loan · Heron',
	value: gbp('4200'),
	alt: { amount: '462760', currency: 'INR' },
	valueNote: 'left to pay',
	line: '£4,200 left to pay.',
	chips: [{ icon: 'calendar', text: 'Ends Sep 2027', tone: 'neutral' }],
	sections: [
		once,
		{
			kind: 'stats',
			title: 'The loan',
			aside: '',
			cols: 3,
			stats: [{ id: 'ends', label: 'Ends', text: 'Sep 2027', note: 'the planned payoff' }]
		},
		{
			kind: 'events',
			title: 'Events',
			aside: '1 event',
			rows: [
				{
					id: 'payoff',
					icon: 'calendar-range',
					title: 'Planned payoff · Sep 2027',
					note: 'what is left is cleared then',
					text: 'to come'
				}
			]
		},
		files
	],
	drawn: {
		today: '2026-12-02',
		kind: 'personal_loan',
		what: 'personal_loan',
		where: 'GB',
		title: 'Personal loan',
		by: 'Heron',
		tone: 'c3',
		who: 'Mashu’s',
		end: {
			how: 'payoff',
			month: '2027-09',
			label: 'Sep 2027',
			lump: gbp('4200'),
			say: [{ text: 'No payment on record. What is left is cleared in Sep 2027, the planned payoff.' }]
		},
		draw: {
			kind: 'loan',
			way: 'level',
			top: gbp('4200'),
			topIs: 'today',
			leftY: 1,
			toCome: 0,
			toGo: 9,
			marks: [{ id: 'payoff', day: '2027-09' }]
		}
	}
};

export const CLEARED: Sample = {
	id: 'car_loan_9',
	kind: 'debt',
	admin: true,
	title: 'Car loan · Swift Motors',
	over: 'Car loan · UK · Akash’s',
	sub: 'Cleared',
	ask: 'Ask about Car loan · Swift Motors',
	update: 'Update Car loan · Swift Motors',
	value: gbp('0'),
	alt: { amount: '0', currency: 'INR' },
	valueNote: 'left to pay',
	line: 'Nothing left to pay.',
	chips: [{ text: 'Cleared', tone: 'add' }],
	sections: [files],
	drawn: {
		today: '2026-12-02',
		kind: 'car_loan',
		what: 'car_loan',
		where: 'GB',
		title: 'Car loan',
		by: 'Swift Motors',
		tone: 'c4',
		who: 'Akash’s',
		end: { how: 'clear', say: [{ text: 'Nothing is left to pay on it.' }] },
		draw: { kind: 'loan', way: 'clear', top: gbp('0'), topIs: 'today', leftY: 0, toCome: 0 }
	}
};

const year = (at: number, payments: number, paid: string, interest: string, off: string, left: string): LoanYear => ({
	year: at,
	payments,
	made: payments,
	paid: gbp(paid),
	interest: gbp(interest),
	off: gbp(off),
	left: gbp(left),
	interestY: Number(interest) / 9600,
	offY: Number(off) / 9600,
	leftY: Number(left) / 9600
});

/** The same, with what it was and how it came down. */
export const WALKED: Sample = {
	...CLEARED,
	drawn: {
		...CLEARED.drawn,
		draw: {
			kind: 'loan',
			way: 'clear',
			top: gbp('9600'),
			topIs: 'borrowed',
			leftY: 0,
			off: gbp('9600'),
			toCome: 0,
			years: [
				year(2023, 12, '2844', '444', '2400', '7200'),
				year(2024, 12, '2844', '324', '2520', '4680'),
				year(2025, 12, '2844', '195', '2649', '2031'),
				year(2026, 9, '2085', '54', '2031', '0')
			]
		}
	}
};
