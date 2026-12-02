/** The Debts page and one loan's sheet from the stub household (MA-214; board Web v4 · Assets and debts 1a, item b):
 * the loans and the card with how much of each is repaid, what is coming up, and beside them what we owe and how it
 * runs off; a loan's sheet is its balance against its plan, its terms, interest against principal by year, the
 * prepayment what-ifs, its events and files. Every figure is worked out from the figure set's terms by the schedules in
 * `loans.ts`, as the engine would; the words are the board's. The api's debts read replaces this. */
import { formatMoney } from '#lib/formatting/money.ts';
import { auditLine } from '#lib/wealth/edit.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type {
	BarYear,
	DatedRow,
	DebtsPage,
	GroupRest,
	LineChart,
	ListGroup,
	ListRow,
	OweRow,
	RecChip,
	RecordSheet,
	RunoffChart,
	SheetSection,
	Stat
} from '#lib/wealth/records.ts';
import { dot, points, xTicks, yTicks, type Axis } from './charts.ts';
import { dayLabel, dayParts } from './dates.ts';
import { linkedIds, type StubDebt, type StubHousehold, type StubRecordCorrection } from './household.ts';
import { addMonths, monthsFrom, paymentFor, schedule, type Payment } from './loans.ts';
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
	totalIn,
	viewWords,
	whoseWords
} from './record-parts.ts';
import { MONEY_WORDS } from './rates.ts';
import { HOUSEHOLD, largestRemainder, toGbp, weight, type View } from './sums.ts';

