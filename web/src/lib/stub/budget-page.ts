/** The Budget page on stub data (MA-96; board Web v4 · Budget 1a, one ledger that adds up): a month as a short ledger
 * whose lines (income, spending, the EMIs, the SIP, a pot) add up to its surplus, each opening what makes it; the
 * months so far; and the month's menu. November is open, as Arun finds it on Fri 6 Nov; October closed on Sun 1 Nov at
 * 09:02 (`budget_oct`, `statements_oct`). The review links put October back before it closed, its statements waiting,
 * partly in, or in (`?statements=`). The budget's figures are worked out from the stub household as it stands
 * (`./budget-plan.ts`), so a change made in place or in the chat is on the next read. In another currency each ledger
 * line is its pounds at the day's rate, rounded, and the surplus is the lines shown, added, as the board does; a
 * record's own figures keep their own currency. Nothing here is an engine. */
import { formatMoney } from '#lib/formatting/money.ts';
import type {
	BudgetAsk,
	BudgetAudit,
	BudgetCategory,
	BudgetChip,
	BudgetDetail,
	BudgetMonthRow,
	BudgetView,
	IncomeRow,
	LedgerLine
} from '#lib/wealth/budget.ts';
import type { Said } from '#lib/wealth/forecast.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';
import type { EditSpec } from '#lib/wealth/projection.ts';
import { HOUSEHOLD_VIEW } from '#lib/wealth/prefs.ts';
import {
	BUDGET_DAY,
	FIRST_MONTH,
	KEYS,
	OPEN_MONTH,
	categories,
	isoDay,
	keyWords,
	money,
	november,
	pay,
	rent,
	type CategoryNow
} from './budget-plan.ts';
import { dayLabel, monthsBetween } from './dates.ts';
import { amountFig } from './forecast.ts';
import plansSet from './future-plans.json';
import figures from './household.json';
import type { StubHousehold } from './household.ts';
import { GAPS, NOVEMBER, novemberPot } from './ways.ts';

/** October before it closed, for the review links: its statements waiting for the admin's Confirm, one of the two in,
 * or both in and the month not closed yet (board 14). */
export type StatementStage = 'waiting' | 'partly' | 'in';

