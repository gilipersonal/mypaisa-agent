/** The Debts page and one loan's sheet from the stub household (MA-214; board Web v4 · Assets and debts 1a, item b):
 * the loans and the card with how much of each is repaid, what is coming up, and beside them what we owe and how it
 * runs off; a loan's sheet is its balance against its plan, its terms, interest against principal by year, the
 * prepayment what-ifs, its events and files. Every figure is worked out from the figure set's terms by the schedules in
 * `loans.ts`, as the engine would; the words are the board's. The api's debts read replaces this. */
import { formatMoney } from '#lib/formatting/money.ts';
import { auditLine } from '#lib/wealth/edit.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type {
	History,
	HistoryRow,
	BarYear,
	ChartPart,
	DatedRow,
	DebtsPage,
	GroupRest,
	LineChart,
	ListGroup,
	ListRow,
	OweRow,
	PartLine,
	PartList,
	PartTone,
	PartsChart,
	RecChip,
	RecordSheet,
	RunoffChart,
	RunoffMonth,
	SheetSection,
	Stat
} from '#lib/wealth/records.ts';
import { dot, points, xTicks, yTicks, type Axis } from './charts.ts';
import { dayLabel, dayParts } from './dates.ts';
import { firstRows } from './folds.ts';
import { historyOf, historyRow } from './history.ts';
import { linkedIds, type StubDebt, type StubHousehold, type StubRecordCorrection } from './household.ts';
import { addMonths, monthsFrom, paymentFor, repays, schedule, type Payment } from './loans.ts';
import {
	COUNTRY_WORD,
	besideFig,
	count,
	fig,
	inHead,
	isAdmin,
	kindWord,
	knownView,
	lockLine,
	leadOf,
	listWords,
	nameOf,
	viewWords
} from './record-parts.ts';
import { jointShare, shareNoun, shareWord, viewOwner, viewShare, whoseSplit } from './assets.ts';
import { altOf, at, figureLines, ofWords, partSwitch, shareTextOf, toneAt, viewLink, type Split } from './parts.ts';
import { MONEY_WORDS } from './rates.ts';
import { figureIn, memberShares, owedIn, shareOut } from './display.ts';
import { exactOf } from './exact.ts';
import { HOUSEHOLD, toGbp, weight, type View } from './sums.ts';
import { beforeFiles, keyDetails } from './key-details.ts';

/** When a loan's fixed rate ends, as its terms say it (the mortgage's "fixed to 30 Jun 2028"). */
const FIXED_UNTIL: Record<string, string> = { mortgage: '2028-06-30' };
/** What a loan is called inside a sentence. */
const SHORT: Record<string, string> = { mortgage: 'mortgage', car: 'car loan', hdfc: 'HDFC' };
const OWN_SHORT: Record<string, string> = { mortgage: 'mortgage', car: 'car loan', hdfc: 'HDFC loan' };
const NUMBER = [
	'no',
	'one',
	'two',
	'three',
	'four',
	'five',
	'six',
	'seven',
	'eight',
	'nine',
	'ten',
	'eleven',
	'twelve'
];
const MONTH_LONG = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];
/** "December", the month of an ISO day. */
const monthName = (day: string) => MONTH_LONG[Number(day.slice(5, 7)) - 1] ?? '';
/** What a loan is called inside a sentence: "mortgage", "HDFC", or its name. */
const shortOf = (d: StubDebt) => SHORT[d.id] ?? nameOf(d);
/** A member's percentage of a record. */
const pcOf = (d: StubDebt, member: string) => d.owners.find(([id]) => id === member)?.[1] ?? 0;

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
/** `shareOut` of floats: whole numbers that add up to `whole`. */
const shares = (parts: readonly number[], whole: number, currency: DisplayCurrency): number[] =>
	shareOut(parts.map(exactOf), BigInt(whole), currency).map(Number);
