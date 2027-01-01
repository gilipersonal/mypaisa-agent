/** Hide amounts on Debts (MA-496): what is drawn, in the form the api gives a viewer who may not see amounts
 * (`UNDRAWN` in the backend's `services/masking.py`; the two are held equal by `backend/tests/golden/debt-drawn/hidden.json`).
 * Two lengths of one scale give an amount away as surely as a figure does, so every length goes and every amount is 0; the
 * dates, the counts and what ends when stay. The order of the list stays too, since a debt's shade and island come from it:
 * whoever lists them asks `inOrder`, which then never goes by size. */
import type {
	CardDraw,
	DebtDrawn,
	DebtEnd,
	DebtOnPage,
	DebtsDrawn,
	DebtType,
	LoanDraw,
	LoanMonth,
	LoanPay,
	LoanYear,
	MonthEnds
} from '#lib/wealth/debt-drawn.ts';
import type { Bit } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { DebtPicWhat } from '#lib/wealth/what.ts';

const none = (fig: Fig): Fig => ({ ...fig, amount: '0' });
const words = (say: readonly Bit[]): Bit[] => say.map((b) => (b.fig ? { ...b, fig: none(b.fig) } : b));

function hideEnd(end: DebtEnd): DebtEnd {
	return {
		...end,
		say: words(end.say),
		...(end.lump && { lump: none(end.lump) }),
		...(end.frees && { frees: none(end.frees) })
	};
}

function hideOne(debt: DebtOnPage): DebtOnPage {
	// what was borrowed, its part of the whole and what it fell to each month: all of them lengths
	const { was: _was, pct: _pct, lefts: _lefts, ...rest } = debt;
	return {
		...rest,
		now: none(debt.now),
		size: 0,
		end: hideEnd(debt.end),
		...(debt.after && { after: none(debt.after) }),
		...(debt.pay && {
			pay: { ...debt.pay, fig: none(debt.pay.fig), ...(debt.pay.own && { own: none(debt.pay.own) }) }
		})
	};
}

const hideEnds = (ends: MonthEnds): MonthEnds => ({
	...ends,
	...(ends.frees && { frees: none(ends.frees) }),
	...(ends.lump && { lump: none(ends.lump) })
});

/** The search's types come by how much each is; hidden, in one order whatever that is. */
const TYPES: readonly DebtPicWhat[] = [
	'mortgage',
	'home_loan',
	'home_loan_building',
	'car_loan',
	'personal_loan',
	'bnpl',
	'credit_card',
	'other_loan'
];
const hideTypes = (types: readonly DebtType[]): DebtType[] =>
	types
		.map((type) => ({ ...type, fig: none(type.fig) }))
		.toSorted((a, b) => TYPES.indexOf(a.what) - TYPES.indexOf(b.what));

/** The page's drawing with nothing in it that says how much. */
export function hidePage(drawn: DebtsDrawn): DebtsDrawn {
	const { rail: _rail, months: _months, ...rest } = drawn;
	return {
		...rest,
		debts: drawn.debts.map(hideOne),
		...(drawn.ends && { ends: drawn.ends.map(hideEnds) }),
		...(drawn.types && { types: hideTypes(drawn.types) })
	};
}

const hideYear = (year: LoanYear): LoanYear => ({
	...year,
	paid: none(year.paid),
	off: none(year.off),
	left: none(year.left),
	offY: 0,
	leftY: 0,
	...(year.interest && { interest: none(year.interest) }),
	...(year.interestY !== undefined && { interestY: 0 }),
	...(year.over && { over: none(year.over) })
});

const PAY_FIGS = ['off', 'interest', 'over'] as const;

/** What a payment is made of: that it has those parts is said, and never how large one is beside another. */
function hidePay({ fig, ...parts }: LoanPay): LoanPay {
	const out: LoanPay = { fig: none(fig) };
	for (const name of PAY_FIGS) {
		const part = parts[name];
		if (part) out[name] = none(part);
	}
	return out;
}

const MONTH_FIGS = ['below', 'paid', 'interest', 'off', 'interestLeft', 'still'] as const;

function hideMonth(month: LoanMonth): LoanMonth {
	const { cut: _cut, planY: _planY, ...rest } = month;
	const out: LoanMonth = { ...rest, left: none(month.left), leftY: 0 };
	for (const name of MONTH_FIGS) {
		const fig = month[name];
		if (fig) out[name] = none(fig);
	}
	if (month.pay) out.pay = hidePay(month.pay);
	return out;
}

function hideLoan(draw: LoanDraw): LoanDraw {
	// how much one course is of the whole says how much the whole is
	const { course: _course, ...rest } = draw;
	return {
		...rest,
		top: none(draw.top),
		leftY: 0,
		...(draw.off && { off: none(draw.off) }),
		...(draw.undrawn && { undrawn: none(draw.undrawn) }),
		...(draw.soFar && {
			soFar: { ...draw.soFar, paid: none(draw.soFar.paid), interest: none(draw.soFar.interest) }
		}),
		...(draw.all && { all: none(draw.all) }),
		...(draw.years && { years: draw.years.map(hideYear) }),
		...(draw.months && { months: draw.months.map(hideMonth) }),
		...(draw.reads && { reads: draw.reads.map((read) => ({ ...read, left: none(read.left), leftY: 0 })) })
	};
}

function hideCard(draw: CardDraw): CardDraw {
	const out: CardDraw = { ...draw, say: words(draw.say) };
	if (draw.statement) {
		const { minY: _minY, leftY: _leftY, ...rest } = draw.statement;
		out.statement = {
			...rest,
			fig: none(rest.fig),
			...(rest.minimum && { minimum: none(rest.minimum) }),
			...(rest.left && { left: none(rest.left) })
		};
	}
	return out;
}

/** One debt's drawing, the same way. */
export function hideDebt(drawn: DebtDrawn): DebtDrawn {
	return {
		...drawn,
		end: hideEnd(drawn.end),
		draw: drawn.draw.kind === 'loan' ? hideLoan(drawn.draw) : hideCard(drawn.draw)
	};
}