const OCT = figures.budget_oct;
const STATEMENTS = figures.statements_oct;
const [JAN_2029] = plansSet.forecast.R2.months_2029;
const POT_YEARS = plansSet.forecast.R2.years as { to_pot?: number; from_pot?: number }[];
const SOURCE: Record<string, string> = { card: 'Barclaycard', monzo: 'Monzo' };
/** The day each EMI is taken, as October's statement shows them and the HDFC check-in (`statements_oct.recognised`). */
const EMI_DAY: Record<string, number> = { mortgage: 1, car: 20, hdfc: 5 };
const SIP_DAY = 10;
const NUMBERS = [
	'No',
	'One',
	'Two',
	'Three',
	'Four',
	'Five',
	'Six',
	'Seven',
	'Eight',
	'Nine',
	'Ten',
	'Eleven',
	'Twelve'
];
const MONTH_NAMES = [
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

const t = (text: string): Said => ({ text });
const f = (fig: Fig): Said => ({ fig });
const curly = (s: string) => s.replace(/'/g, '’');
const pct = (r: number) => `${(Math.round(r * 1000) / 10).toFixed(1)}%`;
const own = (n: number, ccy: 'GBP' | 'INR' = 'GBP', pre = ''): Fig => amountFig(n, ccy, pre);

/** "2026-11" as "November 2026", or "November" alone. */
function monthName(id: string, withYear = true): string {
	const name = MONTH_NAMES[Number(id.slice(5, 7)) - 1] ?? '';
	return withYear ? `${name} ${id.slice(0, 4)}` : name;
}

const nextMonth = (id: string) => {
	const [y = 0, m = 1] = id.split('-').map(Number);
	return m === 12 ? `${String(y + 1)}-01` : `${String(y)}-${String(m + 1).padStart(2, '0')}`;
};

interface Statement {
	date: string;
	merchant: string;
	amount_gbp: number;
	category: string;
	source: string;
}

/** October's spending lines as the stage has them in: Monzo's alone while one statement is in, both once in. */
function linesIn(stage: StatementStage | undefined): Statement[] {
	if (stage === 'waiting') return [];
	const monzo = STATEMENTS.monzo_current_oct.spend_lines;
	return stage === 'partly' ? monzo : [...STATEMENTS.barclaycard_nov.lines, ...monzo];
}

/** How the page reads money in the currency asked for. */
function display(h: StubHousehold, currency: DisplayCurrency) {
	const rate = currency === 'GBP' ? 1 : currency === 'INR' ? h.fx : Number(h.rates.perPound[currency]);
	const word = { GBP: 'pounds', INR: 'rupees', USD: 'dollars', EUR: 'euros' }[currency];
	const shown = formatMoney(currency === 'GBP' ? '1' : h.rates.perPound[currency], currency, { whole: false });
	const at = currency === 'GBP' ? '' : `£1 = ${shown}`;
	return {
		/** A ledger line's pounds in the currency asked for, rounded once. */
		line: (gbp: number) => Math.round(gbp * rate),
		fig: (n: number, pre = '') => amountFig(n, currency, pre),
		/** "in pounds", "in rupees at £1 = ₹112.50". */
		words: currency === 'GBP' ? 'in pounds' : `in ${word} at ${at}`,
		/** For the head: "£1 = ₹112.50, Fri 23 Oct". */
		head: currency === 'GBP' ? '' : `${at}, ${dayLabel(h.rates.day)}`,
		gbp: currency === 'GBP'
	};
}

/** Whose lines the view shows: the household's, or one member's own and their share of the joint ones. */
function whose(h: StubHousehold, view: string) {
	const member = view !== HOUSEHOLD_VIEW ? h.member(view) : undefined;
	/** The spending plan, the statements and the pot are kept under the first admin, who set them. */
	const holder = h.members.find((m) => m.admin)?.id ?? h.me;
	const share = (owners: readonly (readonly [string, number])[]) =>
		member ? (owners.find(([id]) => id === member.id)?.[1] ?? 0) / 100 : 1;
	return { member, holder, share, spends: !member || member.id === holder };
}

const chipOf = (actual: number, plan: number, fig: (n: number) => Fig, short: boolean): BudgetChip => {
	const gap = actual - plan;
	if (gap === 0) return { text: [t(short ? 'on plan' : 'on its plan')], tone: 'neutral' };
	return {
		text: [t(gap > 0 ? '▲ ' : '▼ '), f(fig(Math.abs(gap))), t(gap > 0 ? ' above plan' : ' below plan')],
		tone: gap > 0 ? 'add' : 'neutral'
	};
};

interface MonthFigures {
	id: string;
	open: boolean;
	/** The lines in pounds, for the view; `spend` is what is in, `plan` the spending plan. */
	income: { name: string; amount: number }[];
	rentGbp: number;
	rentInr: number;
	plan: number;
	spend: number;
	spendIn: boolean;
	emis: { id: string; label: string; amount: number; inr?: number }[];
	sip: number;
	pot: number;
	count: number;
}

/** A month's figures for the view, in pounds: November as it stands, October as it closed (or as the stage has it). */
function figuresOf(h: StubHousehold, id: string, view: string, stage: StatementStage | undefined): MonthFigures {
	const who = whose(h, view);
	const nov = november(h);
	const rentShare = who.member ? 0.5 : 1;
	// October's pay is the figure set's own: the pay before any change said for November.
	const income = h.members
		.filter((p) => !who.member || p.id === who.member.id)
		.map((p) => {
			const now = pay(h, p.id);
			const amount = id === OPEN_MONTH || !now?.change ? (now?.amount ?? 0) : Number(now.change.from);
			return { name: p.name, amount };
		});
	const emis = h.debts
		.filter((d) => d.payment !== undefined && d.payment > 0)
		.map((d) => {
			const share = who.share(d.owners);
			const gbp =
				(NOVEMBER.emis as Record<string, number>)[d.name.replace(/ \(.+\)$/, '')] ?? Math.round(d.payment ?? 0);
			return {
				id: d.id,
				label:
					d.kind === 'mortgage'
						? 'Mortgage'
						: d.kind === 'car_loan'
							? 'Car loan'
							: (d.name.split(' · ')[1]?.replace(/ \(.+\)$/, '') ?? d.name),
				amount: Math.round(gbp * share),
				...(d.ccy === 'INR' ? { inr: Math.round((d.payment ?? 0) * share) } : {}),
				half: share > 0 && share < 1
			};
		})
		.filter((e) => e.amount > 0);
	const sipOwned = h.assets.find((a) => a.id === 'ppfas');
	const sip = sipOwned ? Math.round(NOVEMBER.sip * who.share(sipOwned.owners)) : 0;
	const open = id === OPEN_MONTH && stage === undefined;
	const cats = categories(h);
	const plan = !who.spends ? 0 : id === OPEN_MONTH ? nov.spend : OCT.spend_plan;
	const lines = linesIn(stage);
	const spendIn = id === FIRST_MONTH && stage !== 'waiting';
	const spend = !who.spends
		? 0
		: id === OPEN_MONTH
			? nov.spend
			: stage === 'partly'
				? lines.reduce((s, l) => s + l.amount_gbp, 0)
				: stage === 'waiting'
					? OCT.spend_plan
					: OCT.spend_actual;
	return {
		id,
		open: open || stage !== undefined,
		income,
		rentGbp: Math.round(nov.rent.gbp * rentShare),
		rentInr: Math.round(nov.rent.inr * rentShare),
		plan,
		spend,
		spendIn,
		emis: emis.map(({ id: eid, label, amount, inr, half }) => ({
			id: eid,
			label: half ? `half the ${label.toLowerCase()}` : label,
			amount,
			...(inr !== undefined ? { inr } : {})
		})),
		sip,
		pot: id === OPEN_MONTH && who.spends ? nov.pot.amount : 0,
		count: id === OPEN_MONTH ? cats.length : OCT.plan.length
	};
}

/** The month's lines in the view's currency: each rounded once, and the surplus is the lines shown, added. */
function sums(m: MonthFigures, d: ReturnType<typeof display>) {
	const income = d.line(m.income.reduce((s, p) => s + p.amount, 0) + m.rentGbp);
	const spend = m.plan > 0 || m.spend > 0 ? d.line(m.spend) : 0;
	const plan = d.line(m.plan);
	const emis = d.line(m.emis.reduce((s, e) => s + e.amount, 0));
	const sip = d.line(m.sip);
	const pot = d.line(m.pot);
	return {
		income,
		spend,
		plan,
		emis,
		sip,
		pot,
		surplus: income - spend - emis - sip - pot,
		planned: income - plan - emis - sip - pot
	};
}

function incomeSub(m: MonthFigures, d: ReturnType<typeof display>, expected: boolean, member: boolean): Said[] {
	const parts: Said[] = expected ? [t('expected: ')] : [];
	m.income.forEach((p, i) => {
		parts.push(t(`${i > 0 ? ' · ' : ''}${p.name} `), f(own(p.amount)));
	});
	const rentFig = d.gbp || member ? own(m.rentGbp) : own(m.rentInr, 'INR');
	parts.push(t(member ? ' · half the Pune rent ' : ' · Pune rent '), f(rentFig));
	return parts;
}

function emisSub(m: MonthFigures, d: ReturnType<typeof display>): Said[] {
	const parts: Said[] = [];
	m.emis.forEach((e, i) => {
		const fig = !d.gbp && e.inr !== undefined ? own(e.inr, 'INR') : own(e.amount);
		parts.push(t(`${i > 0 ? ' · ' : ''}${e.label} `), f(fig));
	});
	return parts;
}

/** The pot's line and its audit row, while the way that put it in stands (MA-263). */
function potLine(h: StubHousehold, amount: Fig, admin: boolean): LedgerLine | undefined {
	const pot = novemberPot(h);
	if (!pot.way) return undefined;
	const row = pot.way.audit.find((a) => a.includes('budget changed'));
	const way = h.standingWay('floor');
	return {
		id: 'pot',
		title: 'School fees pot',
		chip: { text: [t(`added ${dayLabel(isoDay(way?.at ?? pot.way.at))}`)], tone: 'add' },
		sub: pot.paused
			? [
					t('Paused to Jun 2027 for the wedding, then '),
					f(own(NOVEMBER.to_pot)),
					t(' a month to Dec 2028; put in by a rearrangement')
				]
			: [
					f(own(NOVEMBER.to_pot)),
					t(` a month to Dec 2028, drawn ${GAPS.floor.first} to ${GAPS.floor.last}; put in by a rearrangement`)
				],
		fig: amount,
		...(row ? { audit: { text: row, ...(admin ? { undo: { kind: 'way' as const, id: pot.way.id } } : {}) } } : {})
	};
}

/** The months so far, newest first, each with its surplus in the view. */
function monthRows(h: StubHousehold, ask: BudgetAsk, stage: StatementStage | undefined): BudgetMonthRow[] {
	const d = display(h, ask.currency);
	const months = stage ? [FIRST_MONTH] : [OPEN_MONTH, FIRST_MONTH];
	return months.map((id) => {
		const m = figuresOf(h, id, ask.view, stage);
		const s = sums(m, d);
		if (id === OPEN_MONTH) {
			const fig = d.fig(s.planned);
			return {
				id,
				label: monthName(id),
				open: true,
				sub: [t(m.pot > 0 ? 'planned surplus, with the School fees pot' : 'planned surplus')],
				fig,
				menu: [t('planned surplus '), f(fig)]
			};
		}
		if (stage === 'waiting')
			return {
				id,
				label: monthName(id),
				open: true,
				sub: [t('planned surplus; its statements are waiting')],
				fig: d.fig(s.planned),
				menu: [t('planned surplus '), f(d.fig(s.planned))]
			};
		if (stage)
			return {
				id,
				label: monthName(id),
				open: true,
				sub: [t(stage === 'partly' ? 'so far; one statement is waiting' : 'so far; closes at the check-in on the 1st')],
				fig: d.fig(s.surplus),
				menu: [t('surplus so far '), f(d.fig(s.surplus))]
			};
		const gap = s.surplus - s.planned;
		const sub: Said[] =
			gap === 0
				? [t('on its plan of '), f(d.fig(s.planned))]
				: [
						t(gap > 0 ? '▲ ' : '▼ '),
						f(d.fig(Math.abs(gap))),
						t(` ${gap > 0 ? 'above' : 'below'} its plan of `),
						f(d.fig(s.planned))
					];
		return {
			id,
			label: monthName(id),
			open: false,
			sub,
			fig: d.fig(s.surplus),
			menu: [t('surplus '), f(d.fig(s.surplus))]
		};
	});
}

function planSpec(c: CategoryNow, open: boolean): EditSpec {
	const symbol = c.ccy === 'INR' ? '₹' : '£';
	return {
		target: 'plan',
		id: `plan:${c.name}`,
		kind: 'amount',
		title: `${c.name} · plan, a month`,
		field: `Rises with ${keyWords(c.key)}`,
		unit: '',
		lead: symbol,
		currency: c.ccy,
		current: String(c.plan),
		before: { fig: own(c.plan, c.ccy) },
		hint: open
			? 'From November, the open month, on. The plan and the forecast run again when you save.'
			: `From November, the open month, on; October is closed and keeps ${money(c.base?.plan ?? c.plan, c.ccy)}. The plan and the forecast run again when you save.`
	};
}

const timeIn = (at: Date) => `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;

/** The spending's categories in the month, largest plan in pounds first (MA-381: the page shows them as tiles, the
 * smallest folded into "Other N"): the plan in an open month, what came in against the plan once lines are in. */
function categoryRows(
	h: StubHousehold,
	month: string,
	stage: StatementStage | undefined,
	d: ReturnType<typeof display>,
	admin: boolean
): BudgetCategory[] {
	const cats = categories(h);
	const planOf = (c: CategoryNow) =>
		month === OPEN_MONTH ? c.gbp : (OCT.plan.find((p) => p.category === c.name)?.plan ?? c.gbp);
	const shown = (month === OPEN_MONTH ? cats : cats.filter((c) => c.base !== undefined)).sort(
		(a, b) => planOf(b) - planOf(a)
	);
	const closedLines = month === FIRST_MONTH && stage !== 'waiting';
	const lines = closedLines ? linesIn(stage) : [];
	return shown.map((c) => {
		const octPlan = planOf(c);
		const mine = lines.filter((l) => l.category === c.name).sort((a, b) => b.amount_gbp - a.amount_gbp);
		const actual = mine.reduce((s, l) => s + l.amount_gbp, 0);
		const key = keyWords(month === OPEN_MONTH ? c.key : (c.base?.key ?? c.key));
		let fig: Fig;
		let right: Said[];
		let meter: BudgetCategory['meter'];
		if (closedLines) {
			const scale = Math.max(actual, octPlan, 1);
			const gap = actual - octPlan;
			fig = own(actual);
			right =
				stage === 'partly' && actual === 0
					? [t('no lines yet')]
					: gap > 0
						? [t('▲ '), f(own(gap)), t(' over')]
						: stage === 'partly'
							? [t('so far')]
							: gap < 0
								? [t('▼ '), f(own(-gap)), t(' under')]
								: [t('on plan')];
			meter = {
				fill: Math.round((actual / scale) * 1000) / 10,
				tick: Math.round((octPlan / scale) * 1000) / 10,
				aria: `${c.name}: ${String(Math.round((actual / Math.max(octPlan, 1)) * 100))} per cent of plan`
			};
		} else {
			const plan = month === OPEN_MONTH ? c : { ...c, plan: c.base?.plan ?? c.plan, gbp: octPlan };
			fig = d.gbp || plan.ccy === 'GBP' ? own(plan.gbp) : own(plan.plan, 'INR');
			right = [t('plan')];
		}
		const by = c.asSet ? (JAN_2029?.spend as Record<string, number> | undefined)?.[c.name] : undefined;
		const chat = c.chat;
		const chip: BudgetChip | undefined =
			month !== OPEN_MONTH || !chat
				? undefined
				: chat.undone
					? { text: [t(`undone ${timeIn(chat.undone.at)}`)], tone: 'plain' }
					: { text: [t(`${chat.kind === 'add' ? 'added' : 'changed'} ${timeIn(chat.at)}`)], tone: 'add' };
		const audit: BudgetAudit | undefined =
			month !== OPEN_MONTH || !chat
				? undefined
				: chat.undone
					? { text: chat.undone.audit }
					: { text: chat.audit, ...(admin ? { undo: { kind: 'budget' as const, id: chat.id } } : {}) };
		const planFig = own(month === OPEN_MONTH ? c.plan : (c.base?.plan ?? c.plan), c.ccy);
		return {
			id: c.name,
			...(chip ? { chip } : {}),
			key,
			fig,
			right,
			...(meter ? { meter } : {}),
			plan: { fig: planFig, ...(admin ? { edit: planSpec(c, month === OPEN_MONTH) } : {}) },
			rises: {
				key: month === OPEN_MONTH ? c.key : (c.base?.key ?? c.key),
				label: key,
				...(by !== undefined ? { by: [f(own(by)), t(' a month by Jan 2029')] } : {})
			},
			...(closedLines
				? {
						lines: {
							title: `October’s lines · ${String(mine.length)}`,
							note: 'from the statements',
							rows: mine.map((l) => ({
								name: curly(l.merchant),
								sub: `${dayLabel(l.date)} · ${SOURCE[l.source] ?? l.source}`,
								fig: own(l.amount_gbp)
							})),
							...(mine.length === 0
								? {
										empty:
											stage === 'partly'
												? 'No lines yet: the Barclaycard statement is waiting.'
												: 'No lines in October.'
									}
								: {})
						}
					}
				: {}),
			...(audit ? { audit } : {}),
			...(c.inPlace ? { saved: { audit: c.inPlace.audit } } : {})
		};
	});
}

function spendingDetail(
	h: StubHousehold,
	ask: BudgetAsk,
	month: string,
	stage: StatementStage | undefined,
	admin: boolean
): BudgetDetail {
	const d = display(h, ask.currency);
	const m = figuresOf(h, month, ask.view, stage);
	const s = sums(m, d);
	const rows = categoryRows(h, month, stage, d, admin);
	const name = monthName(month, false);
	const ownCurrency = d.gbp ? '' : ' Each category keeps its own currency.';
	if (month === FIRST_MONTH && stage !== 'waiting') {
		const partly = stage === 'partly';
		const zero = rows.filter((r) => r.lines?.rows.length === 0).length;
		const barclay = STATEMENTS.barclaycard_nov.lines.length;
		const monzo = STATEMENTS.monzo_current_oct.spend_lines.length;
		return {
			line: 'spending',
			kind: 'spending',
			title: [
				t(partly ? 'Spending so far, ' : 'Spending, '),
				f(d.fig(s.spend)),
				t(' of '),
				f(d.fig(s.plan)),
				t(' planned')
			],
			note: partly
				? `Largest plan first; each bar fills to what is in so far against its plan. ${NUMBERS[zero] ?? String(zero)} categories have no lines until the Barclaycard statement is confirmed.`
				: 'Largest plan first; each bar fills to what was spent against its plan. Open a tile for its plan, what it rises with and its lines.',
			rows,
			source: partly
				? `From Monzo’s statement for October: ${String(monzo)} lines. The Barclaycard statement of ${dayLabel(STATEMENTS.barclaycard_nov.statement)} is waiting: ${String(barclay)} lines.`
				: `From the Barclaycard statement of ${dayLabel(STATEMENTS.barclaycard_nov.statement)} and Monzo’s for October: ${String(barclay + monzo)} lines.`,
			...(admin ? { keys: keyOptions() } : {})
		};
	}
	return {
		line: 'spending',
		kind: 'spending',
		title: [t('Spending plan, '), f(d.fig(s.plan)), t(' a month')],
		note:
			stage === 'waiting'
				? `Largest plan first. Actuals arrive when you confirm October’s statements in the chat. Open a tile for its plan and what it rises with.${ownCurrency}`
				: `Largest plan first. Actuals arrive when ${name}’s statements are confirmed in the chat. Open a tile for its plan and what it rises with.${ownCurrency}`,
		rows,
		...(admin ? { keys: keyOptions() } : {})
	};
}

function keyOptions() {
	return Object.entries(KEYS).map(([id, rate]) => ({
		id,
		title: id,
		sub: `${String(Math.round(rate * 1000) / 10)}% a year`
	}));
}

function incomeSpec(id: string, title: string, field: string, amount: number, ccy: 'GBP' | 'INR' = 'GBP'): EditSpec {
	return {
		target: 'plan',
		id,
		kind: 'amount',
		title,
		field,
		unit: '',
		lead: ccy === 'INR' ? '₹' : '£',
		currency: ccy,
		current: String(amount),
		before: { fig: own(amount, ccy) }
	};
}

function incomeDetail(
	h: StubHousehold,
	ask: BudgetAsk,
	month: string,
	stage: StatementStage | undefined,
	admin: boolean
): BudgetDetail {
	const d = display(h, ask.currency);
	const m = figuresOf(h, month, ask.view, stage);
	const s = sums(m, d);
	const who = whose(h, ask.view);
	const inr = (n: number): Partial<IncomeRow> =>
		ask.currency === 'INR' ? { inr: own(Math.round(n * h.fx), 'INR') } : {};
	const savedOf = (e?: { audit: string; how: string }) => (e?.how === 'in place' ? { saved: { audit: e.audit } } : {});
	const groups: { name: string; growth?: string; rows: IncomeRow[] }[] = [];
	for (const member of h.members) {
		if (who.member && who.member.id !== member.id) continue;
		const p = pay(h, member.id);
		if (!p) continue;
		const rows: IncomeRow[] = [];
		const nowSub = p.change
			? `take-home salary · from November, said in the chat ${dayLabel(BUDGET_DAY)} ${timeIn(p.change.at)}`
			: p.corrected
				? 'take-home salary, corrected in place'
				: `take-home salary, the same since ${p.since}`;
		rows.push({
			id: `${member.id}:now`,
			title: 'Now',
			sub: nowSub,
			fig: own(p.amount),
			...inr(p.amount),
			...(admin
				? { edit: incomeSpec(`income:${member.id}:now`, `${p.name}, now`, 'Take-home, a month', p.amount) }
				: {}),
			...savedOf(p.corrected)
		});
		for (const plan of h.plans) {
			if (plan.id !== 'salary_step' || plan.type !== 'income' || !plan.what.startsWith(p.name)) continue;
			rows.push({
				id: plan.id,
				title: `From ${monthName(plan.start).replace(/^(\w{3})\w*/, '$1')}`,
				sub: `planned in the chat, ${dayLabel(isoDay(plan.at))}${plan.growth ? ` · then ${plan.growth}% each April` : ''}`,
				fig: own(Number(plan.amount ?? 0)),
				plan: true
			});
		}
		for (const item of h.projection.plan_items) {
			if (item.id !== 'bonus' || !curly(item.what).startsWith(`${p.name}’s`)) continue;
			const growth = h.projection.assumptions[`salary growth ${p.name}`] ?? 0;
			rows.push({
				id: item.id,
				title: `Each ${monthName(item.when, false)} from ${item.when.slice(0, 4)}`,
				sub: `annual bonus, to ${(item.until ?? '').slice(0, 4)} · growing ${String(Math.round(growth * 1000) / 10)}% a year`,
				fig: own(item.amount),
				plan: true
			});
		}
		if (p.change) {
			const was = Number(p.change.from);
			rows.push({
				id: `${member.id}:was`,
				title: `${p.since} to Oct 2026`,
				sub: 'kept as it was',
				fig: own(was),
				...inr(was)
			});
		}
		for (const row of p.history.filter((r) => Number(r.year) < Number(p.since))) {
			rows.push({
				id: `${member.id}:${row.year}`,
				title: row.year,
				sub: 'take-home, a month',
				fig: own(row.amount),
				...inr(row.amount),
				...(admin
					? {
							edit: incomeSpec(
								`income:${member.id}:${row.year}`,
								`${p.name}, ${row.year}`,
								'Take-home, a month',
								row.amount
							)
						}
					: {}),
				...savedOf(row.corrected)
			});
		}
		groups.push({ name: p.name, growth: `▲ ${pct(p.growth).replace(/\.0%$/, '%')} a year since ${p.firstYear}`, rows });
	}
	const flat = rent(h);
	const yours = who.member ? (who.member.id === h.me ? 'your half of ' : `${who.member.name}’s half of `) : '';
	groups.push({
		name: 'Rent',
		rows: [
			{
				id: 'rent',
				title: 'Flat, Pune',
				sub: who.member
					? `rent · joint, ${yours}${money(flat.inr, 'INR')} · ${money(m.rentGbp)} in pounds`
					: `rent · joint, half each${ask.currency === 'GBP' ? ` · ${money(flat.gbp)} in pounds` : ''}`,
				fig: own(who.member ? m.rentInr : flat.inr, 'INR'),
				...(admin && !who.member
					? { edit: incomeSpec('income:rent', 'Flat, Pune', 'Rent, a month', flat.inr, 'INR') }
					: {}),
				...savedOf(flat.corrected)
			}
		]
	});
	const adminName = h.members.find((x) => x.admin)?.name ?? 'Arun';
	return {
		line: 'income',
		kind: 'income',
		title: [t('Income, '), f(d.fig(s.income)), t(' a month')],
		note: `Take-home pay, with its history and what is planned ahead. ${admin ? 'A new source of income is added in the chat.' : `Only an admin changes it; ${adminName} is one.`}${ask.currency === 'INR' ? ' Each record keeps its own currency, with its rupees under it.' : ''}`,
		groups,
		foot: 'Growth is measured by the engine from the years each of you gave.'
	};
}

function emisDetail(h: StubHousehold, ask: BudgetAsk, month: string, stage: StatementStage | undefined): BudgetDetail {
	const d = display(h, ask.currency);
	const m = figuresOf(h, month, ask.view, stage);
	const s = sums(m, d);
	const open = month === OPEN_MONTH;
	const who = whose(h, ask.view);
	const rows = h.debts
		.filter((debt) => (debt.payment ?? 0) > 0 && who.share(debt.owners) > 0)
		.map((debt) => {
			const share = who.share(debt.owners);
			const [, where] = /\((.+)\)$/.exec(debt.name) ?? [];
			const owners = debt.owners.length > 1 ? 'joint' : (h.member(debt.owners[0]?.[0] ?? '')?.name ?? '');
			const day = `${month}-${String(EMI_DAY[debt.id] ?? 1).padStart(2, '0')}`;
			const when = open ? (debt.autopay ? `${dayLabel(day)}, autopay` : `paid ${dayLabel(day)}`) : dayLabel(day);
			const gbp = Math.round(
				((NOVEMBER.emis as Record<string, number>)[debt.name.replace(/ \(.+\)$/, '')] ?? debt.payment ?? 0) * share
			);
			const inINR = debt.ccy === 'INR';
			return {
				id: debt.id,
				title: debt.name.replace(/ \(.+\)$/, ''),
				sub: [owners, where, when].filter(Boolean).join(' · '),
				fig: inINR ? own(Math.round((debt.payment ?? 0) * share), 'INR') : own(gbp),
				...(inINR ? { second: own(gbp) } : {}),
				href: '/debts' as const
			};
		});
	return {
		line: 'emis',
		kind: 'records',
		title: [t('EMIs, '), f(d.fig(s.emis)), t(' a month')],
		note: `${NUMBERS[rows.length] ?? String(rows.length)} payment${rows.length === 1 ? '' : 's'}, from the loans themselves, so nobody types them twice. Tap one to open its loan.`,
		rows,
		lock: 'An EMI follows its loan’s rate, term and balance: correct those on the loan, on Debts.'
	};
}

function sipDetail(h: StubHousehold, ask: BudgetAsk, month: string, stage: StatementStage | undefined): BudgetDetail {
	const d = display(h, ask.currency);
	const s = sums(figuresOf(h, month, ask.view, stage), d);
	const fund = h.assets.find((a) => a.id === 'ppfas') as
		{ name: string; owners: readonly (readonly [string, number])[]; sip?: number[] } | undefined;
	const [amount = 0, day = SIP_DAY] = fund?.sip ?? [];
	const owner = h.member(fund?.owners[0]?.[0] ?? '')?.name ?? '';
	const date = dayLabel(`${month}-${String(day).padStart(2, '0')}`);
	return {
		line: 'sip',
		kind: 'records',
		title: [t('SIP, '), f(d.fig(s.sip)), t(' a month')],
		note: 'One standing instruction, from the fund’s own record. Tap it to open the holding.',
		rows: fund
			? [
					{
						id: 'ppfas',
						title: fund.name.split(' · ')[0] ?? fund.name,
						sub: `${owner} · ${month === OPEN_MONTH ? `due ${date}` : date}`,
						fig: own(amount, 'INR'),
						second: own(NOVEMBER.sip),
						href: '/assets' as const
					}
				]
			: [],
		lock: 'The amount is the SIP’s own: correct it on the holding, on Assets. A new SIP is added in the chat.'
	};
}

function potDetail(h: StubHousehold, ask: BudgetAsk): BudgetDetail | undefined {
	const pot = novemberPot(h);
	if (!pot.way) return undefined;
	const d = display(h, ask.currency);
	const into = POT_YEARS.reduce((s, y) => s + (y.to_pot ?? 0), 0);
	const out = POT_YEARS.reduce((s, y) => s + (y.from_pot ?? 0), 0);
	const months = monthsBetween(`${OPEN_MONTH}-01`, '2028-12-01') + 1;
	const way = h.standingWay('floor') ?? pot.way;
	return {
		line: 'pot',
		kind: 'pot',
		title: [t('School fees pot, '), f(d.fig(d.line(pot.amount))), t(' a month')],
		note: `Put in by a rearrangement in the chat on ${dayLabel(isoDay(way.at))} at ${timeIn(way.at)}, so the school fees from ${GAPS.floor.first} never take a month below your floor.`,
		rows: [
			{
				title: 'This month, into the pot',
				sub: [t(`${monthName(OPEN_MONTH)}, the first of ${String(months)} months`)],
				fig: own(pot.amount),
				plan: true
			},
			{ title: 'Into the pot', sub: [f(own(NOVEMBER.to_pot)), t(' a month, Nov 2026 to Dec 2028')], fig: own(into) },
			{
				title: `Out of it, to ${GAPS.floor.last}`,
				sub: [
					t(`from ${GAPS.floor.first} it tops the surplus up to your `),
					f(own(plansSet.settings.floor_gbp_month)),
					t(' floor when the school fees push a month below')
				],
				fig: own(out)
			},
			{
				title: 'The difference',
				sub: [t(`its interest at ${String(Math.round(plansSet.settings.cash_rate * 100))}%`)],
				fig: own(out - into)
			}
		],
		lock: 'The pot is a plan item: it is corrected or paused on Plans. Undo, on its audit row, takes it out of November’s budget and out of the plan.'
	};
}

/** No budget yet. The stub has no budget only while it has no records at all, so nothing is known from the records
 * yet either; once the api answers, a household with loans but no income lists them here (board 25). */
function empty(h: StubHousehold, admin: boolean): BudgetView {
	const known: NonNullable<BudgetView['empty']>['known'] = [];
	const adminName = h.members.find((m) => m.admin)?.name ?? 'Arun';
	return {
		head: 'No budget yet · Illustrative',
		read: '',
		admin,
		adminName,
		empty: { admin, known },
		month: { id: OPEN_MONTH, label: monthName(OPEN_MONTH), open: true },
		months: [],
		menuNote: '',
		historyNote: '',
		ledger: {
			title: '',
			chip: { text: [], tone: 'plain' },
			meta: '',
			lines: [],
			total: { title: '', sub: [], fig: own(0) },
			facts: [],
			ask: ''
		},
		details: []
	};
}

/** The Budget page for the month, view and currency asked for, as the household stands. */
export function buildBudget(h: StubHousehold, ask: BudgetAsk, now: Date, stage?: StatementStage): BudgetView {
	const admin = h.member(h.me)?.admin === true;
	if (h.empty) return empty(h, admin);
	const adminName = h.members.find((m) => m.admin)?.name ?? 'Arun';
	const months = stage ? [FIRST_MONTH] : [OPEN_MONTH, FIRST_MONTH];
	const month = ask.month && months.includes(ask.month) ? ask.month : (months[0] ?? OPEN_MONTH);
	const open = month === OPEN_MONTH || stage !== undefined;
	const d = display(h, ask.currency);
	const who = whose(h, ask.view);
	const m = figuresOf(h, month, ask.view, stage);
	const s = sums(m, d);
	const name = monthName(month, false);
	const label = monthName(month);
	const read = `${dayLabel(BUDGET_DAY)} at ${timeIn(now)}`;

	// The ledger's lines, in the order the board draws them; each a figure in the view's currency.
	const lines: LedgerLine[] = [
		{
			id: 'income',
			title: 'Income',
			sub: incomeSub(m, d, month === OPEN_MONTH, who.member !== undefined),
			fig: d.fig(s.income)
		}
	];
	if (who.spends) {
		if (month === OPEN_MONTH || stage === 'waiting') {
			lines.push({
				id: 'spending',
				title: 'Spending plan',
				sub: [
					t(
						`${String(m.count)} categories · ${stage === 'waiting' ? 'actuals arrive when you confirm October’s statements' : `actuals arrive with ${name}’s statements`}`
					)
				],
				fig: d.fig(s.plan, '−')
			});
		} else if (stage === 'partly') {
			lines.push({
				id: 'spending',
				title: 'Spending so far',
				chip: { text: [t('not final')], tone: 'watch' },
				sub: [
					t(
						`${String(STATEMENTS.monzo_current_oct.spend_lines.length)} lines from Monzo’s statement · the Barclaycard statement is waiting`
					)
				],
				fig: d.fig(s.spend, '−')
			});
		} else {
			const gap = s.plan - s.spend;
			lines.push({
				id: 'spending',
				title: 'Spending',
				sub: [
					t(`${String(m.count)} categories · `),
					...(gap === 0
						? [t('on its plan')]
						: [f(d.fig(Math.abs(gap))), t(gap > 0 ? ' under the ' : ' over the '), f(d.fig(s.plan)), t(' plan')])
				],
				fig: d.fig(s.spend, '−')
			});
		}
	}
	if (m.emis.length > 0) lines.push({ id: 'emis', title: 'EMIs', sub: emisSub(m, d), fig: d.fig(s.emis, '−') });
	if (m.sip > 0)
		lines.push({
			id: 'sip',
			title: 'SIP',
			sub: [t('Parag Parikh Flexi Cap · '), f(own(10000, 'INR'))],
			fig: d.fig(s.sip, '−')
		});
	const pot = month === OPEN_MONTH && who.spends ? potLine(h, d.fig(s.pot, '−'), admin) : undefined;
	if (pot) lines.push(pot);

	const household = who.member ? sums(figuresOf(h, month, HOUSEHOLD_VIEW, stage), d) : undefined;
	const planned = month === OPEN_MONTH || stage === 'waiting';
	const totalFig = planned ? s.planned : s.surplus;
	const totalSub: Said[] = [t('the lines above, added')];
	if (month === OPEN_MONTH && pot) totalSub.push(t(' · '), f(d.fig(s.planned + s.pot)), t(' before the pot'));
	if (stage === 'partly') totalSub.push(t(' · not final: a statement is waiting'));
	if (!planned) totalSub.push(t(' · plan '), f(d.fig(s.planned)));
	if (household) totalSub.push(t(' · the household’s is '), f(d.fig(planned ? household.planned : household.surplus)));
	const rate = (n: number) => (s.income > 0 ? n / s.income : 0);

	const chip: BudgetChip = open
		? { text: [t('Open')], tone: 'hold' }
		: chipOf(s.surplus, s.planned, (n) => d.fig(n), true);
	const whoseLines = who.member ? ` · ${who.member.name}’s lines` : '';
	const tail = `take-home, ${d.words}${whoseLines} · tap a line to see what makes it`;
	const meta =
		month === OPEN_MONTH
			? `Open, as planned on ${dayLabel(BUDGET_DAY)} · ${tail}`
			: stage === 'waiting'
				? `Open: October’s statements are not confirmed yet · ${tail}`
				: stage === 'partly'
					? `Open: one of October’s two statements is in · ${tail}`
					: stage === 'in'
						? `Open: both statements are in, ${String(STATEMENTS.barclaycard_nov.lines.length + STATEMENTS.monzo_current_oct.spend_lines.length)} lines · closes at the check-in on the 1st · ${tail}`
						: `Closed ${dayLabel('2026-11-01')} 09:02 · ${tail}`;
	const facts =
		month === OPEN_MONTH || stage === 'waiting'
			? [
					{
						label: 'Savings rate, planned',
						value: month === OPEN_MONTH ? `${pct(rate(s.planned))} of take-home` : pct(rate(s.planned))
					}
				]
			: stage === 'partly'
				? [{ label: 'In the plan', value: pct(rate(s.planned)) }]
				: [
						{ label: 'Savings rate', value: pct(rate(s.surplus)) },
						{ label: 'In the plan', value: pct(rate(s.planned)) }
					];
	const pron = who.member?.id === 'asha' ? 'her' : who.member?.id === 'arun' ? 'his' : 'their';
	const note = who.member
		? who.spends
			? `${who.member.name}’s own records and ${pron} half of the joint ones. The SIP is ${h.member('asha')?.name ?? 'Asha'}’s, so it is not among these lines; Household shows every line.`
			: `${who.member.name}’s own records and ${pron} half of the joint ones. The spending plan and October’s statements are kept under ${h.member(who.holder)?.name ?? adminName}, so Spending is not among these lines; Household shows every line.`
		: undefined;

	const details: BudgetDetail[] = [incomeDetail(h, ask, month, stage, admin)];
	if (who.spends) details.push(spendingDetail(h, ask, month, stage, admin));
	if (m.emis.length > 0) details.push(emisDetail(h, ask, month, stage));
	if (m.sip > 0) details.push(sipDetail(h, ask, month, stage));
	const potCard = pot ? potDetail(h, ask) : undefined;
	if (potCard) details.push(potCard);

	const headDay =
		stage === 'waiting'
			? `open · statements not confirmed yet · ${dayLabel('2026-11-01')} 08:43`
			: stage === 'partly'
				? `open · one statement of two is in · ${dayLabel('2026-11-01')}`
				: stage === 'in'
					? `open until the check-in on the 1st · ${dayLabel('2026-11-01')} 08:45`
					: month === OPEN_MONTH
						? `open · ${dayLabel(BUDGET_DAY)}`
						: `closed ${dayLabel('2026-11-01')} 09:02`;
	const at = months.indexOf(month);
	const prevId = months[at + 1];
	const nextId = months[at - 1];
	const opens = nextMonth(stage ? FIRST_MONTH : OPEN_MONTH);
	const waiting = STATEMENTS.monzo_current_oct;
	const card = STATEMENTS.barclaycard_nov;
	const others = waiting.recognised.length;
	return {
		head: [label, headDay, d.head, 'Illustrative'].filter(Boolean).join(' · '),
		read,
		admin,
		adminName,
		month: {
			id: month,
			label,
			open,
			...(prevId
				? { prev: { id: prevId, label: monthName(prevId) } }
				: { prevNote: `The budget starts in ${monthName(FIRST_MONTH)}` }),
			...(nextId
				? { next: { id: nextId, label: monthName(nextId) } }
				: {
						nextNote: `${monthName(opens, false)} opens ${stage ? 'when October closes' : `on ${dayLabel(`${opens}-01`)}`}`
					})
		},
		months: monthRows(h, ask, stage),
		menuNote: `The budget starts in ${monthName(FIRST_MONTH)}. The months ahead are the Budget forecast.`,
		historyNote: stage
			? `The budget starts in ${monthName(FIRST_MONTH)}. November opens when October closes.`
			: `The budget starts in ${monthName(FIRST_MONTH)}. Past the open month, the same lines run on to 2046.`,
		...(stage === 'waiting'
			? {
					banner: {
						title: 'October’s statements are waiting for your Confirm',
						text: `Barclaycard, ${String(card.lines.length)} lines, ${money(card.balance)}. Monzo, ${String(waiting.spend_lines.length)} spending lines, ${money(waiting.spend)}, and ${String(others)} that are not spending. Nothing is saved until you confirm in the chat.`
					}
				}
			: stage === 'partly'
				? {
						banner: {
							title: 'One statement is waiting for your Confirm',
							text: `Barclaycard, ${String(card.lines.length)} lines, ${money(card.balance)}. Monzo’s ${String(waiting.spend_lines.length)} spending lines, ${money(waiting.spend)}, are in.`
						}
					}
				: {}),
		ledger: {
			title: label,
			chip,
			meta,
			lines,
			total: {
				title: stage === 'partly' || stage === 'in' ? 'Surplus so far' : planned ? 'Planned surplus' : 'Surplus',
				sub: totalSub,
				fig: d.fig(totalFig)
			},
			...(note ? { note } : {}),
			facts,
			ask: `Ask about ${name}`
		},
		details
	};
}
