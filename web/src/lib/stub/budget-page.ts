/** The Budget page on stub data (MA-96; board Web v4 · Budget 1a, one ledger that adds up; MA-380 on household-v5): a
 * month as a short ledger whose lines (income, spending, the EMIs, the SIP, a pot) add up to its surplus, each opening
 * what makes it; the months so far; and the month's menu. The open month is today's, as household-v5's budget plans it
 * (its lines by member and the living costs, `./budget-plan.ts`); the month before closed on the 1st as the scenes'
 * close has it (`scenes-v5.json`'s `budget_close`, its two statements: the card's and Monzo's). The review links put
 * the closed month back before it closed, its statements waiting, partly in, or in (`?statements=`). The figures are
 * worked out from the stub household as it stands, so a change made in place or in the chat is on the next read. In
 * another currency each ledger line is its pounds at the day's rate, rounded, and the surplus is the lines shown, added,
 * as the board does; a record's own figures keep their own currency. Nothing here is an engine. */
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
	FIRST_NAME,
	KEYS,
	OPEN_MONTH,
	OPEN_NAME,
	categories,
	emis,
	isoDay,
	keyOf,
	keyWords,
	money,
	monthName,
	monthShort,
	openMonth,
	pay,
	sipOf,
	type CategoryNow
} from './budget-plan.ts';
import { dayLabel, monthsBetween } from './dates.ts';
import type { StatementLine } from './figures-v5.ts';
import { amountFig } from './forecast.ts';
import type { StubHousehold } from './household.ts';
import { GAPS, novemberPot } from './ways.ts';

/** The closed month before it closed, for the review links: its statements waiting for the admin's Confirm, one of
 * the two in, or both in and the month not closed yet (board 14). */
export type StatementStage = 'waiting' | 'partly' | 'in';

/** Where a bank statement's lines come from, beside the card's own record. */
const BANK = 'Monzo';
/** The times of the close's morning, as board 14 draws them: the statements waiting, both in, the month closed. */
const WAITING_AT = '08:43';
const IN_AT = '08:45';
const CLOSED_AT = '09:02';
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

const t = (text: string): Said => ({ text });
const f = (fig: Fig): Said => ({ fig });
const curly = (s: string) => s.replace(/'/g, '’');
const pct = (r: number) => `${(Math.round(r * 1000) / 10).toFixed(1)}%`;
const own = (n: number, ccy: 'GBP' | 'INR' = 'GBP', pre = ''): Fig => amountFig(n, ccy, pre);
const sum = (ns: readonly number[]) => ns.reduce((s, n) => s + n, 0);

const nextMonth = (id: string) => {
	const [y = 0, m = 1] = id.split('-').map(Number);
	return m === 12 ? `${String(y + 1)}-01` : `${String(y)}-${String(m + 1).padStart(2, '0')}`;
};

/** The close's two statements: the card's (its record's name, its lines) and the bank's (its spending lines and the
 * lines that are not spending). */
function statements(h: StubHousehold) {
	const card = h.scenes.card_bill;
	const bank = h.scenes.budget_close.current_statement;
	return {
		cardName: h.debts.find((d) => d.id === card.record)?.name ?? 'card',
		card,
		bank,
		bankSpend: sum(bank.spend_lines.map((l) => l.amount_gbp)),
		all: card.lines.length + bank.spend_lines.length
	};
}

/** The closed month's spending lines as the stage has them in: the bank's alone while one statement is in, both once
 * in. */
function linesIn(h: StubHousehold, stage: StatementStage | undefined): StatementLine[] {
	if (stage === 'waiting') return [];
	const { card, bank } = statements(h);
	return stage === 'partly' ? bank.spend_lines : [...card.lines, ...bank.spend_lines];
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
		/** "in pounds", "in rupees at £1 = ₹110.18". */
		words: currency === 'GBP' ? 'in pounds' : `in ${word} at ${at}`,
		/** For the head: "£1 = ₹110.18, Tue 1 Dec". */
		head: currency === 'GBP' ? '' : `${at}, ${dayLabel(h.rates.day)}`,
		gbp: currency === 'GBP'
	};
}