/** When a loan's fixed rate ends, as its terms say it (the mortgage's "fixed to 30 Jun 2028"). */
const FIXED_UNTIL: Record<string, string> = { mortgage: '2028-06-30' };
/** What a loan is called inside a sentence. */
const SHORT: Record<string, string> = { mortgage: 'mortgage', car: 'car loan', hdfc: 'HDFC' };
const OWN_SHORT: Record<string, string> = { mortgage: 'the mortgage', car: 'car loan', hdfc: 'HDFC loan' };

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const rate = (r: number) => `${String(Number((r * 100).toFixed(2)))}%`;
const money = (n: number, ccy: StubDebt['ccy']) => formatMoney(String(Math.round(n)), ccy, { whole: true });
const monthYear = (day: string) => `${dayParts(day).month} ${day.slice(0, 4)}`;
const ordinal = (n: number) =>
	`${String(n)}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

const isLoan = (d: StubDebt) => d.kind !== 'credit_card';

/** MA-381 (board Web v5 · Lists 1a): an opened kind shows its eight largest, five under 600 px, then the rest in one
 * line and "Show all"; up to twelve debts the page lists them all under their kinds. */
export const DEBT_SHOW_WIDE = 8;
export const DEBT_SHOW_NARROW = 5;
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
	const restAfter = (first: number): GroupRest | undefined => {
		const left = items.length - first;
		if (left <= 0) return undefined;
		const firstPart = Math.round(sum(items.slice(0, first).map(shown)));
		return {
			label: `The other ${String(left)} ${left === 1 ? k.noun.one : k.noun.many}`,
			total: fig(Math.max(0, kindTotal - firstPart), head)
		};
	};
	const wide = restAfter(DEBT_SHOW_WIDE);
	const narrow = restAfter(DEBT_SHOW_NARROW);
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
		rows,
		...(wide || narrow ? { rest: { ...(wide ? { wide } : {}), ...(narrow ? { narrow } : {}) } } : {}),
		...(narrow ? { all: { label: `Show all ${String(items.length)} ${k.noun.many}`, href: `/debts/kind/${id}` } } : {})
	};
}

/** A loan worked out from its terms: its history as paid, what is left from today, and its original plan. */
export function loanOf(h: StubHousehold, d: StubDebt) {
	const first = (d.first_payment ?? h.today).slice(0, 7);
	const extra = new Map((d.overpaid ?? []).map(([day, amount]) => [day.slice(0, 7), amount]));
	const r = d.rate ?? 0;
	const payment = d.payment ?? 0;
	const made = d.payments_made ?? 0;
	const asPaid = schedule(d.principal ?? d.balance, r, payment, first, extra).slice(0, made);
	const next = addMonths(first, made);
	const left = schedule(d.balance, r, payment, next);
	const plan = schedule(d.principal ?? d.balance, r, payment, first);
	const interestLeft = sum(left.map((p) => p.interest));
	return {
		first,
		next,
		asPaid,
		left,
		plan,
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
				? view === h.me
					? 'Your half'
					: `${h.member(view)?.name ?? view}’s half`
				: '';
	if (!isLoan(d)) {
		const paid = d.balance === 0 ? 'paid in full' : `${money(d.balance, d.ccy)} on the statement`;
		const next = d.next_statement ? ` · next statement ${dayLabel(d.next_statement.date)}` : '';
		const line = [who, paid].filter(Boolean).join(' · ');
		return `${line.charAt(0).toUpperCase()}${line.slice(1)}${next}`;
	}
	const pay = d.payment === undefined ? '' : `${money(d.payment * w, d.ccy)} a month`;
	const ends = d.ends ? `ends ${monthYear(d.ends)}` : '';
	return [who, pay, ends].filter(Boolean).join(' · ');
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
	const rows: DatedRow[] = [];
	for (const d of h.debts) {
		const w = weight(d.owners, view);
		if (w === 0) continue;
		if (isLoan(d) && d.payment !== undefined) {
			const day = endDay(
				d,
				addMonths(h.today.slice(0, 7), (d.payment_day ?? 1) <= Number(h.today.slice(8, 10)) ? 1 : 0)
			);
			const who = h.member(d.owners[0]?.[0] ?? '')?.name ?? '';
			rows.push({
				id: d.id,
				icon: d.autopay ? 'calendar' : 'bell',
				title: `${dayLabel(day)} · ${d.id === 'hdfc' ? 'HDFC EMI' : (nameOf(d).split(' · ')[0] ?? '')}`,
				note: d.autopay
					? d.kind === 'mortgage'
						? `autopay, assumed paid after a grace period${w < 1 ? ', at this half' : ''}`
						: 'autopay'
					: `MyPaisa asks ${who}: was ${dayParts(day).month === 'Nov' ? 'November' : dayParts(day).month}’s EMI paid?`,
				fig: fig(d.payment * w, d.ccy)
			});
		} else if (d.next_statement) {
			rows.push({
				id: d.id,
				icon: 'bell',
				title: `${dayLabel(d.next_statement.due)} · ${nameOf(d)} bill`,
				note: `MyPaisa asks: in full, the minimum, or part? The amount comes from the ${dayLabel(d.next_statement.date)} statement`
			});
		}
	}
	return rows.sort((a, b) => order(h, a.id) - order(h, b.id));
}

function order(h: StubHousehold, id: string): number {
	const d = h.debts.find((x) => x.id === id);
	if (!d) return 0;
	if (d.next_statement && !isLoan(d)) return Number(d.next_statement.due.slice(8, 10)) + 0.5;
	return d.payment_day ?? 0;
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
	if (s && d.balance === 0) {
		rows.push({
			id: 'paid',
			icon: 'circle-check',
			title: `Paid in full · ${dayLabel(s.due)}`,
			note: 'from Monzo, a transfer, not spending',
			fig: fig(s.balance, d.ccy, '−')
		});
	}
	if (d.next_statement) {
		rows.push({
			id: 'next',
			icon: 'calendar-clock',
			title: `Next statement · ${dayLabel(d.next_statement.date)}`,
			note: `due ${dayLabel(d.next_statement.due)}; MyPaisa asks then`,
			chip: { tone: 'info', text: 'Next' },
			text: 'to come'
		});
	}
	return {
		title: nameOf(d),
		aside: 'revolving',
		lead: d.balance === 0 ? 'Clear today.' : 'Owed today.',
		text:
			s && d.balance === 0 && s.date
				? `The ${dayLabel(s.date)} statement’s ${money(s.balance, d.ccy)} was paid in full on ${dayLabel(s.due)}, so nothing is owed and no interest is charged.`
				: `${money(d.balance, d.ccy)} is on the statement.`,
		rows,
		foot: 'A card has no end date: its balance, due date and minimum come from each statement.'
	};
}

function runoff(h: StubHousehold, view: View, head: DisplayCurrency, total: number): RunoffChart {
	const loans = h.debts.filter((d) => isLoan(d) && weight(d.owners, view) > 0 && d.balance > 0);
	const worked = loans.map((d) => ({ d, w: weight(d.owners, view), l: loanOf(h, d) }));
	const lastMonth =
		worked
			.map((x) => x.l.lastMonth)
			.sort()
			.at(-1) ?? h.today.slice(0, 7);
	const months = monthsFrom(h.today, lastMonth);
	const owedAt = (k: number) =>
		sum(
			worked.map(({ d, w, l }) => {
				const month = addMonths(h.today.slice(0, 7), k);
				const paid = l.left.filter((p) => p.month <= month);
				const left = paid.length === 0 ? d.balance : (paid.at(-1)?.balance ?? 0);
				return inHead(left * w, d.ccy, head, h.rates);
			})
		);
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
		.filter((x) => x.l.lastMonth < lastMonth)
		.sort((a, b) => a.l.lastMonth.localeCompare(b.l.lastMonth));
	const startYear = Number(h.today.slice(0, 4));
	const lastYear = Number(lastMonth.slice(0, 4));
	const years: [string, string][] = [];
	for (let y = startYear; y <= lastYear; y += 6)
		years.push([y === startYear ? h.today : `${String(y)}-01-01`, String(y)]);
	const said = ends.map(
		(x, i) =>
			`${i === 0 ? `The ${SHORT[x.d.id] ?? nameOf(x.d)} ends` : `then ${SHORT[x.d.id] ?? nameOf(x.d)}`}, ${monthYear(`${x.l.lastMonth}-01`)}`
	);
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
		aria: `What is owed from ${monthYear(h.today)} to ${monthYear(`${lastMonth}-01`)}, falling as each loan is paid`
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
	const total = totalIn(sum(mine.map(shown)), sum(mine.map(gbp)), head, h.rates);
	const what = [
		loans.length > 0 ? count(loans.length, 'loan') : '',
		cards.length > 0 ? (cards.length === 1 ? 'a card' : count(cards.length, 'card')) : ''
	]
		.filter(Boolean)
		.join(' and ');
	const onlyJoint = known !== HOUSEHOLD && mine.length > 0 && mine.every((d) => d.owners.length > 1);
	const who = known === HOUSEHOLD ? '' : `${words.who} · `;
	const day = dayLabel(h.today);
	const head_ =
		mine.length === 0
			? `No debts on record · ${day} · Illustrative figures`
			: `${who}${what.charAt(0).toUpperCase()}${what.slice(1)}${onlyJoint ? `, at ${words.half}` : ''} · ${day} · Illustrative figures`;
	const groups: ListGroup[] = [];
	const allGbp = sum(mine.map(gbp));
	const kindTotal = (items: readonly StubDebt[]) => totalIn(sum(items.map(shown)), sum(items.map(gbp)), head, h.rates);
	if (loans.length > 0) {
		const sorted = [...loans].sort((a, b) => gbp(b) - gbp(a));
		const rows = sorted.map((d) => rowOf(h, d, known, head));
		groups.push(debtGroup('loans', sorted, rows, shown, gbp, allGbp, kindTotal(loans), head));
	}
	if (cards.length > 0) {
		const rows = cards.map((d) => rowOf(h, d, known, head));
		groups.push(debtGroup('cards', cards, rows, shown, gbp, allGbp, kindTotal(cards), head));
	}

	const live = loans.filter((d) => d.balance > 0);
	const worked = live.map((d) => ({ d, w: weight(d.owners, known), l: loanOf(h, d) }));
	const monthly = totalIn(
		sum(worked.map(({ d, w }) => inHead((d.payment ?? 0) * w, d.ccy, head, h.rates))),
		sum(worked.map(({ d, w }) => toGbp((d.payment ?? 0) * w, d.ccy, h.rates))),
		head,
		h.rates
	);
	const interest = totalIn(
		sum(worked.map(({ d, w, l }) => inHead(l.interestLeft * w, d.ccy, head, h.rates))),
		sum(worked.map(({ d, w, l }) => toGbp(l.interestLeft * w, d.ccy, h.rates))),
		head,
		h.rates
	);
	const longest = [...worked].sort((a, b) => a.l.lastMonth.localeCompare(b.l.lastMonth)).at(-1);
	const cardClear = cards.length > 0 && cards.every((d) => d.balance === 0);
	const money_ = MONEY_WORDS[head].many;
	const conversion = head === 'INR' ? 'Pounds in rupees' : `Rupees in ${money_}`;
	const line = onlyJoint
		? `After the ${SHORT[longest?.d.id ?? ''] ?? 'loan'}’s last payment, at ${words.half}. No other debt is ${known === h.me ? 'yours' : words.half.startsWith('her') ? 'hers' : 'theirs'}.`
		: `After each loan’s last payment${cardClear ? '; the card is clear' : ''}.${known !== HOUSEHOLD && mine.some((d) => d.owners.length > 1) ? ` The joint mortgage at ${words.half}.` : ''} ${conversion} at ${ratePairText(h)}.`;

	const summary: DebtsPage['summary'] = {
		hero: {
			over: known === HOUSEHOLD ? `${words.owe} · Household` : words.owe,
			aside: count(mine.length, 'debt'),
			total: fig(total, head),
			line,
			parts: [
				{ id: 'month', label: 'Each month', fig: fig(monthly, head), note: count(live.length, 'loan') },
				{ id: 'interest', label: 'Interest left', fig: fig(interest, head), note: 'at today’s rates' },
				{
					id: 'free',
					label: 'Debt-free',
					text: longest ? monthYear(`${longest.l.lastMonth}-01`) : 'Today',
					note: longest ? `the ${SHORT[longest.d.id] ?? nameOf(longest.d)} ends` : 'nothing is owed'
				}
			]
		},
		runoff: runoff(h, known, head, total)
	};

	if (known === HOUSEHOLD && h.members.length > 1) {
		const per = (m: string, f: (d: StubDebt, l: ReturnType<typeof loanOf> | undefined) => number) =>
			sum(
				h.debts.map((d) =>
					inHead(
						f(d, isLoan(d) && d.balance > 0 ? loanOf(h, d) : undefined) * weight(d.owners, m),
						d.ccy,
						head,
						h.rates
					)
				)
			);
		const owes = largestRemainder(
			h.members.map((m) => per(m.id, (d) => d.balance)),
			total
		);
		const months = largestRemainder(
			h.members.map((m) => per(m.id, (d, l) => (l ? (d.payment ?? 0) : 0))),
			monthly
		);
		const interests = largestRemainder(
			h.members.map((m) => per(m.id, (_d, l) => l?.interestLeft ?? 0)),
			interest
		);
		const rows: OweRow[] = h.members.map((m, i) => ({
			label: m.name,
			owes: fig(owes[i] ?? 0, head),
			month: fig(months[i] ?? 0, head),
			interest: fig(interests[i] ?? 0, head)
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
			const his = m.name === 'Asha' ? 'her' : 'his';
			const items = own.map((d) =>
				d.owners.length > 1
					? own.length === 1
						? `${his} half of the ${SHORT[d.id] ?? 'loan'}`
						: `half the ${SHORT[d.id] ?? 'loan'}`
					: `${his} ${OWN_SHORT[d.id] ?? nameOf(d)}`
			);
			return `${m.name}’s are ${listWords(items)}`;
		});
		const fixed = live.find((d) => FIXED_UNTIL[d.id]);
		summary.byMember = {
			rows,
			note: `${theirs.join('; ')}. Each figure is rounded so the two members add to the household.${
				fixed
					? ` Interest left counts the ${SHORT[fixed.id] ?? 'loan'} at ${rate(fixed.rate ?? 0)} after its fixed rate ends on ${dayLabel(FIXED_UNTIL[fixed.id] ?? '', true)}, since the lender’s variable rate is not known yet.`
					: ''
			}`
		};
	} else {
		const joint = mine.find((d) => d.owners.length > 1);
		if (joint) {
			const half = joint.balance * weight(joint.owners, known);
			summary.joint = {
				title: `The joint ${SHORT[joint.id] ?? 'loan'}`,
				aside: 'half to each',
				text: `The ${SHORT[joint.id] ?? 'loan'} is ${joint.owners.map(([m]) => `${h.member(m)?.name ?? m}’s`).join(' and ')}, half each: ${money(joint.balance, joint.ccy)} is left in all, and ${known === h.me ? 'your' : words.half.replace(' half', '').replace('her', `${h.member(known)?.name ?? ''}’s`)} half is ${money(half, joint.ccy)} of it. The household’s view shows it whole.`
			};
		}
	}
	const card = cards[0];
	if (card) summary.card = cardSection(h, card);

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
	const planEnd = l.plan.at(-1)?.month ?? l.lastMonth;
	const to = overpaid ? planEnd : l.lastMonth;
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
	const now = l.asPaid.at(-1)?.month ?? l.first;
	return {
		kind: 'line',
		value: points(axis, past),
		dashed: points(axis, ahead),
		ys: yTicks(axis, ys, d.ccy),
		scaleRight: true,
		xs: xTicks(axis, xs),
		dots: [dot(axis, `${now}-01`, d.balance, fig(d.balance, d.ccy), 'Now ')],
		legend: overpaid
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
					],
		aria: `The balance from ${monthYear(`${l.first}-01`)}, as paid, against the plan to ${monthYear(`${to}-01`)}`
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
	const monthName = dayParts(nextDay).month === 'Nov' ? 'November' : dayParts(nextDay).month;
	if (nre) {
		const lump = nre.value;
		const shorter = schedule(afterNext - lump, r, payment, nextMonth);
		const ends = shorter.at(-1)?.month ?? nextMonth;
		const sooner = rest.length - shorter.length;
		rows.push({
			id: 'nre',
			icon: 'piggy-bank',
			title: `Put in the NRE savings, ${money(lump, d.ccy)}, with ${monthName}’s EMI`,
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
		note: `What-ifs only: nothing changes unless ${who} says so in the chat. A prepayment shortens the term unless he asks for a lower EMI, India’s default; no prepayment charge is assumed. The FD’s own outcome is still to be asked.`
	};
}

function loanSections(h: StubHousehold, d: StubDebt, head: DisplayCurrency, admin: boolean) {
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
	const fixed = FIXED_UNTIL[d.id];
	const stats: Stat[] = [];
	const payBeside = beside(pay);
	stats.push({
		id: 'payment',
		label: inr ? 'EMI' : 'Payment',
		fig: fig(pay, d.ccy),
		note: `on the ${ordinal(d.payment_day ?? 1)}${payBeside ? ` · ${formatMoney(payBeside.amount, head, { whole: true })}` : ''} · ${d.autopay ? 'autopay' : 'not autopay'}`
	});
	stats.push({
		id: 'rate',
		label: 'Rate',
		text: rate(d.rate ?? 0),
		note: fixed ? `fixed until ${dayLabel(fixed, true)}` : inr ? 'a year' : 'fixed',
		...rateEdit
	});
	const ilBeside = beside(l.interestLeft);
	if (fixed) {
		stats.push(
			{ id: 'then', label: 'Then', text: 'Variable', note: 'the lender’s rate, not known yet' },
			{
				id: 'ends',
				label: 'Ends',
				text: monthYear(ends),
				note: `the plan said ${monthYear(`${l.plan.at(-1)?.month ?? l.lastMonth}-01`)}`
			},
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
			{
				id: 'ends',
				label: 'Ends',
				text: monthYear(ends),
				note: `the ${ordinal(made + l.left.length)} EMI, ${dayLabel(ends, true)}`
			},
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
	const line = inr
		? `Of ${money(d.principal ?? 0, d.ccy)} borrowed at ${rate(d.rate ?? 0)} over ${String(years)} years, EMIs from ${dayLabel(firstDay, true)}. ${String(made)} EMIs paid, ${overpaid ? 'with prepayments' : 'no prepayments'}.`
		: `Of ${money(d.principal ?? 0, d.ccy)} borrowed at ${rate(d.rate ?? 0)} over ${String(years)} years, payments from ${dayLabel(firstDay, true)}. ${count(made, 'payment')} made, ${
				overpaid
					? `and ${money(overpaid[1], d.ccy)} overpaid on ${dayLabel(overpaid[0], true)}`
					: `${String(l.left.length)} to go`
			}.`;
	const near = ends <= `${String(Number(h.today.slice(0, 4)) + 3)}${h.today.slice(4)}`;
	const chips: RecChip[] = [
		l.ahead > 0
			? { tone: 'add', icon: 'circle-check', text: `${count(l.ahead, 'month')} ahead of plan` }
			: { tone: 'add', icon: 'circle-check', text: 'On its original plan' },
		{ tone: 'neutral', icon: 'calendar', text: `Ends ${near ? dayLabel(ends, true) : monthYear(ends)}` }
	];
	const nextDay = endDay(d, l.next);
	const events: DatedRow[] = [
		{
			id: 'next',
			icon: d.autopay ? 'calendar-clock' : 'bell',
			title: `Next: ${dayLabel(nextDay)}`,
			note: d.autopay
				? d.kind === 'mortgage'
					? 'autopay, assumed paid after a grace period'
					: 'autopay'
				: `MyPaisa asks: was ${dayParts(nextDay).month === 'Nov' ? 'November' : dayParts(nextDay).month}’s EMI paid?`,
			chip: d.autopay ? { tone: 'info', text: 'Next' } : { tone: 'info', text: 'Due' },
			fig: fig(pay, d.ccy)
		}
	];
	const lastPaid = endDay(d, l.asPaid.at(-1)?.month ?? l.first);
	events.push({
		id: 'last',
		icon: 'calendar-check',
		title: `${inr ? 'EMI' : 'Payment'} · ${dayLabel(lastPaid, true)}`,
		note: inr
			? 'paid, Arun tapped Paid on the check-in'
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
	events.push({
		id: 'first',
		icon: 'flag',
		title: inr ? `Borrowed · first EMI ${dayLabel(firstDay, true)}` : `First payment · ${dayLabel(firstDay, true)}`,
		note: inr
			? `at ${rate(d.rate ?? 0)} over ${String(years)} years`
			: `${count(years, 'year')} at ${rate(d.rate ?? 0)}`,
		fig: fig(d.principal ?? 0, d.ccy)
	});
	const sections: SheetSection[] = [
		{ kind: 'chart', chart: balanceChart(h, d, l) },
		{
			kind: 'stats',
			title: d.kind === 'mortgage' ? 'The mortgage' : 'The loan',
			aside: asideWords,
			cols: stats.length === 4 ? 4 : 3,
			stats,
			note: fixed
				? `The payment and the end date are worked out from the terms, so they are not edited themselves. Interest left counts ${rate(d.rate ?? 0)} after the fixed rate ends, since the lender’s variable rate is not known yet.`
				: inr
					? 'The EMI and the end date are worked out from the terms, so they are not edited themselves: correct the rate or the balance and they follow.'
					: 'The payment and the end date are worked out from the terms, so they are not edited themselves: correct the rate and they follow.',
			noteIcon: 'square-function'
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
		const ifs = whatIfs(h, d, l);
		if (ifs) sections.push(ifs);
	}
	sections.push({
		kind: 'events',
		title: 'Events',
		aside: inr ? `${String(made)} EMIs paid` : `${count(made, 'payment')} made`,
		rows: events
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
	const linked = h.assets.find((a) => linkedIds(d.linked).includes(a.id) || (d.kind === 'mortgage' && a.id === 'home'));
	const on = linked ? (linked.id === 'pune' ? 'On the Pune flat' : `On ${linked.name}`) : '';
	return {
		line,
		chips,
		sections,
		sub: [on, `${on ? 'ends' : 'Ends'} ${monthYear(ends)}`].filter(Boolean).join(' · '),
		savedText: c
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
			: undefined
	};
}

function cardSheet(h: StubHousehold, d: StubDebt) {
	const s = d.statement;
	const card = cardSection(h, d);
	const stats: Stat[] = s
		? [
				{ id: 'statement', label: 'Statement', fig: fig(s.balance, d.ccy), note: s.date ? dayLabel(s.date) : '' },
				{ id: 'minimum', label: 'Minimum', fig: fig(s.minimum ?? 0, d.ccy), note: `due ${dayLabel(s.due)}` },
				{
					id: 'paid',
					label: 'Paid',
					fig: fig(d.balance === 0 ? s.balance : 0, d.ccy),
					note: d.balance === 0 ? `in full, ${dayLabel(s.due)}` : 'not yet'
				},
				...(d.next_statement
					? [
							{
								id: 'next',
								label: 'Next statement',
								text: dayLabel(d.next_statement.date),
								note: `due ${dayLabel(d.next_statement.due)}`
							}
						]
					: [])
			]
		: [];
	const events = [...card.rows]
		.reverse()
		.map((r) => (r.id === 'next' ? { ...r, note: `${r.note}: in full, the minimum, or part?` } : r));
	return {
		line: `${card.lead} ${card.text}`,
		chips: [
			...(d.balance === 0 ? [{ tone: 'add' as const, icon: 'circle-check', text: 'Paid in full' }] : []),
			...(d.next_statement
				? [{ tone: 'neutral' as const, icon: 'calendar', text: `Next statement ${dayLabel(d.next_statement.date)}` }]
				: [])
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
		sub: `${d.balance === 0 ? 'Clear today' : 'Owed today'}${d.next_statement ? ` · next statement ${dayLabel(d.next_statement.date)}` : ''}`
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
			sub: 'Illustrative figures',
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
		over: `${kindWord(d.kind)} · ${COUNTRY_WORD[d.country]} · ${whoseWords(h, d.owners)}`,
		title: name,
		sub: built.sub,
		value: fig(d.balance, d.ccy),
		...(beside ? { alt: beside } : {}),
		valueNote: isLoan(d) ? 'left to pay' : 'owed today',
		line: built.line,
		chips: built.chips,
		...(built.savedText ? { saved: { ...built.savedText, at: 'section' as const, section: statsAt } } : {}),
		sections: built.sections,
		admin,
		...(admin ? {} : { lock: lockLine(h) }),
		ask: `Ask about ${name}`,
		update: `Update ${name}`
	};
}