const rate = (r: number) => `${String(Number((r * 100).toFixed(2)))}%`;
const money = (n: number, ccy: StubDebt['ccy']) => formatMoney(String(Math.round(n)), ccy, { whole: true });
/** "December 2026": the heading a long list puts its rows under (MA-465). */
const monthOf = (day: string) => `${monthName(day)} ${day.slice(0, 4)}`;
const monthYear = (day: string) => `${dayParts(day).month} ${day.slice(0, 4)}`;
const ordinal = (n: number) =>
	`${String(n)}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

const isLoan = (d: StubDebt) => d.kind !== 'credit_card';

/** MA-446: past this many debts, a member's line in the chart counts their own. */
const NAMED_LOANS = 3;

/** A kind of debt in the chart (MA-446): its name in a month's reading, its words beside a loan's name in its panel and
 * in the chart's foot, and its colour. Each loan is its own part, coloured by its kind. */
interface LoanKind {
	name: string;
	words: string;
	listed: string;
	tone: PartTone;
}

/** The kinds of debt in the catalogue, in the chart's order (the board's legend). */
const LOAN_KINDS: Readonly<Record<string, LoanKind>> = {
	mortgage: { name: 'Mortgage', words: 'mortgage', listed: 'mortgage', tone: 'c2' },
	home_loan: { name: 'Home loans', words: 'home loans', listed: 'home loans', tone: 'c5' },
	car_loan: { name: 'Car loans', words: 'car loans', listed: 'car loans', tone: 'c4' },
	personal_loan: { name: 'Personal loans', words: 'personal loans', listed: 'personal loans', tone: 'c3' },
	bnpl: { name: 'Buy now, pay later', words: 'buy now, pay later', listed: 'buy now pay later', tone: 'c1' },
	credit_card: { name: 'Cards', words: 'cards', listed: 'cards', tone: 'owed' }
};

/** The kind of a debt in the chart; a kind the chart has no colour for is a fault, never a guess. */
function loanKind(d: StubDebt): LoanKind {
	const found = LOAN_KINDS[d.kind];
	if (!found) throw new Error(`the chart has no colour for the kind of debt ${d.kind}`);
	return found;
}

/** Up to twelve debts the page lists them under their kinds, none folded away (MA-381, board Web v5 · Lists 1a). */
export const DEBT_FEW = 12;

const DEBT_KINDS = {
	loans: { name: 'Loans', noun: { one: 'loan', many: 'loans' } },
	cards: { name: 'Cards', noun: { one: 'card', many: 'cards' } }
} as const;

/** One plain line for a kind of debt: how many are joint and how many in India. */
export function debtLine(items: readonly StubDebt[]): string {
	const n = items.length;
	const joint = items.filter((d) => d.owners.length > 1).length;
	const india = items.filter((d) => d.country === 'IN').length;
	const parts = [
		joint === 0 ? '' : joint === n ? (n === 1 ? 'Joint' : 'All joint') : `${String(joint)} joint`,
		india === 0 ? '' : india === n ? (n === 1 ? 'In India' : 'All in India') : `${String(india)} in India`
	].filter(Boolean);
	return parts.join(' · ') || (n === 1 ? 'In the UK' : 'All in the UK');
}

/** A kind of debt as the page's group: its count, total, share of what is owed and its line; opened, its first rows
 * and the rest in one line, whose total keeps the shown rows and the rest adding up to the kind's. */
function debtGroup(
	id: keyof typeof DEBT_KINDS,
	items: readonly StubDebt[],
	rows: ListRow[],
	shown: (d: StubDebt) => number,
	gbp: (d: StubDebt) => number,
	allGbp: number,
	kindTotal: number,
	head: DisplayCurrency
): ListGroup {
	const k = DEBT_KINDS[id];
	const first = firstRows(items.length);
	const restAfter = (on: readonly StubDebt[]): GroupRest | undefined => {
		const left = items.length - on.length;
		if (left <= 0) return undefined;
		return {
			label: `The other ${String(left)} ${left === 1 ? k.noun.one : k.noun.many}`,
			total: fig(Math.max(0, kindTotal - Math.round(sum(on.map(shown)))), head)
		};
	};
	const rest = restAfter(items.slice(0, first));
	/** The line a row past the first ones leaves when it is chosen and shown after them. */
	const restIf = (at: number): GroupRest | undefined => {
		const d = items[at];
		return d && at >= first ? restAfter([...items.slice(0, first), d]) : undefined;
	};
	const share = allGbp === 0 ? 0 : sum(items.map(gbp)) / allGbp;
	const tenths = Math.round(share * 1000) / 10;
	return {
		id,
		label: `${k.name} · ${String(items.length)}`,
		name: k.name,
		noun: { ...k.noun },
		tone: 'owed',
		total: fig(kindTotal, head),
		count: items.length,
		share,
		shareText: share > 0 && tenths === 0 ? 'under 0.1%' : `${tenths.toFixed(1)}%`,
		line: debtLine(items),
		rows: rows.map((r, at) => {
			const ifChosen = restIf(at);
			return ifChosen ? { ...r, restIf: ifChosen } : r;
		}),
		...(rest ? { rest } : {}),
		...(rest ? { all: { label: `Show all ${String(items.length)} ${k.noun.many}`, href: `/debts/kind/${id}` } } : {})
	};
}

/** A loan's payment in a month: its own, or its new payment from the month it changes (MA-380: the car finance's). */
export function paymentIn(d: StubDebt, month: string): number {
	const change = d.payment_change;
	return change && month >= change.from ? change.amount : (d.payment ?? 0);
}

/** A loan worked out from its terms: its history as paid, what is left from today, and its original plan. A loan whose
 * payment repays it runs off by its schedule (to its end date at the latest); one that pays its interest only (a
 * pre-EMI) or has no payment of record is held at its balance and cleared on its planned payoff (MA-380, as the future
 * plans run it); with neither it has no end on record, `open`. */
export function loanOf(h: StubHousehold, d: StubDebt) {
	const made = d.payments_made ?? 0;
	const dated = d.first_payment !== undefined;
	const first = (d.first_payment ?? h.today).slice(0, 7);
	const extra = new Map<string, number>(); // two in one month are added up (MA-496)
	for (const [day, amount] of d.overpaid ?? []) extra.set(day.slice(0, 7), (extra.get(day.slice(0, 7)) ?? 0) + amount);
	const r = d.rate ?? 0;
	const payment = d.payment ?? 0;
	// The first payment still to come: after those made, or this month's unless its day has gone.
	const thisMonth = h.today.slice(0, 7);
	const next = dated
		? addMonths(first, made)
		: (d.payment_day ?? 1) < Number(h.today.slice(8, 10))
			? addMonths(thisMonth, 1)
			: thisMonth;
	const pay = (month: string) => paymentIn(d, month);
	const amortises = repays(d.balance, r, pay(next));
	const endMonth = d.ends?.slice(0, 7);
	const payoff = d.planned_payoff?.slice(0, 7);
	const clearBy = amortises ? endMonth : payoff !== undefined && payoff < next ? next : payoff;
	const open = !amortises && clearBy === undefined;
	const left =
		open || d.balance <= 0
			? []
			: schedule(
					d.balance,
					r,
					amortises ? pay : (m) => (m === clearBy ? 0 : (d.balance * r) / 12),
					next,
					new Map(),
					clearBy
				);
	const asPaid =
		dated && d.principal !== undefined ? schedule(d.principal, r, payment, first, extra).slice(0, made) : [];
	const plan =
		dated && d.principal !== undefined && repays(d.principal, r, payment)
			? schedule(d.principal, r, payment, first)
			: [...asPaid, ...left];
	const interestLeft = sum(left.map((p) => p.interest));
	return {
		first,
		next,
		asPaid,
		left,
		plan,
		open,
		interestLeft,
		interestPaid: sum(asPaid.map((p) => p.interest)),
		lastMonth: left.at(-1)?.month ?? next,
		planBalance: plan[made - 1]?.balance ?? d.balance,
		ahead: plan.length - (made + left.length)
	};
}

function endDay(d: StubDebt, month: string): string {
	return `${month}-${String(d.payment_day ?? 1).padStart(2, '0')}`;
}

/* ---------- what is over, what has gone, and what is only taken (MA-496; `wealth/debts.py`) ---------- */

/** Whether a day, or a month, is over: the 5th on the 6th, October in November (`has_gone`). */
const hasGone = (today: string, day: string): boolean => day < today.slice(0, day.length);

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
const uncapital = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** How a loan with nothing left is said: "Paid off Oct 2026", the month of its last payment on record where its payments
 * lead to nothing by its terms, else "Paid off" alone (`over_of`; the stub closes no debt). */
function overOf(h: StubHousehold, d: StubDebt): { word: string; month?: string; text: string } | undefined {
	if (!isLoan(d) || d.balance > 0) return undefined;
	const word = 'Paid off';
	const last = loanOf(h, d).asPaid.at(-1);
	if (d.rate === undefined || !last || last.balance > 1) return { word, text: word };
	const month = monthYear(`${last.month}-01`);
	return { word, month, text: `${word} ${month}` };
}

/** Whether the month a loan was to be paid off in is over with money still owed on it (`payoff_gone`). */
const payoffGone = (today: string, d: StubDebt): boolean =>
	d.planned_payoff !== undefined && hasGone(today, d.planned_payoff.slice(0, 7)) && d.balance > 0;

/** Whether a loan's last month is only taken, its planned payoff having come before it with money still owed
 * (`taken`). */
const isTaken = (h: StubHousehold, d: StubDebt): boolean =>
	clearedAtPayoff(h, d) && (d.planned_payoff ?? '').slice(0, 7) < loanOf(h, d).lastMonth;

/** The end a loan's words give: paid off, its planned payoff or its end date, each said as gone once it is; '' where
 * none is on record (`ends_words`). */
function endsWords(h: StubHousehold, d: StubDebt): string {
	const over = overOf(h, d);
	if (over) return uncapital(over.text);
	if (d.planned_payoff && clearedAtPayoff(h, d))
		return `${payoffGone(h.today, d) ? 'was to be' : 'to be'} paid off ${monthYear(d.planned_payoff)}`;
	return d.ends ? `${hasGone(h.today, d.ends) ? 'was to end' : 'ends'} ${monthYear(d.ends)}` : '';
}

/** A card's last statement while any of it is still to pay and its day has not gone (`bill_to_pay`); this household has no
 * dated payment. */
function billToPay(today: string, d: StubDebt): { due: string; left: number } | undefined {
	const s = d.statement;
	if (!s || hasGone(today, s.due)) return undefined;
	const left = Math.min(s.balance, d.balance);
	return left > 0 ? { due: s.due, left } : undefined;
}

type NextStatement = NonNullable<StubDebt['next_statement']>;

/** A card's next statement, once and until it is in: one that is in is the last statement (`next_statement`). */
function nextStatement(d: StubDebt): NextStatement | undefined {
	const [next, last] = [d.next_statement, d.statement?.date];
	return next && !(last !== undefined && last >= next.date) ? next : undefined;
}

/** From its own day on, a statement that is not on record is not in yet (`not_in_yet`). */
const notInYet = (today: string, next: NextStatement): boolean => next.date <= today;

/** "next statement Tue 1 Dec", or "Tue 1 Dec statement not in yet"; '' with none (`next_said`). */
function nextSaid(today: string, d: StubDebt): string {
	const next = nextStatement(d);
	if (!next) return '';
	const day = dayLabel(next.date);
	return notInYet(today, next) ? `${day} statement not in yet` : `next statement ${day}`;
}

const dueSaid = (today: string, next: NextStatement): string =>
	`${hasGone(today, next.due) ? 'was due' : 'due'} ${dayLabel(next.due)}`;

/** Whether a card's last statement was paid in full. Only one that asked for something can be (`paid_in_full`). */
const paidInFull = (d: StubDebt): boolean => (d.statement?.balance ?? 0) > 0 && d.balance <= 0;

/** What is owed on a card in a few words, against its statement where it has one (`card_owes`). */
function cardOwes(d: StubDebt): string {
	if (d.balance < 0) return `${money(-d.balance, d.ccy)} in credit`;
	if (d.balance === 0) return paidInFull(d) ? 'paid in full' : 'nothing owed';
	const owed = money(d.balance, d.ccy);
	if (!d.statement) return `${owed} owed, no statement on record`;
	return owed === money(d.statement.balance, d.ccy) ? `${owed} on the statement` : `${owed} owed`;
}

/** A card's last statement and what became of it, in a sentence (`card_text`); this household has no dated payment. */
function cardText(d: StubDebt): string {
	const s = d.statement;
	if (!s)
		return d.balance <= 0
			? 'No statement is on record.'
			: `${money(d.balance, d.ccy)} is owed, and no statement is on record.`;
	const whose = s.date ? `The ${dayLabel(s.date)} statement’s` : 'The last statement’s';
	if (d.balance > 0) {
		const [owed, asked] = [money(d.balance, d.ccy), money(s.balance, d.ccy)];
		return owed === asked ? `${owed} is on the statement.` : `${owed} is owed. ${whose} balance was ${asked}.`;
	}
	if (s.balance <= 0) return `${whose} balance was nothing.`;
	const was = `${whose} ${money(s.balance, d.ccy)} was paid in full`;
	if (d.balance < 0) return `${money(-d.balance, d.ccy)} is in credit, and ${uncapital(was)}.`;
	return `${was}, so nothing is owed and no interest is charged.`;
}

/** What a card's next statement will ask, said while its bill is still to pay. */
const ASKS = '; MyPaisa asks then';

/** A card's next statement among its events (`next_row`). */
function nextRow(today: string, next: NextStatement): DatedRow {
	const late = notInYet(today, next);
	return {
		id: 'next',
		icon: 'calendar-clock',
		title: `Next statement · ${dayLabel(next.date)}`,
		note: `${dueSaid(today, next)}${hasGone(today, next.due) ? '' : ASKS}`,
		...(late ? {} : { chip: { tone: 'info' as const, text: 'Next' } }),
		text: late ? 'not in yet' : 'to come'
	};
}

/* ---------- the page ---------- */

function noteOf(h: StubHousehold, d: StubDebt, view: View): string {
	const w = weight(d.owners, view);
	const joint = d.owners.length > 1;
	const who =
		view === HOUSEHOLD
			? joint
				? 'Joint'
				: (h.member(d.owners[0]?.[0] ?? '')?.name ?? '')
			: joint
				? viewShare(h, view, d.owners)
				: '';
	if (!isLoan(d)) {
		const line = capital([who, cardOwes(d)].filter(Boolean).join(' · '));
		return [line, nextSaid(h.today, d)].filter(Boolean).join(' · ');
	}
	const pay =
		d.payment === undefined || d.balance <= 0 ? '' : `${money(paymentIn(d, h.today.slice(0, 7)) * w, d.ccy)} a month`;
	return [who, pay, endsWords(h, d)].filter(Boolean).join(' · ');
}

function rowOf(h: StubHousehold, d: StubDebt, view: View, head: DisplayCurrency): ListRow {
	const w = weight(d.owners, view);
	const beside = besideFig(d.balance * w, d.ccy, head, h.rates);
	const share = d.principal ? 1 - d.balance / d.principal : undefined;
	return {
		id: d.id,
		href: `/debts/${d.id}`,
		lead: leadOf(d.id, d.name),
		name: nameOf(d),
		note: noteOf(h, d, view),
		fig: fig(d.balance * w, d.ccy),
		...(beside ? { alt: beside } : {}),
		...(share !== undefined ? { repaid: { share, text: `${String(Math.round(share * 100))}% repaid` } } : {})
	};
}

function comingUp(h: StubHousehold, view: View): DatedRow[] {
	// Each row with its day, soonest first; a bill after a payment on the same day.
	const rows: { day: string; row: DatedRow }[] = [];
	for (const d of h.debts) {
		const w = weight(d.owners, view);
		if (w === 0) continue;
		if (isLoan(d) && d.payment !== undefined && d.balance > 0) {
			const day = endDay(d, loanOf(h, d).next);
			const pay = paymentIn(d, day.slice(0, 7));
			const who = h.member(d.owners[0]?.[0] ?? '')?.name ?? '';
			rows.push({
				day,
				row: {
					id: d.id,
					icon: d.autopay ? 'calendar' : 'bell',
					title: `${dayLabel(day)} · ${d.id === 'hdfc' ? 'HDFC EMI' : (nameOf(d).split(' · ')[0] ?? '')}`,
					note: d.autopay
						? d.kind === 'mortgage'
							? `autopay, assumed paid after a grace period${w < 1 ? `, at ${viewOwner(h, view)} ${shareNoun(pcOf(d, view))}` : ''}`
							: 'autopay'
						: `MyPaisa asks ${who}: was ${monthName(day)}’s EMI paid?`,
					fig: fig(pay * w, d.ccy),
					under: monthOf(day)
				}
			});
		}
		const bill = isLoan(d) ? undefined : billToPay(h.today, d);
		if (bill) {
			rows.push({
				day: `${bill.due}~`,
				row: {
					id: d.id,
					icon: 'bell',
					title: `${dayLabel(bill.due)} · ${nameOf(d)} bill`,
					note: 'MyPaisa asks: in full, the minimum, or part?',
					fig: fig(bill.left * w, d.ccy),
					under: monthOf(bill.due)
				}
			});
		}
		const next = isLoan(d) || bill ? undefined : nextStatement(d);
		if (next && !hasGone(h.today, next.due)) {
			rows.push({
				day: `${next.due}~`,
				row: {
					id: d.id,
					icon: 'bell',
					title: `${dayLabel(next.due)} · ${nameOf(d)} bill`,
					note: `MyPaisa asks: in full, the minimum, or part? The amount comes from the ${dayLabel(next.date)} statement${notInYet(h.today, next) ? ', which is not in yet' : ''}`,
					under: monthOf(next.due)
				}
			});
		}
	}
	return rows.sort((a, b) => a.day.localeCompare(b.day)).map((x) => x.row);
}

function cardSection(h: StubHousehold, d: StubDebt): NonNullable<DebtsPage['summary']['card']> {
	const s = d.statement;
	const rows: DatedRow[] = [];
	if (s?.date) {
		rows.push({
			id: 'statement',
			icon: 'receipt',
			title: `Statement · ${dayLabel(s.date)}`,
			note: `minimum ${money(s.minimum ?? 0, d.ccy)}, due ${dayLabel(s.due)}`,
			fig: fig(s.balance, d.ccy)
		});
	}
	if (s && paidInFull(d)) {
		rows.push({
			id: 'paid',
			icon: 'circle-check',
			title: 'Paid in full', // its day is a dated payment's, and this household has none (MA-496)
			note: `${d.paid_from ? `from ${h.member(d.paid_from)?.name ?? d.paid_from}’s account, ` : ''}a transfer, not spending`,
			fig: fig(s.balance, d.ccy, '−')
		});
	}
	const next = nextStatement(d);
	if (next) rows.push(nextRow(h.today, next));
	return {
		title: nameOf(d),
		aside: 'revolving',
		lead: d.balance < 0 ? 'Nothing owed today.' : d.balance === 0 ? 'Clear today.' : 'Owed today.',
		text: cardText(d),
		rows,
		foot: 'A card has no end date: its balance, due date and minimum come from each statement.'
	};
}

/** What is owed at a month ahead, whole, given what is owed `today`: nothing on record is ever added to, so a month that
 * rounds up over today's figure is today's (MA-488). */
const neverOver = (left: number, today: number): number => Math.min(Math.round(left), today);

/** Each loan's part of each month's reading, whole, adding up to it (the backend's `months_ahead`). A month held to what
 * is owed `today` takes each unit it is over off the loan that falls the most by the month after, worked out from the
 * last month back, so no loan is made to read higher next month by it (MA-488). */
export function monthsAhead(
	raws: readonly (readonly number[])[],
	today: number,
	currency: DisplayCurrency
): number[][] {
	const out: number[][] = [];
	for (const raw of raws.toReversed()) {
		const whole = Math.round(sum(raw));
		const parts = shares(raw, whole, currency);
		const after = out.at(-1) ?? raw.map(() => 0);
		for (let over = whole - neverOver(whole, today); over > 0; over -= 1) {
			const falls = parts.map((now, i) => now - at(after, i));
			const most = falls.indexOf(Math.max(...falls));
			parts[most] = at(parts, most) - 1;
		}
		out.push(parts);
	}
	return out.reverse();
}

/** The run-off's line and the line read at each of its months. `todayLeft` is what the loans have of today's total, in
 * the head's currency and the one beside it, which no reading goes over. */
function runoff(
	h: StubHousehold,
	view: View,
	head: DisplayCurrency,
	total: number,
	todayLeft: { head: number; alt: number }
): RunoffChart {
	const loans = h.debts.filter((d) => isLoan(d) && weight(d.owners, view) > 0 && d.balance > 0);
	const worked = loans.map((d) => ({ d, w: weight(d.owners, view), l: loanOf(h, d) }));
	const lastMonth =
		worked
			.filter((x) => !x.l.open)
			.map((x) => x.l.lastMonth)
			.sort()
			.at(-1) ?? h.today.slice(0, 7);
	const months = monthsFrom(h.today, lastMonth);
	const alt = altOf(head);
	/** What is left of each loan once month `k`'s payments are made, at the view's share, in `ccy` (`left_after`). */
	const lefts = (k: number, ccy: DisplayCurrency) =>
		worked.map(({ d, w, l }) => {
			const month = addMonths(h.today.slice(0, 7), k);
			const paid = l.left.filter((p) => p.month <= month);
			const left = paid.length === 0 ? d.balance : (paid.at(-1)?.balance ?? 0);
			return inHead(left * w, d.ccy, ccy, h.rates);
		});
	const owedAt = (k: number) => sum(lefts(k, head));
	const each = monthsAhead(
		Array.from({ length: months + 1 }, (_, k) => lefts(k, head)),
		todayLeft.head,
		head
	);
	/** MA-446: the line read at month `k`: what is left, rounded once, each running loan's part of it, their sums by kind
	 * of loan, the same in the currency beside the head's, and what ends. */
	const reading = (k: number): RunoffMonth => {
		const month = addMonths(h.today.slice(0, 7), k);
		const raw = lefts(k, head);
		const theirs = at(each, k);
		const running = worked.map((x, i) => ({ x, n: at(theirs, i) })).filter((_, i) => at(raw, i) > 0);
		const kinds: PartLine[] = Object.values(LOAN_KINDS)
			.filter((kind) => running.some(({ x }) => loanKind(x.d) === kind))
			.map((kind) => ({
				label: kind.name,
				fig: fig(sum(running.map(({ x, n }) => (loanKind(x.d) === kind ? n : 0))), head)
			}));
		const note = endingNote(h, month, worked);
		return {
			month,
			label: monthYear(`${month}-01`),
			left: fig(sum(theirs), head),
			alt: fig(neverOver(sum(lefts(k, alt)), todayLeft.alt), alt),
			kinds,
			loans: running.map(({ x, n }) => ({ id: x.d.id, fig: fig(n, head) })),
			...(note ? { note } : {})
		};
	};
	const top = Math.max(owedAt(0), total);
	const steps = [
		10_000, 20_000, 50_000, 100_000, 200_000, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000, 20_000_000,
		50_000_000
	];
	const step = steps.find((s) => top / s <= 4) ?? 100_000_000;
	const axis: Axis = { from: h.today, to: `${lastMonth}-01`, min: 0, max: top };
	const series: [string, number][] = Array.from({ length: months + 1 }, (_, k) => [
		`${addMonths(h.today.slice(0, 7), k)}-01`,
		owedAt(k)
	]);
	const ends = worked
		.filter((x) => !x.l.open && x.l.lastMonth < lastMonth)
		.sort((a, b) => a.l.lastMonth.localeCompare(b.l.lastMonth));
	const startYear = Number(h.today.slice(0, 4));
	const lastYear = Number(lastMonth.slice(0, 4));
	const years: [string, string][] = [];
	for (let y = startYear; y <= lastYear; y += 6)
		years.push([y === startYear ? h.today : `${String(y)}-01-01`, String(y)]);
	const said = ends.map((x, i) => {
		const what = SHORT[x.d.id] ?? nameOf(x.d);
		const taken = isTaken(h, x.d);
		const words =
			i === 0
				? `The ${what} ${taken ? 'is taken as cleared' : 'ends'}`
				: `then ${what}${taken ? ', taken as cleared' : ''}`;
		return `${words}, ${monthYear(`${x.l.lastMonth}-01`)}`;
	});
	const ys: number[] = [];
	for (let v = step; v < top; v += step) ys.push(v);
	return {
		kind: 'runoff',
		value: points(axis, series),
		ys: yTicks(axis, ys, head),
		scaleRight: true,
		xs: xTicks(axis, years),
		dots: ends.map((x) => dot(axis, `${x.l.lastMonth}-01`, owedAt(monthsFrom(h.today, x.l.lastMonth)))),
		legend: [
			{ key: 'line', text: `${viewWords(h, view).owe}, from each loan’s schedule, in ${MONEY_WORDS[head].many}` },
			...(said.length > 0 ? [{ key: 'dot' as const, text: said.join('; ') }] : [])
		],
		aria: `What is owed from ${monthYear(h.today)} to ${monthYear(`${lastMonth}-01`)}, falling as each loan is paid`,
		months: Array.from({ length: months + 1 }, (_, k) => reading(k))
	};
}

/** Whether a loan is held at its balance and cleared on its planned payoff, as `loanOf` runs it: it has a planned
 * payoff, and no payment that repays it. */
function clearedAtPayoff(h: StubHousehold, d: StubDebt): boolean {
	return d.planned_payoff !== undefined && !repays(d.balance, d.rate ?? 0, paymentIn(d, loanOf(h, d).next));
}

/** The loans whose last payment falls in `month`, in words: "last payment of the HDFC loan", "Personal loan · HSBC and
 * Personal loan · Monzo cleared at their planned payoff", or taken as cleared where that has passed; none when no loan
 * ends that month. */
function endingNote(
	h: StubHousehold,
	month: string,
	worked: readonly { d: StubDebt; l: ReturnType<typeof loanOf> }[]
): string | undefined {
	const ending = worked.filter((x) => !x.l.open && x.l.lastMonth === month).map((x) => x.d);
	const held = ending.filter((d) => clearedAtPayoff(h, d) && !isTaken(h, d));
	const passed = ending.filter((d) => isTaken(h, d));
	const paid = ending.filter((d) => !clearedAtPayoff(h, d));
	const named = (d: StubDebt) => {
		const short = OWN_SHORT[d.id];
		return short ? `the ${short}` : nameOf(d);
	};
	const said: string[] = [];
	if (paid.length > 0) said.push(`last payment of ${listWords(paid.map(named))}`);
	if (held.length > 0)
		said.push(`${listWords(held.map(named))} cleared at ${held.length === 1 ? 'its' : 'their'} planned payoff`);
	if (passed.length > 0)
		said.push(
			`${listWords(passed.map(named))} taken as cleared: ${passed.length === 1 ? 'its planned payoff has' : 'their planned payoffs have'} passed`
		);
	return said.join('; ') || undefined;
}

/* ---------- the chart at the top (MA-446, option A; `wealth/debts.py` `debts_chart`) ---------- */

/** A debt's payment and when it ends, as the chart's list and panel say it: "£1,456 a month · ends Oct 2045", "£357 a
 * month from Dec", "pre-EMI ₹16,473 a month · planned payoff Jan 2030", "planned payoff Sep 2027"; a card, "revolving"
 * with its next statement. The loan's own payment, whole, whoever's share is shown. */
function payWords(h: StubHousehold, d: StubDebt): string {
	if (!isLoan(d)) return ['revolving', nextSaid(h.today, d)].filter(Boolean).join(' · ');
	const ends =
		d.balance > 0 && d.planned_payoff && clearedAtPayoff(h, d)
			? `planned payoff ${payoffGone(h.today, d) ? 'was ' : ''}${monthYear(d.planned_payoff)}`
			: endsWords(h, d);
	if (d.payment === undefined) return ends || 'no payment on record';
	const month = h.today.slice(0, 7);
	const change = d.payment_change;
	let pay =
		change && change.from.slice(0, 7) >= month
			? `${money(change.amount, d.ccy)} a month from ${
					change.from.slice(0, 4) === h.today.slice(0, 4) ? dayParts(change.from).month : monthYear(change.from)
				}`
			: `${money(paymentIn(d, month), d.ccy)} a month`;
	if (clearedAtPayoff(h, d)) pay = `pre-EMI ${pay}`;
	return [pay, ends].filter(Boolean).join(' · ');
}

/** A joint debt's part split by owner, "Each half: Akash £111,540, Mashu £111,540", adding up to the part. */
function sharesOf(h: StubHousehold, d: StubDebt, part: number, head: DisplayCurrency): PartList {
	const nouns = [...new Set(d.owners.map(([, pc]) => shareNoun(pc)))];
	const amounts = d.owners.map(([member]) => inHead(d.balance * weight(d.owners, member), d.ccy, head, h.rates));
	const labels = d.owners.map(([member]) => h.member(member)?.name ?? member);
	return {
		title: nouns.length === 1 ? `Each ${at(nouns, 0)}` : 'Each share',
		kind: 'fact',
		lines: figureLines(amounts, part, labels, head)
	};
}

/** A debt's panel: whose it is, its payment (a card's statement), and in the household's view a joint debt's share for
 * each owner. */
function loanFacts(h: StubHousehold, d: StubDebt, view: View, part: number, head: DisplayCurrency): PartList[] {
	const joint = d.owners.length > 1;
	let whose: string;
	if (!joint) whose = h.member(d.owners[0]?.[0] ?? '')?.name ?? '';
	else if (view === HOUSEHOLD) {
		const words = d.owners.map(([, pc]) => shareWord(pc));
		const first = at(words, 0);
		whose = words.every((w) => w === first) ? `Joint, ${first} each` : `Joint: ${whoseSplit(h, d.owners)}`;
	} else whose = viewShare(h, view, d.owners);
	const lists: PartList[] = [{ title: 'Whose', kind: 'fact', lines: [{ label: whose }] }];
	if (isLoan(d)) lists.push({ title: 'Payment', kind: 'fact', lines: [{ label: payWords(h, d) }] });
	else if (d.statement) {
		const s = d.statement;
		lists.push({
			title: 'Statement',
			kind: 'fact',
			lines: [{ label: `minimum ${money(s.minimum ?? 0, d.ccy)}, due ${dayLabel(s.due)}` }]
		});
	}
	if (joint && view === HOUSEHOLD) lists.push(sharesOf(h, d, part, head));
	return lists;
}

/** A debt's part: coloured by its kind, its figure and share, its panel, and the button to its sheet. */
function loanPart(h: StubHousehold, d: StubDebt, view: View, s: Split, head: DisplayCurrency): ChartPart {
	const kind = loanKind(d);
	return {
		id: d.id,
		label: nameOf(d),
		sub: payWords(h, d),
		head: `${COUNTRY_WORD[d.country]} · ${kind.words}`,
		tone: kind.tone,
		fig: fig(s.head, head),
		alt: fig(s.alt, altOf(head)),
		share: s.share,
		shareText: shareTextOf(s.share),
		lists: loanFacts(h, d, view, s.head, head),
		to: { record: d.id },
		open: isLoan(d) ? 'Open the loan' : 'Open the card'
	};
}

/** What a debt of one member's own is called in their line: "HSBC", "Monzo Flex", the "HDFC". */
const soleName = (d: StubDebt) => SHORT[d.id] ?? nameOf(d).split(' · ').at(-1) ?? '';

/** A member's debts in a line, "their half of the mortgage, HSBC and Monzo Flex"; past three, their own counted, "their
 * half of the mortgage and six loans of their own". Always "their", never a pronoun picked by a name. */
function theirWords(own: readonly StubDebt[], member: string): string {
	const joint = own.filter((d) => d.owners.length > 1);
	const sole = own.filter((d) => d.owners.length === 1);
	const shared = (d: StubDebt) => `${shareNoun(pcOf(d, member))} of the ${SHORT[d.id] ?? 'loan'}`;
	if (own.length <= NAMED_LOANS)
		return `their ${listWords(own.map((d) => (d.owners.length > 1 ? shared(d) : soleName(d))))}`;
	const noun = sole.every(isLoan) ? 'loan' : 'debt';
	const counted = `${NUMBER[sole.length] ?? String(sole.length)} ${sole.length === 1 ? noun : `${noun}s`} of their own`;
	return `their ${listWords([...joint.map(shared), counted])}`;
}

/** What is owed on each of `debts` of `view`'s `whole` in `ccy`. What a card holds the other way is counted beside them
 * with no figure of its own, so it is never taken off a loan. */
function debtFigs(
	h: StubHousehold,
	debts: readonly StubDebt[],
	view: View,
	whole: number,
	ccy: DisplayCurrency
): number[] {
	const owed = (d: StubDebt) => inHead(d.balance * weight(d.owners, view), d.ccy, ccy, h.rates);
	const credit = sum(h.debts.filter((d) => d.balance < 0).map(owed));
	return shares([...debts.map(owed), credit], whole, ccy).slice(0, -1);
}

/** Each member's part, in the household's view: the same figures as By member, each member's debts adding up to it,
 * and the button to their view when the asker has it. A member who owes nothing has no part. */
function memberParts(h: StubHousehold, owing: readonly StubDebt[], head: DisplayCurrency): ChartPart[] {
	const alt = altOf(head);
	const members = h.members.filter((m) => m.role !== 'viewer');
	const [heads, alts] = [head, alt].map((ccy) => memberShares(h, h.debts, ccy, (d) => d.balance));
	const allGbp = sum(owing.map((d) => toGbp(d.balance, d.ccy, h.rates)));
	const out: ChartPart[] = [];
	members.forEach((m, i) => {
		const own = owing.filter((d) => weight(d.owners, m.id) > 0);
		if (own.length === 0) return;
		const part = Number(heads?.get(m.id) ?? 0n);
		const rounded = debtFigs(h, own, m.id, part, head);
		const lines: PartLine[] = own.map((d, k) => ({
			label: d.owners.length > 1 ? `${nameOf(d)} (${shareNoun(pcOf(d, m.id))})` : nameOf(d),
			note: payWords(h, d),
			fig: fig(at(rounded, k), head),
			to: { record: d.id }
		}));
		const share =
			allGbp === 0 ? 0 : sum(own.map((d) => toGbp(d.balance * weight(d.owners, m.id), d.ccy, h.rates))) / allGbp;
		const words = theirWords(own, m.id);
		out.push({
			id: m.id,
			label: m.name,
			sub: words,
			head: words,
			tone: toneAt(i),
			fig: fig(part, head),
			alt: fig(Number(alts?.get(m.id) ?? 0n), alt),
			share,
			shareText: shareTextOf(share),
			lists: [{ title: 'Their debts', kind: 'rows', lines }],
			...viewLink(h, m.id, m.name)
		});
	});
	return out;
}

/** The card at the top of Debts (MA-446, option A): what the view owes split by debt, largest first, and in the
 * household's view by member too, each part with its panel; none when the view owes nothing. */
function debtsChart(
	h: StubHousehold,
	mine: readonly StubDebt[],
	view: View,
	whole: { head: number; alt: number },
	head: DisplayCurrency
): PartsChart | undefined {
	const alt = altOf(head);
	const owe = viewWords(h, view).owe;
	const owing = mine
		.filter((d) => d.balance > 0)
		.sort((a, b) => toGbp(b.balance, b.ccy, h.rates) - toGbp(a.balance, a.ccy, h.rates));
	if (owing.length === 0) return undefined;
	const [heads, alts] = [debtFigs(h, owing, view, whole.head, head), debtFigs(h, owing, view, whole.alt, alt)];
	const gbps = owing.map((d) => toGbp(d.balance * weight(d.owners, view), d.ccy, h.rates));
	const allGbp = sum(gbps);
	const byLoan = owing.map((d, i) =>
		loanPart(h, d, view, { head: at(heads, i), alt: at(alts, i), share: at(gbps, i) / allGbp }, head)
	);
	const said = { total: whole.head, head, words: owe };
	const switches = [partSwitch('loan', 'Loan', said, 'loan', byLoan)];
	if (view === HOUSEHOLD && h.members.filter((m) => m.role !== 'viewer').length > 1)
		switches.push(partSwitch('member', 'Member', said, 'member', memberParts(h, owing, head)));
	const present = new Set(owing.map(loanKind));
	const listed = Object.values(LOAN_KINDS)
		.filter((k) => present.has(k))
		.map((k) => k.listed)
		.join(', ');
	return {
		title: `${owe}, part by part`,
		of: ofWords(owe),
		switches,
		foot: `Colour is the kind of loan (${listed}); each loan is its own part, named in the list.`
	};
}

export function buildDebts(h: StubHousehold, view: View, head: DisplayCurrency): DebtsPage {
	const known = knownView(h, view);
	const words = viewWords(h, known);
	const mine = h.debts.filter((d) => weight(d.owners, known) > 0);
	const loans = mine.filter(isLoan);
	const cards = mine.filter((d) => !isLoan(d));
	const shown = (d: StubDebt) => inHead(d.balance * weight(d.owners, known), d.ccy, head, h.rates);
	const gbp = (d: StubDebt) => toGbp(d.balance * weight(d.owners, known), d.ccy, h.rates);
	const total = Number(owedIn(h, known, head));
	// MA-446: the whole in the currency beside the page's, as the page would show it in that currency.
	const alt = altOf(head);
	const altTotal = Number(owedIn(h, known, alt));
	/** What the loans have of the `whole` the view owes, then what the cards have: they add up to it (MA-488). */
	const onEach = (whole: number, ccy: DisplayCurrency) =>
		shares(
			[loans, cards].map((items) =>
				sum(items.map((d) => inHead(d.balance * weight(d.owners, known), d.ccy, ccy, h.rates)))
			),
			whole,
			ccy
		);
	const [onLoans = 0, onCards = 0] = onEach(total, head);
	const what = [
		loans.length > 0 ? count(loans.length, 'loan') : '',
		cards.length > 0 ? (cards.length === 1 ? 'a card' : count(cards.length, 'card')) : ''
	]
		.filter(Boolean)
		.join(' and ');
	const onlyJoint = known !== HOUSEHOLD && mine.length > 0 && mine.every((d) => d.owners.length > 1);
	const who = known === HOUSEHOLD ? '' : `${words.who} · `;
	const day = dayLabel(h.today);
	// MA-217 Q3 (the owner, 11 Dec 2026): never "Illustrative figures" on Debts either, so the records pages agree.
	const head_ =
		mine.length === 0
			? `No debts on record · ${day}`
			: `${who}${what.charAt(0).toUpperCase()}${what.slice(1)}${onlyJoint ? `, at ${jointShare(h, known, mine)}` : ''} · ${day}`;
	const groups: ListGroup[] = [];
	const allGbp = sum(mine.map(gbp));
	if (loans.length > 0) {
		const sorted = [...loans].sort((a, b) => gbp(b) - gbp(a));
		const rows = sorted.map((d) => rowOf(h, d, known, head));
		groups.push(debtGroup('loans', sorted, rows, shown, gbp, allGbp, onLoans, head));
	}
	if (cards.length > 0) {
		const rows = cards.map((d) => rowOf(h, d, known, head));
		groups.push(debtGroup('cards', cards, rows, shown, gbp, allGbp, onCards, head));
	}

	const live = loans.filter((d) => d.balance > 0);
	const month = h.today.slice(0, 7);
	const paying = live.filter((d) => paymentIn(d, month) > 0);
	const worked = live.map((d) => ({ d, w: weight(d.owners, known), l: loanOf(h, d) }));
	// Every loan the household is paying, whoever's: a member's part is of the household's figure (MA-488).
	const running = h.debts.filter((d) => isLoan(d) && d.balance > 0);
	const costs = new Map(running.map((d) => [d.id, loanOf(h, d).interestLeft]));
	const pays = (d: StubDebt) => paymentIn(d, month);
	const cost = (d: StubDebt) => costs.get(d.id) ?? 0;
	const monthly = Number(figureIn(h, running, known, head, pays));
	const interest = Number(figureIn(h, running, known, head, cost));
	// A loan with no end on record never ends here: it is not the one the household is debt-free after, and while there is
	// one, no month is (MA-496).
	const longest = worked
		.filter((x) => !x.l.open)
		.sort((a, b) => a.l.lastMonth.localeCompare(b.l.lastMonth))
		.at(-1);
	const freed = worked.some((x) => x.l.open) ? undefined : longest;
	// Words from the records (MA-380): the card by its name, the joint debts by theirs, each at the view's own share.
	const clear =
		cards.length === 0 || cards.some((d) => d.balance > 0)
			? ''
			: cards.length === 1
				? `; the ${nameOf(cards[0] ?? { id: '', name: 'card' })} is clear`
				: `; the ${NUMBER[cards.length] ?? String(cards.length)} cards are clear`;
	const joints = known === HOUSEHOLD ? [] : mine.filter((d) => d.owners.length > 1);
	const jointLine =
		joints.length === 0 ? '' : ` The joint ${listWords(joints.map(shortOf))} at ${jointShare(h, known, joints)}.`;
	const money_ = MONEY_WORDS[head].many;
	const conversion = head === 'INR' ? 'Pounds in rupees' : `Rupees in ${money_}`;
	const line = onlyJoint
		? `After the ${SHORT[longest?.d.id ?? ''] ?? 'loan'}’s last payment, at ${jointShare(h, known, mine)}. No other debt is ${known === h.me ? 'yours' : 'theirs'}.`
		: `${worked.length > 0 ? 'After each loan’s last payment' : 'No loan is owed'}${clear}.${jointLine} ${conversion} at ${ratePairText(h)}.`;

	const summary: DebtsPage['summary'] = {
		hero: {
			over: known === HOUSEHOLD ? `${words.owe} · Household` : words.owe,
			aside: count(mine.length, 'debt'),
			total: fig(total, head),
			alt: fig(altTotal, alt),
			line,
			parts: [
				{ id: 'month', label: 'Each month', fig: fig(monthly, head), note: count(paying.length, 'loan') },
				{ id: 'interest', label: 'Interest left', fig: fig(interest, head), note: 'at today’s rates' },
				{
					id: 'free',
					label: 'Debt-free',
					// a card has no end, nor has a loan whose record gives none: neither is free of debt today
					text: freed ? monthYear(`${freed.l.lastMonth}-01`) : total > 0 ? 'No end date' : 'Today',
					note: freed
						? `the ${SHORT[freed.d.id] ?? nameOf(freed.d)} ${isTaken(h, freed.d) ? 'is taken as cleared' : 'ends'}`
						: total > 0
							? 'no end is on record'
							: 'nothing is owed'
				}
			]
		},
		runoff: runoff(h, known, head, total, { head: onLoans, alt: onEach(altTotal, alt)[0] ?? 0 })
	};

	if (known === HOUSEHOLD && h.members.length > 1) {
		// Each a member's part of the household's figure, as their own view says it (MA-488).
		const owes = memberShares(h, h.debts, head, (d) => d.balance);
		const months = memberShares(h, running, head, pays);
		const interests = memberShares(h, running, head, cost);
		const rows: OweRow[] = h.members.map((m) => ({
			label: m.name,
			owes: fig(Number(owes.get(m.id) ?? 0n), head),
			month: fig(Number(months.get(m.id) ?? 0n), head),
			interest: fig(Number(interests.get(m.id) ?? 0n), head)
		}));
		rows.push({
			label: 'Household',
			owes: fig(total, head),
			month: fig(monthly, head),
			interest: fig(interest, head),
			total: true
		});
		const theirs = h.members.map((m) => {
			const own = h.debts
				.filter((d) => isLoan(d) && weight(d.owners, m.id) > 0)
				.sort((a, b) => a.owners.length - b.owners.length || (a.ends ?? '').localeCompare(b.ends ?? ''));
			// "their", never a pronoun picked by a name (MA-380, Q9); a joint loan at the member's own share of it.
			const items = own.map((d) =>
				d.owners.length > 1
					? own.length === 1
						? `their ${shareNoun(pcOf(d, m.id))} of the ${SHORT[d.id] ?? 'loan'}`
						: `${shareWord(pcOf(d, m.id))} of the ${SHORT[d.id] ?? 'loan'}`
					: `their ${OWN_SHORT[d.id] ?? nameOf(d)}`
			);
			return items.length === 0 ? `${m.name} has none` : `${m.name}’s are ${listWords(items)}`;
		});
		const fixed = live.find((d) => FIXED_UNTIL[d.id]);
		summary.byMember = {
			rows,
			note: `${theirs.join('; ')}. Each figure is rounded so the ${NUMBER[h.members.length] ?? String(h.members.length)} members add to the household.${
				fixed
					? ` Interest left counts the ${SHORT[fixed.id] ?? 'loan'} at ${rate(fixed.rate ?? 0)} after its fixed rate ends on ${dayLabel(FIXED_UNTIL[fixed.id] ?? '', true)}, since the lender’s variable rate is not known yet.`
					: ''
			}`
		};
	} else {
		const joint = mine.find((d) => d.owners.length > 1);
		if (joint) {
			const share = joint.balance * weight(joint.owners, known);
			const words_ = joint.owners.map(([, pc]) => shareWord(pc));
			const each = words_.every((w) => w === words_[0]) ? `${words_[0] ?? ''} to each` : 'shared';
			summary.joint = {
				title: `The joint ${SHORT[joint.id] ?? 'loan'}`,
				aside: each,
				text: `The ${SHORT[joint.id] ?? 'loan'} is held by ${whoseSplit(h, joint.owners)}: ${money(joint.balance, joint.ccy)} is left in all, and ${viewOwner(h, known)} ${shareNoun(pcOf(joint, known))} is ${money(share, joint.ccy)} of it. The household’s view shows it whole.`
			};
		}
	}
	const card = cards[0];
	if (card) summary.card = cardSection(h, card);
	const chart = debtsChart(h, mine, known, { head: total, alt: altTotal }, head);
	if (chart) summary.chart = chart;

	return {
		empty: mine.length === 0,
		head: head_,
		admin: isAdmin(h),
		groups,
		comingUp: comingUp(h, known),
		summary,
		currency: head,
		...(mine.length > 0 && mine.length <= DEBT_FEW ? { few: true } : {})
	};
}

function ratePairText(h: StubHousehold): string {
	return `£1 = ₹${Number(h.rates.perPound.INR).toFixed(2)}`;
}

/* ---------- one loan's sheet ---------- */

function last(h: StubHousehold, id: string): StubRecordCorrection | undefined {
	return [...h.recordCorrections].reverse().find((c) => c.recordId === id);
}

function balanceChart(h: StubHousehold, d: StubDebt, l: ReturnType<typeof loanOf>): LineChart {
	const overpaid = (d.overpaid ?? []).length > 0;
	// one that is over, or that its payments do not clear, has no schedule ahead
	const over = d.balance <= 0 || l.open;
	const alone = over && !overpaid;
	const planEnd = l.plan.at(-1)?.month ?? l.lastMonth;
	const now = l.asPaid.at(-1)?.month ?? l.first;
	const to = overpaid ? planEnd : over ? now : l.lastMonth;
	const principal = d.principal ?? d.balance;
	const axis: Axis = { from: `${l.first}-01`, to: `${to}-01`, min: 0, max: principal };
	const at = (p: Payment): [string, number] => [`${p.month}-01`, p.balance];
	const past: [string, number][] = [[`${l.first}-01`, principal], ...l.asPaid.map(at)];
	const ahead: [string, number][] = overpaid
		? [[`${l.first}-01`, principal], ...l.plan.map(at)]
		: [[`${l.next}-01`, d.balance], ...l.left.map(at)];
	const firstYear = Number(l.first.slice(0, 4));
	const lastYear = Number(to.slice(0, 4));
	const span = lastYear - firstYear;
	const every = span > 12 ? 5 : 1;
	const xs: [string, string][] = [
		[`${l.first}-01`, span > 12 && d.ccy === 'INR' ? String(firstYear) : monthYear(`${l.first}-01`)]
	];
	for (let y = firstYear + every; y < lastYear - (every > 1 ? 2 : 0); y += every) {
		const label = d.ccy === 'INR' ? String(Math.round(y / 5) * 5) : String(y);
		xs.push([`${label}-01-01`, label]);
	}
	xs.push([`${to}-01`, span > 12 && d.ccy === 'INR' ? to.slice(0, 4) : monthYear(`${to}-01`)]);
	const step = principal > 1_000_000 ? 1_000_000 : principal > 100_000 ? 100_000 : 5_000;
	const ys: number[] = [];
	for (let v = step; v < principal; v += step) ys.push(v);
	const legend: LineChart['legend'] = overpaid
		? [
				{
					key: 'line',
					text: `Balance, as paid, with the ${money((d.overpaid ?? [])[0]?.[1] ?? 0, d.ccy)} overpaid in ${monthYear((d.overpaid ?? [])[0]?.[0] ?? h.today)}`
				},
				{ key: 'dash', text: `The original plan, to ${monthYear(`${planEnd}-01`)}` }
			]
		: d.ccy === 'INR'
			? [
					{ key: 'line', text: 'Balance, as paid' },
					{ key: 'dash', text: 'The original plan' }
				]
			: [
					{ key: 'line', text: 'Paid down' },
					{ key: 'dash', text: 'The schedule ahead' }
				];
	return {
		kind: 'line',
		value: points(axis, past),
		...(alone ? {} : { dashed: points(axis, ahead) }),
		ys: yTicks(axis, ys, d.ccy),
		scaleRight: true,
		xs: xTicks(axis, xs),
		dots: [dot(axis, `${now}-01`, d.balance, fig(d.balance, d.ccy), 'Now ')],
		legend: alone ? legend.slice(0, 1) : legend,
		aria: `The balance from ${monthYear(`${l.first}-01`)}, as paid, ${alone ? 'to' : 'against the plan to'} ${monthYear(`${to}-01`)}`
	};
}

function byYear(d: StubDebt, l: ReturnType<typeof loanOf>, today: string) {
	const full = [...l.asPaid, ...l.left];
	const years = [...new Set(full.map((p) => p.month.slice(0, 4)))];
	const sums = years.map((y) => {
		const ps = full.filter((p) => p.month.startsWith(y));
		return { y, interest: sum(ps.map((p) => p.interest)), principal: sum(ps.map((p) => p.principal)), n: ps.length };
	});
	const tall = Math.max(...sums.map((s) => s.interest + s.principal));
	const thisYear = today.slice(0, 4);
	const first = years[0] ?? thisYear;
	const lastY = years.at(-1) ?? thisYear;
	const bars: BarYear[] = sums.map((s) => ({
		label: s.y,
		interest: s.interest / tall,
		principal: s.principal / tall,
		ahead: s.y > thisYear,
		now: s.y === thisYear,
		tick:
			s.y === first ||
			s.y === lastY ||
			s.y === thisYear ||
			(Number(s.y) % 5 === 0 && Math.abs(Number(s.y) - Number(thisYear)) > 2)
	}));
	const now = sums.find((s) => s.y === thisYear);
	const ahead = l.left.filter((p) => p.month.startsWith(thisYear)).map((p) => dayParts(`${p.month}-01`).month);
	const stats: Stat[] = now
		? [
				{
					id: 'interest',
					label: `${thisYear}, interest`,
					fig: fig(now.interest, d.ccy),
					note: ahead.length > 0 ? `${listWords(ahead)} from the schedule` : 'all paid'
				},
				{ id: 'principal', label: `${thisYear}, principal`, fig: fig(now.principal, d.ccy), note: count(now.n, 'EMI') }
			]
		: [];
	const firstN = sums[0]?.n ?? 0;
	const lastN = sums.at(-1)?.n ?? 0;
	const words = [
		'no',
		'one',
		'two',
		'three',
		'four',
		'five',
		'six',
		'seven',
		'eight',
		'nine',
		'ten',
		'eleven',
		'twelve'
	];
	const turn = sums.find((s) => s.principal > s.interest)?.y;
	return {
		bars,
		stats,
		note: `Calendar years, ${first} to ${lastY}: ${first} has ${words[firstN] ?? String(firstN)} EMIs and ${lastY} ${words[lastN] ?? String(lastN)}, the last on ${dayLabel(endDay(d, l.lastMonth), true)}. Early EMIs are mostly interest${turn ? `; from ${turn} most of each EMI repays the loan` : ''}.`
	};
}

function whatIfs(h: StubHousehold, d: StubDebt, l: ReturnType<typeof loanOf>) {
	const nre = h.assets.find((a) => a.id === 'nre');
	const fd = h.assets.find((a) => a.id === 'sbi_fd');
	const r = d.rate ?? 0;
	const payment = d.payment ?? 0;
	const firstLeft = l.left[0];
	if (!firstLeft) return undefined;
	const afterNext = firstLeft.balance;
	const nextMonth = addMonths(l.next, 1);
	const rest = schedule(afterNext, r, payment, nextMonth);
	const base = sum(rest.map((p) => p.interest));
	const rows: { id: string; icon: string; title: string; note: string; saves: string }[] = [];
	const nextDay = endDay(d, l.next);
	if (nre) {
		const lump = nre.value;
		const shorter = schedule(afterNext - lump, r, payment, nextMonth);
		const ends = shorter.at(-1)?.month ?? nextMonth;
		const sooner = rest.length - shorter.length;
		rows.push({
			id: 'nre',
			icon: 'piggy-bank',
			title: `Put in the NRE savings, ${money(lump, d.ccy)}, with ${monthName(nextDay)}’s EMI`,
			note: `Paid after the ${dayLabel(nextDay)} EMI, when the balance is ${money(afterNext, d.ccy)}: ends ${monthYear(`${ends}-01`)}, ${count(sooner, 'month')} sooner, at the same EMI`,
			saves: `Saves ${money(base - sum(shorter.map((p) => p.interest)), d.ccy)} in interest`
		});
		const lower = paymentFor(afterNext - lump, r, rest.length);
		const kept = schedule(afterNext - lump, r, lower, nextMonth);
		rows.push({
			id: 'lower',
			icon: 'trending-down',
			title: `The same ${money(lump, d.ccy)}, keeping ${monthYear(`${l.lastMonth}-01`)}`,
			note: `The EMI falls to ${money(lower, d.ccy)} instead`,
			saves: `Saves ${money(base - sum(kept.map((p) => p.interest)), d.ccy)} in interest`
		});
	}
	const matures = fd?.matures;
	if (fd && matures && fd.at_maturity !== undefined) {
		const k = rest.findIndex((p) => endDay(d, p.month) >= matures);
		const paidBy = k === -1 ? rest.length - 1 : endDay(d, rest[k]?.month ?? '') > matures ? k - 1 : k;
		const balance = rest[paidBy]?.balance ?? 0;
		const left = fd.at_maturity - balance;
		const saved = sum(rest.slice(paidBy + 1).map((p) => p.interest));
		rows.push({
			id: 'fd',
			icon: 'landmark',
			title: `Put in the SBI FD’s ${money(fd.at_maturity, d.ccy)} when it matures`,
			note: `${dayLabel(matures, true)}: clears the loan, ${count(rest.length - paidBy - 1, 'month')} sooner, with ${money(left, d.ccy)} of the FD left over`,
			saves: `Saves ${money(saved, d.ccy)} in interest`
		});
	}
	const who = h.member(d.owners[0]?.[0] ?? '')?.name ?? 'an admin';
	return {
		kind: 'whatifs' as const,
		title: 'Prepay: what if',
		aside: 'the engine’s, from the loan’s terms',
		rows,
		note: `What-ifs only: nothing changes unless ${who} says so in the chat. A prepayment shortens the term unless they ask for a lower EMI, India’s default; no prepayment charge is assumed. The FD’s own outcome is still to be asked.`
	};
}

/** What a loan's sheet says once its rate is corrected in place. */
function savedOf(h: StubHousehold, d: StubDebt, c: StubRecordCorrection | undefined) {
	return c
		? {
				audit: auditLine({
					record: nameOf(d),
					field: 'rate',
					before: `${c.was}%`,
					after: `${c.value}%`,
					who: h.member(c.by)?.name ?? c.by,
					day: dayLabel(h.today),
					at: c.at
				}),
				follow: 'The end date and the interest left follow, the engine’s figures.'
			}
		: undefined;
}

/** The asset a loan is on, in words: "On Flat, Pune". */
function onWords(h: StubHousehold, d: StubDebt): string {
	const linked = h.assets.find((a) => linkedIds(d.linked).includes(a.id) || (d.kind === 'mortgage' && a.id === 'home'));
	return linked ? (linked.id === 'pune' ? 'On the Pune flat' : `On ${linked.name}`) : '';
}

/** A loan the records hold with no history (MA-380: household-v5's own loans, a balance from the last statement): what
 * is left, its payment and rate where they are on record, and when it ends: by its schedule, on its planned payoff, or
 * not on record. Its rate, where it has one, is corrected in place as any loan's is. */
/** The payment of a loan that is over. */
const RAN = 'a month, while it ran';

/** A loan's planned payoff, a month, among its events: to come, or gone by with money still owed (`payoff_row`). */
function payoffRow(today: string, d: StubDebt, payoff: string): DatedRow {
	const gone = payoffGone(today, d);
	return {
		id: 'payoff',
		icon: 'calendar-range',
		title: `Planned payoff · ${monthYear(payoff)}`,
		note: gone
			? 'its month has gone and the loan is still owed; no new one is on record'
			: 'what is left is cleared then; on the Projection as a milestone',
		text: gone ? 'passed' : payoff.slice(0, 7) === today.slice(0, 7) ? 'this month' : 'to come'
	};
}

/** When a loan ends, the same in every place its sheet says it: its chip, its line under the title and its figure
 * (`end_said`). `note` is how it gets there by its payments, or why it does not, and `day` its last payment's, for the
 * chip. A planned payoff that has gone is said to have, and the month taken for it is said to be taken. */
function endSaid(
	h: StubHousehold,
	d: StubDebt,
	l: ReturnType<typeof loanOf>,
	note: string,
	day?: string
): { chip: RecChip; sub: string; stat?: Stat } {
	const calendar = (text: string): RecChip => ({ tone: 'neutral', icon: 'calendar', text });
	const stat = (text: string, why: string, label = 'Ends'): Stat => ({ id: 'ends', label, text, note: why });
	const over = overOf(h, d);
	if (over)
		return {
			chip: { tone: 'add', icon: 'circle-check', text: over.text },
			sub: over.text,
			...(over.month ? { stat: stat(over.month, 'with its last payment', over.word) } : {})
		};
	if (l.open) {
		if (!d.ends) return { chip: calendar('No end on record'), sub: '', stat: stat('Not on record', note) };
		const text = capital(endsWords(h, d));
		const gone = hasGone(h.today, d.ends) ? ', which has gone' : '';
		return { chip: calendar(text), sub: text, stat: stat(monthYear(d.ends), `its end date on record${gone}`) };
	}
	const label = monthYear(`${l.lastMonth}-01`);
	if (!isTaken(h, d)) return { chip: calendar(`Ends ${day ?? label}`), sub: `Ends ${label}`, stat: stat(label, note) };
	const planned = monthYear(d.planned_payoff ?? l.lastMonth);
	const taken = stat(label, `taken as cleared; planned for ${planned}`);
	if (!payoffGone(h.today, d))
		return { chip: calendar(`Planned payoff ${planned}`), sub: `Planned payoff ${planned}`, stat: taken };
	const text = `Planned payoff ${planned} has passed`;
	return { chip: { tone: 'pause', icon: 'clock', text }, sub: text, stat: taken };
}

function undatedSections(h: StubHousehold, d: StubDebt, head: DisplayCurrency, admin: boolean) {
	const l = loanOf(h, d);
	const c = last(h, d.id);
	const inr = d.ccy === 'INR';
	const pay = paymentIn(d, l.next);
	const nextDay = endDay(d, l.next);
	const payoff = d.planned_payoff;
	const over = overOf(h, d);
	const byPayoff = !over && !l.open && !repays(d.balance, d.rate ?? 0, pay);
	const end = endSaid(
		h,
		d,
		l,
		l.open
			? pay > 0
				? 'its payment does not clear it'
				: 'no payment or payoff on record'
			: byPayoff
				? 'the planned payoff'
				: `after ${count(l.left.length, 'payment')}`
	);
	const stats: Stat[] = [];
	if (pay > 0) {
		const beside = besideFig(pay, d.ccy, head, h.rates);
		const change = d.payment_change;
		stats.push({
			id: 'payment',
			label: inr ? 'EMI' : 'Payment',
			fig: fig(pay, d.ccy),
			note: over
				? RAN
				: `${change && l.next >= change.from ? `from ${monthYear(`${change.from}-01`)}` : 'a month'}${beside ? ` · ${formatMoney(beside.amount, head, { whole: true })}` : ''} · ${d.autopay ? 'autopay' : 'not autopay'}`
		});
	}
	if (d.rate !== undefined) {
		stats.push({
			id: 'rate',
			label: 'Rate',
			text: rate(d.rate),
			note: byPayoff ? 'interest only, until it is paid off' : 'a year',
			...(admin
				? {
						edit: {
							recordId: d.id,
							field: 'rate',
							kind: 'rate' as const,
							label: 'Rate, a year',
							current: String(Number((d.rate * 100).toFixed(2))),
							unit: '%',
							note: 'Save writes a correction with its audit row. The end date and the interest left follow from the rate; the payment stays as recorded.'
						}
					}
				: {})
		});
	}
	if (d.sanctioned !== undefined && !over) {
		stats.push({
			id: 'sanctioned',
			label: 'Sanctioned',
			fig: fig(d.sanctioned, d.ccy),
			note: `${money(d.balance, d.ccy)} drawn so far`
		});
	}
	if (end.stat) stats.push(end.stat);
	if ((d.rate ?? 0) > 0 && !l.open && !over) {
		stats.push({
			id: 'interest',
			label: 'Interest left',
			fig: fig(l.interestLeft, d.ccy),
			note: `at ${rate(d.rate ?? 0)}`
		});
	}
	const events: DatedRow[] = [];
	if (pay > 0 && !over) {
		events.push({
			id: 'next',
			icon: d.autopay ? 'calendar-clock' : 'bell',
			title: `Next: ${dayLabel(nextDay)}`,
			note: d.autopay ? 'autopay' : `MyPaisa asks: was ${monthName(nextDay)}’s ${inr ? 'EMI' : 'payment'} paid?`,
			chip: d.autopay ? { tone: 'info', text: 'Next' } : { tone: 'info', text: 'Due' },
			fig: fig(pay, d.ccy)
		});
	}
	if (payoff && !over) events.push(payoffRow(h.today, d, payoff));
	const said = [
		d.rate_note,
		d.estimate ? `an estimate: ${d.estimate_basis ?? 'the last figure on record'}` : d.value_note
	]
		.filter((x): x is string => Boolean(x))
		.map((x) => `${x.charAt(0).toUpperCase()}${x.slice(1)}.`);
	const on = onWords(h, d);
	const lead = over
		? `${money(d.balance, d.ccy)} left to pay. ${over.text}.`
		: `${money(d.balance, d.ccy)} left to pay${d.rate !== undefined ? ` at ${rate(d.rate)}` : ''}${pay > 0 ? `, ${money(pay, d.ccy)} a month` : ''}.${
				d.ends && l.open
					? ` Its record says it ${hasGone(h.today, d.ends) ? 'was to end' : 'ends'} in ${monthYear(d.ends)}; how it gets paid off is not on record.`
					: ''
			}`;
	return {
		line: [lead, ...said].join(' '),
		chips: [
			end.chip,
			...(d.estimate ? [{ tone: 'pause' as const, icon: 'circle-question-mark', text: 'An estimate' }] : [])
		],
		sections: [
			...(over
				? []
				: [
						{
							kind: 'single' as const,
							title: 'One balance on record',
							text: 'A line needs two. The chart starts with the next statement.'
						}
					]),
			...(stats.length > 0
				? [
						{
							kind: 'stats' as const,
							title: 'The loan',
							aside: c
								? 'after the correction'
								: admin && d.rate !== undefined
									? 'tap the rate to correct it'
									: 'as recorded',
							cols: stats.length === 4 ? (4 as const) : (3 as const),
							stats
						}
					]
				: []),
			...(events.length > 0
				? [{ kind: 'events' as const, title: 'Events', aside: count(events.length, 'event'), rows: events }]
				: []),
			{
				kind: 'files',
				aside: 'none yet',
				rows: [],
				empty: 'No files yet. A loan statement sent in the chat is kept with this record, and opens from here.'
			}
		] satisfies SheetSection[],
		sub: [on, on ? uncapital(end.sub) : end.sub].filter(Boolean).join(' · '),
		savedText: savedOf(h, d, c)
	};
}

/** Every payment made, newest first, an overpayment on its own day (MA-464), worked out from the loan's terms. What they
 * come to is the exact payments added up, then rounded, and a year is what its last payment brings that to less what the
 * year before left it at, so the years make the whole (MA-496). */
function loanHistory(d: StubDebt, l: ReturnType<typeof loanOf>, terms: string): { history?: History } {
	const word = d.ccy === 'INR' ? 'EMI' : 'Payment';
	const paid: [day: string, what: string, amount: number][] = [];
	for (const p of l.asPaid) {
		const lumps = (d.overpaid ?? []).filter(([day]) => day.slice(0, 7) === p.month);
		for (const [day, amount] of lumps) paid.push([day, 'Overpaid', amount]);
		paid.push([endDay(d, p.month), word, p.interest + p.principal - sum(lumps.map(([, amount]) => amount))]);
	}
	if (paid.length === 0) return {};
	paid.sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0));
	const n = count(l.asPaid.length, word === 'EMI' ? 'EMI' : 'payment');
	const rows = paid.map(([day, what, amount]) =>
		historyRow(`${day}.${what.toLowerCase()}`, day, what, fig(amount, d.ccy))
	);
	const paidBy = (i: number) => Math.round(sum(paid.slice(i).map(([, , amount]) => amount)));
	const cameTo = (of: readonly HistoryRow[]) => {
		const at = rows.findIndex((r) => r === of[0]);
		return [{ fig: fig(paidBy(at) - paidBy(at + of.length), d.ccy) }, { text: ' paid' }];
	};
	return {
		history: historyOf(rows, cameTo, {
			open: `Show all ${n}`,
			title: `Every ${word === 'EMI' ? 'EMI' : 'payment'}`,
			sub: [{ text: `${n}: ` }, ...cameTo(rows)],
			worked: {
				title: 'Worked out from the loan’s terms',
				text: [{ fig: fig(d.principal ?? 0, d.ccy), strong: true }, { text: ` at ${terms}` }]
			},
			foot: []
		})
	};
}

function loanSections(h: StubHousehold, d: StubDebt, head: DisplayCurrency, admin: boolean) {
	if (d.first_payment === undefined || d.principal === undefined) return undatedSections(h, d, head, admin);
	const l = loanOf(h, d);
	const c = last(h, d.id);
	const inr = d.ccy === 'INR';
	const pay = d.payment ?? 0;
	const made = d.payments_made ?? 0;
	const term = d.term_months ?? l.plan.length;
	const years = Math.round(term / 12);
	const firstDay = endDay(d, l.first);
	const ends = endDay(d, l.lastMonth);
	const beside = (n: number) => besideFig(n, d.ccy, head, h.rates);
	const asideWords = c ? 'after the correction' : admin ? 'tap the rate to correct it' : 'as recorded';
	const rateEdit = admin
		? {
				edit: {
					recordId: d.id,
					field: 'rate',
					kind: 'rate' as const,
					label: 'Rate, a year',
					current: String(Number(((d.rate ?? 0) * 100).toFixed(2))),
					unit: '%',
					note: 'Save writes a correction with its audit row. The end date and the interest left follow from the rate; the EMI stays as recorded.'
				}
			}
		: {};
	const over = overOf(h, d);
	const taken = isTaken(h, d);
	const fixed = over ? undefined : FIXED_UNTIL[d.id];
	const near = ends <= `${String(Number(h.today.slice(0, 4)) + 3)}${h.today.slice(4)}`;
	const end = endSaid(
		h,
		d,
		l,
		l.open
			? 'its payment does not clear it, and no payoff is on record'
			: fixed
				? `the plan said ${monthYear(`${l.plan.at(-1)?.month ?? l.lastMonth}-01`)}`
				: clearedAtPayoff(h, d)
					? 'the planned payoff'
					: `the ${ordinal(made + l.left.length)} ${inr ? 'EMI' : 'payment'}, ${dayLabel(ends, true)}`,
		near ? dayLabel(ends, true) : undefined
	);
	const endStat = end.stat ? [end.stat] : [];
	const stats: Stat[] = [];
	const payBeside = beside(pay);
	stats.push({
		id: 'payment',
		label: inr ? 'EMI' : 'Payment',
		fig: fig(pay, d.ccy),
		note: over
			? RAN
			: `on the ${ordinal(d.payment_day ?? 1)}${payBeside ? ` · ${formatMoney(payBeside.amount, head, { whole: true })}` : ''} · ${d.autopay ? 'autopay' : 'not autopay'}`
	});
	stats.push({
		id: 'rate',
		label: 'Rate',
		text: rate(d.rate ?? 0),
		note: fixed ? `fixed until ${dayLabel(fixed, true)}` : inr ? 'a year' : 'fixed',
		...rateEdit
	});
	const ilBeside = beside(l.interestLeft);
	if (over || l.open) stats.push(...endStat);
	else if (fixed) {
		stats.push(
			{ id: 'then', label: 'Then', text: 'Variable', note: 'the lender’s rate, not known yet' },
			...endStat,
			{
				id: 'below',
				label: 'Below plan',
				fig: fig(l.planBalance - d.balance, d.ccy),
				note: 'than the original schedule'
			},
			{
				id: 'interest',
				label: 'Interest left',
				fig: fig(l.interestLeft, d.ccy),
				note: `at ${rate(d.rate ?? 0)} throughout`
			}
		);
	} else if (inr) {
		stats.push(
			...endStat,
			{
				id: 'interest',
				label: 'Interest left',
				fig: fig(l.interestLeft, d.ccy),
				note: `at ${rate(d.rate ?? 0)}${ilBeside ? ` · ${formatMoney(ilBeside.amount, head, { whole: true })}` : ''}`
			},
			{ id: 'paid', label: 'Interest paid', fig: fig(l.interestPaid, d.ccy), note: `since ${monthYear(firstDay)}` },
			{
				id: 'repaid',
				label: 'Repaid',
				fig: fig((d.principal ?? 0) - d.balance, d.ccy),
				note: `of ${money(d.principal ?? 0, d.ccy)}`
			}
		);
	} else if (taken) {
		stats.push(...endStat, {
			id: 'interest',
			label: 'Interest left',
			fig: fig(l.interestLeft, d.ccy),
			note: `if it is cleared in ${monthYear(ends)}`
		});
	} else {
		stats.push(
			{
				id: 'interest',
				label: 'Interest left',
				fig: fig(l.interestLeft, d.ccy),
				note: `over ${count(l.left.length, 'payment')}`
			},
			{
				id: 'frees',
				label: 'Then frees',
				fig: fig(pay, d.ccy),
				note: `a month, from ${monthYear(`${addMonths(l.lastMonth, 1)}-01`)}`
			}
		);
	}
	const overpaid = d.overpaid?.[0];
	const borrowed = `Of ${money(d.principal, d.ccy)} borrowed at ${rate(d.rate ?? 0)} over ${count(years, 'year')}`;
	const then = overpaid
		? `, and ${money(overpaid[1], d.ccy)} overpaid on ${dayLabel(overpaid[0], true)}`
		: over || l.open || taken
			? ''
			: `, ${String(l.left.length)} to go`;
	const line = [
		inr
			? `${borrowed}, EMIs from ${dayLabel(firstDay, true)}. ${String(made)} EMIs paid, ${overpaid ? 'with prepayments' : 'no prepayments'}.`
			: `${borrowed}, payments from ${dayLabel(firstDay, true)}. ${count(made, 'payment')} made${then}.`,
		...(over ? [`${over.text}.`] : [])
	].join(' ');
	const chips: RecChip[] = [
		...(over || l.open || taken
			? []
			: [
					{
						tone: 'add' as const,
						icon: 'circle-check',
						text: l.ahead > 0 ? `${count(l.ahead, 'month')} ahead of plan` : 'On its original plan'
					}
				]),
		end.chip
	];
	const nextDay = endDay(d, l.next);
	const events: DatedRow[] = [];
	if (!over)
		events.push({
			id: 'next',
			icon: d.autopay ? 'calendar-clock' : 'bell',
			title: `Next: ${dayLabel(nextDay)}`,
			note: d.autopay
				? d.kind === 'mortgage'
					? 'autopay, assumed paid after a grace period'
					: 'autopay'
				: `MyPaisa asks: was ${monthName(nextDay)}’s EMI paid?`,
			chip: d.autopay ? { tone: 'info', text: 'Next' } : { tone: 'info', text: 'Due' },
			fig: fig(pay, d.ccy)
		});
	const lastPaid = endDay(d, l.asPaid.at(-1)?.month ?? l.first);
	events.push({
		id: 'last',
		icon: 'calendar-check',
		title: `${inr ? 'EMI' : 'Payment'} · ${dayLabel(lastPaid, true)}`,
		note: over
			? 'the last on record'
			: inr
				? `paid, ${h.member(d.owners[0]?.[0] ?? '')?.name ?? 'an admin'} tapped Paid on the check-in`
				: d.kind === 'mortgage'
					? 'autopay, in the weekly digest'
					: 'autopay, in this week’s digest',
		fig: fig(pay, d.ccy)
	});
	if (inr) {
		events.push({
			id: 'before',
			icon: 'calendar-check',
			title: `EMI · ${dayLabel(endDay(d, addMonths(l.asPaid.at(-1)?.month ?? l.first, -1)), true)}`,
			note: 'paid',
			fig: fig(pay, d.ccy)
		});
	}
	if (overpaid) {
		const plan = sum(l.plan.map((p) => p.interest));
		const actual = sum([...l.asPaid, ...l.left].map((p) => p.interest));
		events.push({
			id: 'overpaid',
			icon: 'arrow-down-to-line',
			title: `Overpaid · ${dayLabel(overpaid[0], true)}`,
			note: `shortened the term by ${count(l.ahead, 'month')}; saves ${money(plan - actual, d.ccy)} in interest`,
			fig: fig(overpaid[1], d.ccy)
		});
	}
	if (fixed) {
		events.push({
			id: 'fixed',
			icon: 'calendar-range',
			title: `Fixed rate ends · ${dayLabel(fixed, true)}`,
			note: 'a dated change of terms; on the Projection as a milestone',
			text: 'to come'
		});
	}
	if (d.planned_payoff && clearedAtPayoff(h, d) && !over) events.push(payoffRow(h.today, d, d.planned_payoff));
	events.push({
		id: 'first',
		icon: 'flag',
		title: inr ? `Borrowed · first EMI ${dayLabel(firstDay, true)}` : `First payment · ${dayLabel(firstDay, true)}`,
		note: inr
			? `at ${rate(d.rate ?? 0)} over ${count(years, 'year')}`
			: `${count(years, 'year')} at ${rate(d.rate ?? 0)}`,
		fig: fig(d.principal ?? 0, d.ccy)
	});
	const pays = inr ? 'EMI' : 'payment';
	/** What the figures are worked out from, and what is only taken. */
	const statsNote = (): string => {
		const fixedNote = fixed
			? ` Interest left counts ${rate(d.rate ?? 0)} after the fixed rate ends, since the lender’s variable rate is not known yet.`
			: '';
		if (l.open) return `The ${pays} is worked out from the terms, so it is not edited itself.`;
		if (taken)
			return `The ${pays} is worked out from the terms, so it is not edited itself. The planned payoff on record, ${monthYear(d.planned_payoff ?? ends)}, ${payoffGone(h.today, d) ? 'has passed' : 'is this month'}: what is left is taken as cleared in ${monthYear(ends)} until a new one is recorded.${fixedNote}`;
		if (clearedAtPayoff(h, d))
			return `The ${pays} is worked out from the terms, so it is not edited itself, and the end is the planned payoff on record: what is left is cleared then.${fixedNote}`;
		const both = `The ${pays} and the end date are worked out from the terms, so they are not edited themselves`;
		if (fixed) return `${both}.${fixedNote}`;
		return `${both}: correct the rate ${inr ? 'or the balance ' : ''}and they follow.`;
	};
	const sections: SheetSection[] = [
		{ kind: 'chart', chart: balanceChart(h, d, l) },
		{
			kind: 'stats',
			title: d.kind === 'mortgage' ? 'The mortgage' : 'The loan',
			aside: asideWords,
			cols: stats.length === 4 ? 4 : 3,
			stats,
			...(over ? {} : { note: statsNote(), noteIcon: 'square-function' })
		}
	];
	if (inr) {
		const split = byYear(d, l, h.today);
		sections.push({
			kind: 'bars',
			title: 'Interest and principal, by year',
			aside: 'faded: the schedule ahead',
			years: split.bars,
			stats: split.stats,
			note: split.note
		});
		const ifs = over ? undefined : whatIfs(h, d, l);
		if (ifs) sections.push(ifs);
	}
	sections.push({
		kind: 'events',
		title: 'Events',
		aside: inr ? `${String(made)} EMIs paid` : `${count(made, 'payment')} made`,
		rows: events,
		...loanHistory(d, l, `${rate(d.rate ?? 0)} over ${count(years, 'year')}`)
	});
	sections.push(
		inr
			? {
					kind: 'files',
					aside: '1 file',
					rows: [
						{
							name: `HDFC statement, ${monthYear(lastPaid)}.pdf`,
							note: `PDF · the balance after the ${dayParts(lastPaid).day} ${dayParts(lastPaid).month} EMI`
						}
					]
				}
			: {
					kind: 'files',
					aside: 'none yet',
					rows: [],
					empty: `No files yet. ${d.kind === 'mortgage' ? 'A mortgage' : 'A loan'} statement sent in the chat is kept with this record, and opens from here.`
				}
	);
	const on = onWords(h, d);
	return {
		line,
		chips,
		sections,
		sub: [on, on ? uncapital(end.sub) : end.sub].filter(Boolean).join(' · '),
		savedText: savedOf(h, d, c)
	};
}

function cardSheet(h: StubHousehold, d: StubDebt) {
	const s = d.statement;
	const card = cardSection(h, d);
	const next = nextStatement(d);
	const [clear, soon] = [d.balance <= 0, nextSaid(h.today, d)];
	const done = (text: string): RecChip => ({ tone: 'add', icon: 'circle-check', text });
	const stats: Stat[] = s
		? [
				{ id: 'statement', label: 'Statement', fig: fig(s.balance, d.ccy), note: s.date ? dayLabel(s.date) : '' },
				{ id: 'minimum', label: 'Minimum', fig: fig(s.minimum ?? 0, d.ccy), note: `due ${dayLabel(s.due)}` },
				{
					id: 'paid',
					label: 'Paid',
					fig: fig(clear ? Math.max(0, s.balance) : 0, d.ccy),
					note: s.balance <= 0 ? 'nothing to pay' : clear ? 'in full' : 'not yet'
				},
				...(next
					? [
							{
								id: 'next',
								label: 'Next statement',
								text: dayLabel(next.date),
								note: `${notInYet(h.today, next) ? 'not in yet; ' : ''}${dueSaid(h.today, next)}`
							}
						]
					: [])
			]
		: [];
	const events = [...card.rows]
		.reverse()
		.map((r) => (r.note.endsWith(ASKS) ? { ...r, note: `${r.note}: in full, the minimum, or part?` } : r));
	return {
		line: `${card.lead} ${card.text}`,
		chips: [
			...(d.balance < 0 ? [done('In credit')] : []),
			...(paidInFull(d) ? [done('Paid in full')] : d.balance === 0 ? [done('Nothing owed')] : []),
			...(soon ? [{ tone: 'neutral' as const, icon: 'calendar', text: capital(soon) }] : [])
		],
		sections: [
			{
				kind: 'stats',
				title: 'The last statement',
				aside: 'from the statement',
				cols: 4,
				stats,
				note: 'A card has no end date and no pencil: its balance, due date and minimum come from each statement, sent in the chat.',
				noteIcon: 'info'
			},
			{ kind: 'events', title: 'Events', aside: count(events.length, 'event'), rows: events },
			{
				kind: 'files',
				aside: 'none yet',
				rows: [],
				empty: 'No files yet. A card statement sent in the chat is kept with this record, and opens from here.'
			}
		] satisfies SheetSection[],
		sub: [d.balance < 0 ? 'In credit today' : clear ? 'Clear today' : 'Owed today', soon].filter(Boolean).join(' · ')
	};
}

export function buildDebtSheet(h: StubHousehold, id: string, head: DisplayCurrency): RecordSheet {
	const d = h.debts.find((x) => x.id === id) ?? h.staleDebts.find((x) => x.id === id);
	const admin = isAdmin(h);
	if (!d) {
		return {
			id,
			kind: 'debt',
			missing: true,
			over: '',
			title: 'Not found',
			// MA-217 Q3: never "Illustrative figures" on Debts, the missing sheet included.
			sub: '',
			value: fig(0, head),
			chips: [],
			sections: [],
			admin,
			ask: '',
			update: ''
		};
	}
	const name = nameOf(d);
	const beside = besideFig(d.balance, d.ccy, head, h.rates);
	const built = isLoan(d) ? loanSections(h, d, head, admin) : { ...cardSheet(h, d), savedText: undefined };
	const statsAt = built.sections.findIndex((s) => s.kind === 'stats');
	return {
		id: d.id,
		kind: 'debt',
		over: `${kindWord(d.kind)} · ${COUNTRY_WORD[d.country]} · ${whoseSplit(h, d.owners)}`,
		title: name,
		sub: built.sub,
		value: fig(d.balance, d.ccy),
		...(beside ? { alt: beside } : {}),
		valueNote: isLoan(d) ? 'left to pay' : d.balance < 0 ? 'in credit' : 'owed today',
		line: built.line,
		chips: built.chips,
		...(built.savedText ? { saved: { ...built.savedText, at: 'section' as const, section: statsAt } } : {}),
		// MA-452: the key details just above Files, or last on a sheet with none.
		sections: beforeFiles(built.sections, keyDetails(d, 'debt', admin)),
		admin,
		...(admin ? {} : { lock: lockLine(h) }),
		ask: `Ask about ${name}`,
		update: `Update ${name}`
	};
}