/** Whose lines the view shows: the household's, or one member's own and their share of the joint ones. */
function whose(h: StubHousehold, view: string) {
	const member = view !== HOUSEHOLD_VIEW ? h.member(view) : undefined;
	/** The spending plan and the statements are kept under the first admin, who set them. */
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
	plan: number;
	spend: number;
	emis: { id: string; label: string; amount: number; inr?: number }[];
	sip: number;
	pot: number;
	count: number;
}

/** An EMI's short name on the ledger: a budget line's own label, a loan's kind, or its lender. */
function emiLabel(e: ReturnType<typeof emis>[number]): string {
	if (!e.loan) return e.name;
	if (e.kind === 'mortgage') return 'Mortgage';
	if (e.kind === 'car_loan') return 'Car loan';
	return e.name.split(' · ')[1]?.replace(/ \(.+\)$/, '') ?? e.name;
}

/** A month's figures for the view, in pounds: the open month as it stands, the closed one as it closed (or as the
 * stage has it). */
function figuresOf(h: StubHousehold, id: string, view: string, stage: StatementStage | undefined): MonthFigures {
	const who = whose(h, view);
	const now = openMonth(h);
	const close = h.scenes.budget_close;
	// The closed month's pay is the pay before any change said for the open month.
	const income = h.members
		.filter((p) => !who.member || p.id === who.member.id)
		.flatMap((p) => {
			const paid = pay(h, p.id);
			if (!paid) return [];
			const amount = id === OPEN_MONTH || !paid.change ? paid.amount : Number(paid.change.from);
			return [{ name: p.name, amount }];
		});
	const owed = emis(h)
		.map((e) => {
			const share = who.share(e.owners);
			return {
				id: e.id,
				label: emiLabel(e),
				amount: Math.round(e.gbp * share),
				...(e.ccy === 'INR' ? { inr: Math.round(e.amount * share) } : {}),
				half: share > 0 && share < 1
			};
		})
		.filter((e) => e.amount > 0);
	const fund = sipOf(h);
	const sip = fund ? Math.round(fund.gbp * who.share(fund.owners)) : 0;
	const open = id === OPEN_MONTH && stage === undefined;
	const plan = !who.spends ? 0 : id === OPEN_MONTH ? now.spend : close.spend_plan;
	const spend = !who.spends
		? 0
		: id === OPEN_MONTH
			? now.spend
			: stage === 'partly'
				? sum(linesIn(h, stage).map((l) => l.amount_gbp))
				: stage === 'waiting'
					? close.spend_plan
					: close.spend_actual;
	return {
		id,
		open: open || stage !== undefined,
		income,
		plan,
		spend,
		emis: owed.map(({ id: eid, label, amount, inr, half }) => ({
			id: eid,
			label: half ? `half the ${label.toLowerCase()}` : label,
			amount,
			...(inr !== undefined ? { inr } : {})
		})),
		sip,
		pot: id === OPEN_MONTH && who.spends ? now.pot.amount : 0,
		count: id === OPEN_MONTH ? now.count : close.plan.length
	};
}

/** The month's lines in the view's currency: each rounded once, and the surplus is the lines shown, added. */
function sums(m: MonthFigures, d: ReturnType<typeof display>) {
	const income = d.line(sum(m.income.map((p) => p.amount)));
	const spend = m.plan > 0 || m.spend > 0 ? d.line(m.spend) : 0;
	const plan = d.line(m.plan);
	const emis = d.line(sum(m.emis.map((e) => e.amount)));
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

function incomeSub(m: MonthFigures, expected: boolean): Said[] {
	if (m.income.length === 0) return [t('no take-home pay')];
	const parts: Said[] = expected ? [t('expected: ')] : [];
	m.income.forEach((p, i) => {
		parts.push(t(`${i > 0 ? ' · ' : ''}${p.name} `), f(own(p.amount)));
	});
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

/** The School fees pot as the future plans' run R2 has it (MA-263): a month into it, the last year it is paid into,
 * and what goes in and comes out in all. */
function potPlan(h: StubHousehold) {
	const run = h.plansSet.forecast.R2;
	const monthly = run.months_2026?.[0]?.to_pot ?? 0;
	const paidIn = run.years.filter((y) => y.to_pot > 0);
	// The wedding's way pauses it to the month its title names: "Pause the School fees pot until Jun 2027, …".
	const pause = h.plansSet.evening2.wedding.options.find((o) => o.id === 'pot')?.title;
	return {
		monthly,
		pausedTo: /until (\w{3} \d{4})/.exec(pause ?? '')?.[1] ?? '',
		until: `Dec ${String(paidIn.at(-1)?.year ?? OPEN_MONTH.slice(0, 4))}`,
		into: sum(run.years.map((y) => y.to_pot)),
		out: sum(run.years.map((y) => y.from_pot)),
		lastYear: paidIn.at(-1)?.year
	};
}

/** The pot's line and its audit row, while the way that put it in stands (MA-263). */
function potLine(h: StubHousehold, amount: Fig, admin: boolean): LedgerLine | undefined {
	const pot = novemberPot(h);
	if (!pot.way) return undefined;
	const plan = potPlan(h);
	const row = pot.way.audit.find((a) => a.includes('budget changed'));
	const way = h.standingWay('floor');
	return {
		id: 'pot',
		title: 'School fees pot',
		chip: { text: [t(`added ${dayLabel(isoDay(way?.at ?? pot.way.at))}`)], tone: 'add' },
		sub: pot.paused
			? [
					t(`Paused to ${plan.pausedTo} for the wedding, then `),
					f(own(plan.monthly)),
					t(` a month to ${plan.until}; put in by a rearrangement`)
				]
			: [
					f(own(plan.monthly)),
					t(` a month to ${plan.until}, drawn ${GAPS.floor.first} to ${GAPS.floor.last}; put in by a rearrangement`)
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

function planSpec(c: CategoryNow, closedPlan: number | undefined): EditSpec {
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
		hint:
			closedPlan === undefined
				? `From ${OPEN_NAME}, the open month, on. The plan and the forecast run again when you save.`
				: `From ${OPEN_NAME}, the open month, on; ${FIRST_NAME} is closed and keeps ${money(closedPlan)}. The plan and the forecast run again when you save.`
	};
}

const timeIn = (at: Date) => `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;

/** Where a statement line came from: the card's record, or the bank. */
const sourceOf = (h: StubHousehold, source: string) => (source === 'card' ? statements(h).cardName : BANK);

/** The spending's categories in the month, largest plan in pounds first (MA-381: the page shows them as tiles, the
 * smallest folded into "Other N"): the plan in an open month, what came in against the plan once lines are in. A closed
 * month shows the categories it closed with, each at the plan it had. */
function categoryRows(
	h: StubHousehold,
	month: string,
	stage: StatementStage | undefined,
	d: ReturnType<typeof display>,
	admin: boolean
): BudgetCategory[] {
	const open = month === OPEN_MONTH;
	const cats = categories(h);
	const closed = h.scenes.budget_close.plan;
	const closedPlan = (name: string) => closed.find((p) => p.category === name)?.plan;
	// The closed month's categories, each as it stands now (for its editor) or, gone since, as the close had it.
	const shown: CategoryNow[] = open
		? cats
		: closed.map((p) => {
				const now = cats.find((c) => c.name === p.category);
				if (now) return now;
				const key = keyOf(h, p.category);
				return {
					name: p.category,
					ccy: 'GBP',
					plan: p.plan,
					gbp: p.plan,
					key,
					asSet: true,
					base: { plan: p.plan, key }
				};
			});
	const planOf = (c: CategoryNow) => (open ? c.gbp : (closedPlan(c.name) ?? c.gbp));
	shown.sort((a, b) => planOf(b) - planOf(a));
	const closedLines = month === FIRST_MONTH && stage !== 'waiting';
	const lines = closedLines ? linesIn(h, stage) : [];
	const later = h.plansSet.forecast.R2.months_2029?.[0];
	return shown.map((c) => {
		const plan = planOf(c);
		const mine = lines.filter((l) => l.category === c.name).sort((a, b) => b.amount_gbp - a.amount_gbp);
		const actual = sum(mine.map((l) => l.amount_gbp));
		const keyId = open ? c.key : (c.base?.key ?? c.key);
		const key = keyWords(keyId);
		let fig: Fig;
		let right: Said[];
		let meter: BudgetCategory['meter'];
		if (closedLines) {
			const scale = Math.max(actual, plan, 1);
			const gap = actual - plan;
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
				tick: Math.round((plan / scale) * 1000) / 10,
				aria: `${c.name}: ${String(Math.round((actual / Math.max(plan, 1)) * 100))} per cent of plan`
			};
		} else if (open) {
			fig = d.gbp || c.ccy === 'GBP' ? own(c.gbp) : own(c.plan, 'INR');
			right = [t('plan')];
		} else {
			fig = own(plan);
			right = [t('plan')];
		}
		const by = c.asSet ? later?.spend[c.name] : undefined;
		const chat = c.chat;
		const chip: BudgetChip | undefined =
			!open || !chat
				? undefined
				: chat.undone
					? { text: [t(`undone ${timeIn(chat.undone.at)}`)], tone: 'plain' }
					: { text: [t(`${chat.kind === 'add' ? 'added' : 'changed'} ${timeIn(chat.at)}`)], tone: 'add' };
		const audit: BudgetAudit | undefined =
			!open || !chat
				? undefined
				: chat.undone
					? { text: chat.undone.audit }
					: { text: chat.audit, ...(admin ? { undo: { kind: 'budget' as const, id: chat.id } } : {}) };
		const planFig = open ? own(c.plan, c.ccy) : own(plan);
		const editable = admin && cats.includes(c);
		return {
			id: c.name,
			...(chip ? { chip } : {}),
			key,
			fig,
			right,
			...(meter ? { meter } : {}),
			plan: { fig: planFig, ...(editable ? { edit: planSpec(c, open ? undefined : closedPlan(c.name)) } : {}) },
			rises: {
				key: keyId,
				label: key,
				from: open ? `From ${OPEN_NAME}` : `From ${OPEN_NAME}, the open month; ${FIRST_NAME} keeps its own`,
				...(by !== undefined && later ? { by: [f(own(by)), t(` a month by ${later.month}`)] } : {})
			},
			...(closedLines
				? {
						lines: {
							title: `${FIRST_NAME}’s lines · ${String(mine.length)}`,
							note: 'from the statements',
							rows: mine.map((l) => ({
								name: curly(l.merchant),
								sub: `${dayLabel(l.date)} · ${sourceOf(h, l.source)}`,
								fig: own(l.amount_gbp)
							})),
							...(mine.length === 0
								? {
										empty:
											stage === 'partly'
												? `No lines yet: the ${statements(h).cardName} statement is waiting.`
												: `No lines in ${FIRST_NAME}.`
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
	const st = statements(h);
	if (month === FIRST_MONTH && stage !== 'waiting') {
		const partly = stage === 'partly';
		const zero = rows.filter((r) => r.lines?.rows.length === 0).length;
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
				? `Largest plan first; each bar fills to what is in so far against its plan. ${NUMBERS[zero] ?? String(zero)} ${zero === 1 ? 'category has' : 'categories have'} no lines until the ${st.cardName} statement is confirmed.`
				: 'Largest plan first; each bar fills to what was spent against its plan. Open a tile for its plan, what it rises with and its lines.',
			rows,
			source: partly
				? `From ${BANK}’s statement for ${FIRST_NAME}: ${String(st.bank.spend_lines.length)} lines. The ${st.cardName} statement of ${dayLabel(st.card.statement)} is waiting: ${String(st.card.lines.length)} lines.`
				: `From the ${st.cardName} statement of ${dayLabel(st.card.statement)} and ${BANK}’s for ${FIRST_NAME}: ${String(st.all)} lines.`,
			...(admin ? { keys: keyOptions() } : {})
		};
	}
	return {
		line: 'spending',
		kind: 'spending',
		title: [t('Spending plan, '), f(d.fig(s.plan)), t(' a month')],
		note:
			stage === 'waiting'
				? `Largest plan first. Actuals arrive when you confirm ${FIRST_NAME}’s statements in the chat. Open a tile for its plan and what it rises with.${ownCurrency}`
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

function incomeSpec(id: string, title: string, field: string, amount: number): EditSpec {
	return {
		target: 'plan',
		id,
		kind: 'amount',
		title,
		field,
		unit: '',
		lead: '£',
		currency: 'GBP',
		current: String(amount),
		before: { fig: own(amount) }
	};
}

/** The plan items that pay a member: the figure set's, matched by the plan's member (the annual bonus). */
function memberItems(h: StubHousehold, member: string) {
	const plans = h.plansSet.plans.existing;
	return h.plansSet.plan_items.flatMap((item) => {
		const plan = plans.find((p) => p.id === item.id);
		if (plan?.type !== 'income' || plan.member_id !== member || item.repeat !== 'yearly') return [];
		return [{ item, growth: plan.growth?.pct ?? h.plansSet.settings.salary_growth }];
	});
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
			? `take-home salary · from ${OPEN_NAME}, said in the chat ${dayLabel(BUDGET_DAY)} ${timeIn(p.change.at)}`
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
				title: `From ${monthShort(plan.start)}`,
				sub: `planned in the chat, ${dayLabel(isoDay(plan.at))}${plan.growth ? ` · then ${plan.growth}% each April` : ''}`,
				fig: own(Number(plan.amount ?? 0)),
				plan: true
			});
		}
		for (const { item, growth } of memberItems(h, member.id)) {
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
				title: `${p.since} to ${monthShort(FIRST_MONTH)}`,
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
		const since =
			p.history.length > 0 ? `▲ ${pct(p.growth).replace(/\.0%$/, '%')} a year since ${p.firstYear}` : undefined;
		groups.push({ name: p.name, ...(since ? { growth: since } : {}), rows });
	}
	const adminName = h.members.find((x) => x.admin)?.name ?? '';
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
	const rows = emis(h)
		.filter((e) => who.share(e.owners) > 0)
		.map((e) => {
			const share = who.share(e.owners);
			const [, where] = /\((.+)\)$/.exec(e.name) ?? [];
			const owners = e.owners.length > 1 ? 'joint' : (h.member(e.owners[0]?.[0] ?? '')?.name ?? '');
			const day = `${month}-${String(e.day ?? 1).padStart(2, '0')}`;
			const when = !open
				? dayLabel(day)
				: e.autopay
					? `${dayLabel(day)}, autopay`
					: `${day <= BUDGET_DAY ? 'paid' : 'due'} ${dayLabel(day)}`;
			const gbp = Math.round(e.gbp * share);
			const inINR = e.ccy === 'INR';
			return {
				id: e.id,
				title: e.name.replace(/ \(.+\)$/, ''),
				sub: [owners, where, when].filter(Boolean).join(' · '),
				fig: inINR ? own(Math.round(e.amount * share), 'INR') : own(gbp),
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
	const fund = sipOf(h);
	const owner = h.member(fund?.owners[0]?.[0] ?? '')?.name ?? '';
	const date = dayLabel(`${month}-${String(fund?.day ?? 1).padStart(2, '0')}`);
	return {
		line: 'sip',
		kind: 'records',
		title: [t('SIP, '), f(d.fig(s.sip)), t(' a month')],
		note: 'One standing instruction, from the fund’s own record. Tap it to open the holding.',
		rows: fund
			? [
					{
						id: fund.id,
						title: fund.name,
						sub: `${owner} · ${month === OPEN_MONTH ? `due ${date}` : date}`,
						fig: own(fund.amount, fund.ccy),
						...(fund.ccy === 'GBP' ? {} : { second: own(fund.gbp) }),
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
	const plan = potPlan(h);
	const months = monthsBetween(`${OPEN_MONTH}-01`, `${String(plan.lastYear ?? OPEN_MONTH.slice(0, 4))}-12-01`) + 1;
	const way = h.standingWay('floor') ?? pot.way;
	const { settings } = h.plansSet;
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
			{
				title: 'Into the pot',
				sub: [f(own(plan.monthly)), t(` a month, ${monthShort(OPEN_MONTH)} to ${plan.until}`)],
				fig: own(plan.into)
			},
			{
				title: `Out of it, to ${GAPS.floor.last}`,
				sub: [
					t(`from ${GAPS.floor.first} it tops the surplus up to your `),
					f(own(settings.floor_gbp_month)),
					t(' floor when the school fees push a month below')
				],
				fig: own(plan.out)
			},
			{
				title: 'The difference',
				sub: [t(`its interest at ${String(Math.round(settings.cash_rate * 100))}%`)],
				fig: own(plan.out - plan.into)
			}
		],
		lock: `The pot is a plan item: it is corrected or paused on Plans. Undo, on its audit row, takes it out of ${OPEN_NAME}’s budget and out of the plan.`
	};
}

/** No budget yet. The stub has no budget only while it has no records at all, so nothing is known from the records
 * yet either; once the api answers, a household with loans but no income lists them here (board 25). */
function empty(h: StubHousehold, admin: boolean): BudgetView {
	const known: NonNullable<BudgetView['empty']>['known'] = [];
	const adminName = h.members.find((m) => m.admin)?.name ?? '';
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

/** Whose lines a member's view shows, and what it leaves to Household: the spending plan, kept under the admin, and
 * the SIP, kept under the member whose fund it is. */
function memberNote(h: StubHousehold, view: string): string | undefined {
	const who = whose(h, view);
	if (!who.member) return undefined;
	const why: string[] = [];
	if (!who.spends)
		why.push(
			`The spending plan and ${FIRST_NAME}’s statements are kept under ${h.member(who.holder)?.name ?? ''}, so Spending is not among these lines`
		);
	const fund = sipOf(h);
	if (fund && who.share(fund.owners) === 0) {
		const owner = h.member(fund.owners[0]?.[0] ?? '')?.name ?? '';
		why.push(`The SIP is ${owner}’s, so it is not among these lines`);
	}
	const lead = `${who.member.name}’s own records and their share of the joint ones.`;
	return why.length === 0
		? `${lead} Household shows every line.`
		: `${lead} ${why.join('. ')}; Household shows every line.`;
}

/** The Budget page for the month, view and currency asked for, as the household stands. */
export function buildBudget(h: StubHousehold, ask: BudgetAsk, now: Date, stage?: StatementStage): BudgetView {
	const admin = h.member(h.me)?.admin === true;
	if (h.empty) return empty(h, admin);
	const adminName = h.members.find((m) => m.admin)?.name ?? '';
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
	const st = statements(h);
	const closes = dayLabel(h.scenes.budget_close.closes);

	// The ledger's lines, in the order the board draws them; each a figure in the view's currency.
	const lines: LedgerLine[] = [
		{
			id: 'income',
			title: 'Income',
			sub: incomeSub(m, month === OPEN_MONTH),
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
						`${String(m.count)} categories · ${stage === 'waiting' ? `actuals arrive when you confirm ${FIRST_NAME}’s statements` : `actuals arrive with ${name}’s statements`}`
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
						`${String(st.bank.spend_lines.length)} lines from ${BANK}’s statement · the ${st.cardName} statement is waiting`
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
	const fund = sipOf(h);
	if (m.sip > 0 && fund)
		lines.push({
			id: 'sip',
			title: 'SIP',
			sub: [t(`${fund.name} · `), f(own(fund.amount, fund.ccy))],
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
				? `Open: ${FIRST_NAME}’s statements are not confirmed yet · ${tail}`
				: stage === 'partly'
					? `Open: one of ${FIRST_NAME}’s two statements is in · ${tail}`
					: stage === 'in'
						? `Open: both statements are in, ${String(st.all)} lines · closes at the check-in on the 1st · ${tail}`
						: `Closed ${closes} ${CLOSED_AT} · ${tail}`;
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
	const note = memberNote(h, ask.view);

	const details: BudgetDetail[] = [incomeDetail(h, ask, month, stage, admin)];
	if (who.spends) details.push(spendingDetail(h, ask, month, stage, admin));
	if (m.emis.length > 0) details.push(emisDetail(h, ask, month, stage));
	if (m.sip > 0) details.push(sipDetail(h, ask, month, stage));
	const potCard = pot ? potDetail(h, ask) : undefined;
	if (potCard) details.push(potCard);

	const headDay =
		stage === 'waiting'
			? `open · statements not confirmed yet · ${closes} ${WAITING_AT}`
			: stage === 'partly'
				? `open · one statement of two is in · ${closes}`
				: stage === 'in'
					? `open until the check-in on the 1st · ${closes} ${IN_AT}`
					: month === OPEN_MONTH
						? `open · ${dayLabel(BUDGET_DAY)}`
						: `closed ${closes} ${CLOSED_AT}`;
	const at = months.indexOf(month);
	const prevId = months[at + 1];
	const nextId = months[at - 1];
	const opens = nextMonth(stage ? FIRST_MONTH : OPEN_MONTH);
	const lastYear = h.plansSet.forecast.R2.years.at(-1)?.year;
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
						nextNote: `${monthName(opens, false)} opens ${stage ? `when ${FIRST_NAME} closes` : `on ${dayLabel(`${opens}-01`)}`}`
					})
		},
		months: monthRows(h, ask, stage),
		menuNote: `The budget starts in ${monthName(FIRST_MONTH)}. The months ahead are the Budget forecast.`,
		historyNote: stage
			? `The budget starts in ${monthName(FIRST_MONTH)}. ${OPEN_NAME} opens when ${FIRST_NAME} closes.`
			: `The budget starts in ${monthName(FIRST_MONTH)}. Past the open month, the same lines run on${lastYear === undefined ? '' : ` to ${String(lastYear)}`}.`,
		...(stage === 'waiting'
			? {
					banner: {
						title: `${FIRST_NAME}’s statements are waiting for your Confirm`,
						text: `${st.cardName}, ${String(st.card.lines.length)} lines, ${money(st.card.balance)}. ${BANK}, ${String(st.bank.spend_lines.length)} spending lines, ${money(st.bankSpend)}, and ${String(st.bank.recognised.length)} that are not spending. Nothing is saved until you confirm in the chat.`
					}
				}
			: stage === 'partly'
				? {
						banner: {
							title: 'One statement is waiting for your Confirm',
							text: `${st.cardName}, ${String(st.card.lines.length)} lines, ${money(st.card.balance)}. ${BANK}’s ${String(st.bank.spend_lines.length)} spending lines, ${money(st.bankSpend)}, are in.`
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
