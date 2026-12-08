/** The budget as it stands on stub data (MA-96; board Web v4 · Budget 1a; MA-380 on household-v5): each category's plan
 * and inflation key, each member's pay, and the changes an admin makes to them, in place on the Budget page or in the
 * chat. The open month's figures start as household-v5's budget has them (its month's lines by member, and the living
 * costs), the closed month's as the scenes' close has them (`scenes-v5.json`'s `budget_close`), and the keys are the
 * future plans' (`future-plans-v5.json`'s settings). Every change is kept on the stub household with its audit row, as
 * the write service would, so the page and the chat read the same budget. Nothing here is an engine: a sum is the lines
 * added. Only an admin changes the budget (ARCHITECTURE §4.10); a new category is made only in the chat. */
import { timeOf } from '#lib/chat/days.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { auditLine } from '#lib/wealth/edit.ts';
import { dayLabel } from './dates.ts';
import { PLANS, SCENES } from './figures-v5.ts';
import { linkedIds, type StubBudgetEdit, type StubBudgetLine, type StubHousehold } from './household.ts';
import { novemberPot } from './ways.ts';

/** The morning the Budget page is drawn on: the scenes' today (Wed 2 Dec). */
export const BUDGET_DAY = SCENES.clock.today;
/** The open month, today's, and the closed one before it: the budget starts with the month the scenes close. */
export const OPEN_MONTH = BUDGET_DAY.slice(0, 7);
export const FIRST_MONTH = SCENES.budget_close.month;
/** The household's inflation keys, each a rate a year (one of the Projection's assumptions). */
export const KEYS: Readonly<Record<string, number>> = PLANS.settings.inflation_keys;
/** A category with no key: it stays as it is. */
export const NO_KEY = 'none';
/** The key a category rises with when the settings name none for it. */
const DEFAULT_KEY = 'UK';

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

/** "2026-12" as "December 2026", or "December" alone. */
export function monthName(id: string, withYear = true): string {
	const name = MONTH_NAMES[Number(id.slice(5, 7)) - 1] ?? '';
	return withYear ? `${name} ${id.slice(0, 4)}` : name;
}

/** "2026-12" as "Dec 2026". */
export function monthShort(id: string): string {
	return `${monthName(id, false).slice(0, 3)} ${id.slice(0, 4)}`;
}

/** The open month's name and the closed month's, as the words say them: "December", "November". */
export const OPEN_NAME = monthName(OPEN_MONTH, false);
export const FIRST_NAME = monthName(FIRST_MONTH, false);

const curly = (t: string) => t.replace(/'/g, '’');
const pct = (r: number) => `${String(Math.round(r * 1000) / 10)}%`;

/** "UK 2.5% a year", or "no inflation key". */
export function keyWords(key: string): string {
	return key === NO_KEY ? 'no inflation key' : `${key} ${pct(KEYS[key] ?? 0)} a year`;
}

/** An amount in its own currency, as the boards write it: "£4,250", "₹25,000". */
export function money(n: number, ccy: 'GBP' | 'INR' = 'GBP'): string {
	return `${n < 0 ? '−' : ''}${formatMoney(String(Math.round(Math.abs(n))), ccy, { whole: true })}`;
}

/** A date's own calendar day, ISO, in the member's time zone (the stub's dates are local). */
export function isoDay(at: Date): string {
	return `${String(at.getFullYear())}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
}

/** When a budget change is stamped: the Budget page's day, at the time it was made. */
export function stamp(at: Date): string {
	return `${dayLabel(BUDGET_DAY)} ${timeOf(at)}`;
}

/** A change made in place on the Budget page, in the one audit line every page writes (MA-201). */
function inPlace(who: string, record: string, field: string, before: string, after: string, at: Date, note?: string) {
	return auditLine({ record, field, before, after, ...(note ? { note } : {}), who, day: dayLabel(BUDGET_DAY), at });
}

/** The year the figure set's "now" is in; the years before it are each member's history. */
const THIS_YEAR = BUDGET_DAY.slice(0, 4);

/** household-v5's budget for a month ("2026-12"), if the set holds it. */
export function budgetMonth(h: StubHousehold, month: string = OPEN_MONTH) {
	return h.figures.budget?.months.find((m) => m.month === month);
}

/** The open month's lines of one flow: spending, a debt's payment or a saving. */
export function linesOf(h: StubHousehold, flow: StubBudgetLine['flow']): readonly StubBudgetLine[] {
	return (budgetMonth(h)?.lines ?? []).filter((l) => l.flow === flow);
}

export interface CategoryNow {
	name: string;
	ccy: 'GBP' | 'INR';
	/** The plan a month, in its own currency. */
	plan: number;
	/** The same in pounds, as the month's sums add it. */
	gbp: number;
	key: string;
	/** Its plan and key are the figure set's own, so the set's long-range figures speak for it. */
	asSet: boolean;
	/** The figure set's own plan and key, for a category it holds. */
	base?: { plan: number; key: string };
	/** The chat's last change to it, standing or undone. */
	chat?: StubBudgetEdit;
	/** The last change made to it in place, while it stands. */
	inPlace?: StubBudgetEdit;
}

const standing = (h: StubHousehold) => h.budgetEdits.filter((e) => !e.undone);
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const asCcy = (ccy: string): 'GBP' | 'INR' => (ccy === 'INR' ? 'INR' : 'GBP');

/** What a category rises with, as the future plans' settings say; the UK key where they name none. */
export function keyOf(h: StubHousehold, name: string): string {
	return h.plansSet.settings.categories.find((c) => c.category === name)?.inflation_key ?? DEFAULT_KEY;
}

/** The open month's categories as household-v5's budget plans them: its spending lines, then the living costs, each
 * category's lines added in the order they first come, its plan rounded once; what it rises with is the settings'. */
function setCategories(h: StubHousehold): CategoryNow[] {
	const budget = h.figures.budget;
	const sums = new Map<string, { ccy: 'GBP' | 'INR'; amount: number }>();
	const add = (name: string, ccy: 'GBP' | 'INR', amount: number) => {
		const was = sums.get(name);
		if (!was) sums.set(name, { ccy, amount });
		else was.amount += was.ccy === ccy ? amount : ccy === 'INR' ? amount / h.fx : amount * h.fx;
	};
	for (const l of linesOf(h, 'spend')) add(l.category, asCcy(l.ccy), l.amount);
	for (const [name, amount] of Object.entries(budget?.living_costs.items ?? {}))
		add(name, asCcy(budget?.ccy ?? 'GBP'), amount);
	return [...sums].map(([name, { ccy, amount }]) => {
		const plan = Math.round(amount);
		const key = keyOf(h, name);
		return { name, ccy, plan, gbp: 0, key, asSet: true, base: { plan, key } };
	});
}

/** The categories as they stand: the open month's, then those the chat added, each with its changes. */
export function categories(h: StubHousehold): CategoryNow[] {
	const base = setCategories(h);
	const added: CategoryNow[] = standing(h)
		.filter((e) => e.kind === 'add')
		.map((e) => ({ name: e.target, ccy: 'GBP', plan: Number(e.to), gbp: 0, key: e.key ?? NO_KEY, asSet: false }));
	return [...base, ...added].map((c) => {
		let { plan, key } = c;
		for (const e of standing(h)) {
			if (e.target !== c.name) continue;
			if (e.kind === 'plan') plan = Number(e.to);
			if (e.kind === 'key') key = e.to;
		}
		const mine = h.budgetEdits.filter((e) => e.target === c.name && ['plan', 'key', 'add'].includes(e.kind));
		const chat = mine.findLast((e) => e.how === 'in the chat');
		const inPlace = mine.findLast((e) => e.how === 'in place' && !e.undone);
		return {
			...c,
			plan,
			key,
			gbp: c.ccy === 'INR' ? Math.round(plan / h.fx) : plan,
			asSet: c.base?.plan === plan && c.base.key === key,
			...(chat ? { chat } : {}),
			...(inPlace ? { inPlace } : {})
		};
	});
}

/** The category of that name, in any case. */
export function categoryOf(h: StubHousehold, name: string): CategoryNow | undefined {
	return categories(h).find((c) => sameName(c.name, name));
}

export interface PayNow {
	member: string;
	name: string;
	amount: number;
	/** The pay change said in the chat, while it stands: the month it starts from is the open month. */
	change?: StubBudgetEdit;
	/** A correction of the pay now, made in place. */
	corrected?: StubBudgetEdit;
	/** The years before this one, newest first, each as kept or corrected. */
	history: { year: string; amount: number; corrected?: StubBudgetEdit }[];
	/** What it was before the change, and the year it was first that. */
	since: string;
	/** Growth a year from the first year given to the figure now, compounded (the figure set's own rule). */
	growth: number;
	firstYear: string;
}

/** A member's take-home a month by year: their own record's, else the open month's budget's for them. */
function salaryOf(h: StubHousehold, member: string): Readonly<Record<string, number>> | undefined {
	const own = h.member(member)?.salary_net_month_gbp;
	if (own && Object.keys(own).length > 0) return own;
	const planned = budgetMonth(h)?.income[member];
	return planned === undefined ? undefined : { [THIS_YEAR]: planned };
}

/** Each member's take-home pay as it stands (MA-96), with its history; none for a member with no pay. */
export function pay(h: StubHousehold, member: string): PayNow | undefined {
	const who = h.member(member);
	const set = salaryOf(h, member);
	if (!who || !set) return undefined;
	const years = Object.keys(set).sort();
	let amount = set[THIS_YEAR] ?? set[years.at(-1) ?? ''] ?? 0;
	let change: StubBudgetEdit | undefined;
	let corrected: StubBudgetEdit | undefined;
	for (const e of standing(h)) {
		if (e.kind === 'salary' && e.target === member) {
			amount = Number(e.to);
			change = e;
		} else if (e.kind === 'income' && e.target === `${member}:now`) {
			amount = Number(e.to);
			corrected = e;
		}
	}
	const history = years
		.filter((y) => y !== THIS_YEAR)
		.reverse()
		.map((year) => {
			const fix = standing(h).findLast((e) => e.kind === 'income' && e.target === `${member}:${year}`);
			return {
				year,
				amount: fix ? Number(fix.to) : (set[year] ?? 0),
				...(fix ? { corrected: fix } : {})
			};
		});
	const was = change ? Number(change.from) : amount;
	// The first year the pay was what it is now (or was before the change), for "the same since 2025".
	let since = THIS_YEAR;
	for (const row of history) {
		if (row.amount !== was) break;
		since = row.year;
	}
	const firstYear = history.at(-1)?.year ?? THIS_YEAR;
	const first = history.at(-1)?.amount ?? amount;
	const span = Number(THIS_YEAR) - Number(firstYear);
	const growth = span > 0 && first > 0 ? (amount / first) ** (1 / span) - 1 : 0;
	return {
		member,
		name: who.name,
		amount,
		...(change ? { change } : {}),
		...(corrected ? { corrected } : {}),
		history,
		since,
		growth,
		firstYear
	};
}

/** An EMI the month pays: a debt line of household-v5's budget (its member's), or a loan the budget has no line for
 * that is taken on its own day (`payment_day`), as the close's statement shows them. Keyed by its debt ids, never by a
 * name cut short, so two loans from one lender stay two. */
export interface EmiNow {
	/** The debt ids it pays, joined: "car_loan_1", "personal_loan_1+personal_loan_2". */
	id: string;
	/** The budget line's label, or the loan's name: "Credit card", "Mortgage · Nationwide". */
	name: string;
	ccy: 'GBP' | 'INR';
	/** A month's payment in its own currency, and in pounds, rounded once. */
	amount: number;
	gbp: number;
	/** Who pays it, each with their share in per cent. */
	owners: readonly (readonly [string, number])[];
	kind: string;
	/** The day of the month it is taken, if known. */
	day?: number;
	autopay: boolean;
	/** True for a loan of its own, false for a budget line. */
	loan: boolean;
}

/** The EMIs a month pays (MA-380): the open month's debt lines, then each loan with a payment day that no line of the
 * budget pays. The closed month paid the same (the close's statement matches each to its commitment). */
export function emis(h: StubHousehold): EmiNow[] {
	const all = h.figures.budget?.months.flatMap((m) => m.lines.filter((l) => l.flow === 'debt')) ?? [];
	const covered = new Set(all.flatMap((l) => linkedIds(l.linked)));
	const recognised = h.scenes.budget_close.current_statement.recognised;
	const lines: EmiNow[] = linesOf(h, 'debt').map((l) => {
		const ids = linkedIds(l.linked);
		const debts = h.debts.filter((d) => ids.includes(d.id));
		const ccy = asCcy(l.ccy);
		const seen = recognised.find((r) => r.what === l.label);
		return {
			id: ids.length > 0 ? ids.join('+') : l.id,
			name: l.label,
			ccy,
			amount: l.amount,
			gbp: Math.round(ccy === 'INR' ? l.amount / h.fx : l.amount),
			owners: [[l.member_id, 100]],
			kind: debts[0]?.kind ?? 'debt',
			...(seen ? { day: Number(seen.date.slice(8, 10)) } : {}),
			autopay: debts.length > 0 && debts.every((d) => d.autopay),
			loan: false
		};
	});
	const loans: EmiNow[] = h.debts
		.filter((d) => (d.payment ?? 0) > 0 && d.payment_day !== undefined && !covered.has(d.id))
		.map((d) => {
			const ccy = asCcy(d.ccy);
			const amount = d.payment ?? 0;
			return {
				id: d.id,
				name: d.name,
				ccy,
				amount,
				gbp: Math.round(ccy === 'INR' ? amount / h.fx : amount),
				owners: d.owners,
				kind: d.kind,
				...(d.payment_day === undefined ? {} : { day: d.payment_day }),
				autopay: d.autopay,
				loan: true
			};
		});
	return [...lines, ...loans];
}

/** The SIP the month pays: the fund with a standing instruction, its rupees and its pounds at the day's rate. */
export function sipOf(h: StubHousehold) {
	const fund = h.assets.find((a) => a.sip !== undefined && a.sip[0] > 0);
	if (!fund?.sip) return undefined;
	const [amount, day] = fund.sip;
	const ccy = asCcy(fund.ccy);
	return {
		id: fund.id,
		name: fund.name.split(' · ')[0] ?? fund.name,
		owners: fund.owners,
		ccy,
		amount,
		day,
		gbp: Math.round(ccy === 'INR' ? amount / h.fx : amount)
	};
}

/** The open month as it stands for the household, in pounds: each line, and the surplus they add up to. */
export function openMonth(h: StubHousehold) {
	const people = h.members.flatMap((m) => {
		const p = pay(h, m.id);
		return p ? [{ id: m.id, name: m.name, amount: p.amount }] : [];
	});
	const cats = categories(h);
	const income = people.reduce((s, p) => s + p.amount, 0);
	const spend = cats.reduce((s, c) => s + c.gbp, 0);
	const emi = emis(h).reduce((s, e) => s + e.gbp, 0);
	const sip = sipOf(h)?.gbp ?? 0;
	const pot = novemberPot(h);
	const surplus = income - spend - emi - sip - pot.amount;
	return { people, income, spend, count: cats.length, emis: emi, sip, pot, surplus };
}

const whoOf = (h: StubHousehold) => h.member(h.me);

function mustAdmin(h: StubHousehold): string {
	const who = whoOf(h);
	if (who?.admin !== true) throw new Error('Only an admin changes the budget.');
	return who.name;
}

function keep(h: StubHousehold, edit: Omit<StubBudgetEdit, 'id' | 'by'>): StubBudgetEdit {
	const kept: StubBudgetEdit = { ...edit, id: `b${String(h.budgetEdits.length + 1)}`, by: h.me };
	h.editBudget(kept);
	return kept;
}

/** A whole amount above nothing, as typed and checked at the door. */
function amountOf(value: string): number {
	if (!/^\d{1,12}$/.test(value) || Number(value) <= 0) throw new Error('Type a whole amount above nothing: 35,000');
	return Number(value);
}

/** A category's plan, from the open month on: the closed month keeps its own. */
export function changePlan(h: StubHousehold, name: string, value: string, how: StubBudgetEdit['how'], at: Date) {
	const who = mustAdmin(h);
	const c = categoryOf(h, name);
	if (!c) throw new Error('There is no such category; a new one is made in the chat.');
	const to = amountOf(value);
	if (to === c.plan) throw new Error('That is its plan already.');
	const words = `${money(c.plan, c.ccy)} → ${money(to, c.ccy)} a month from ${OPEN_NAME}`;
	const audit =
		how === 'in place'
			? inPlace(who, c.name, 'plan', money(c.plan, c.ccy), `${money(to, c.ccy)} a month`, at, `from ${OPEN_NAME}`)
			: `Audit · Budget plan changed · ${c.name} ${words} · ${who} · ${stamp(at)} · in the chat`;
	return keep(h, { kind: 'plan', target: c.name, from: String(c.plan), to: String(to), how, at, audit });
}

/** What a category rises with, from the open month on. */
export function changeKey(h: StubHousehold, name: string, key: string, how: StubBudgetEdit['how'], at: Date) {
	const who = mustAdmin(h);
	const c = categoryOf(h, name);
	if (!c) throw new Error('There is no such category; a new one is made in the chat.');
	if (key !== NO_KEY && KEYS[key] === undefined)
		throw new Error('There is no such key; a new one is made in the chat.');
	if (key === c.key) throw new Error('It rises with that already.');
	const from = c.key === NO_KEY ? 'nothing' : `${c.key} ${pct(KEYS[c.key] ?? 0)}`;
	const words = `${from} → ${keyWords(key)}`;
	const audit =
		how === 'in place'
			? inPlace(who, c.name, 'rises with', from, keyWords(key), at)
			: `Audit · Budget key changed · ${c.name} rises with ${words} · ${who} · ${stamp(at)} · in the chat`;
	return keep(h, { kind: 'key', target: c.name, from: c.key, to: key, how, at, audit });
}

/** A new category, made only in the chat, from the open month on. */
export function addCategory(h: StubHousehold, name: string, value: string, key: string, at: Date) {
	const who = mustAdmin(h);
	const bare = curly(name.trim());
	const title = bare.charAt(0).toUpperCase() + bare.slice(1);
	if (title === '') throw new Error('A category needs a name.');
	if (categoryOf(h, title)) throw new Error('There is a category of that name already.');
	if (key !== NO_KEY && KEYS[key] === undefined) throw new Error('There is no such key.');
	const to = amountOf(value);
	const keyed = key === NO_KEY ? 'no inflation key' : `inflation key ${key}`;
	const audit = `Audit · Budget category added · ${title} ${money(to)} a month from ${OPEN_NAME}, ${keyed} · ${who} · ${stamp(at)} · in the chat`;
	return keep(h, { kind: 'add', target: title, from: '0', to: String(to), key, how: 'in the chat', at, audit });
}

/** A member's pay from the open month's pay on, said in the chat: the history keeps what it was. */
export function changeSalary(h: StubHousehold, member: string, value: string, at: Date) {
	const who = mustAdmin(h);
	const now = pay(h, member);
	if (!now) throw new Error('There is no such member.');
	const to = amountOf(value);
	if (to === now.amount) throw new Error('That is the pay already.');
	const audit = `Audit · Income changed · Salary · ${now.name} ${money(now.amount)} → ${money(to)} a month from ${monthShort(OPEN_MONTH)} · ${who} · ${stamp(at)} · in the chat`;
	return keep(h, {
		kind: 'salary',
		target: member,
		from: String(now.amount),
		to: String(to),
		how: 'in the chat',
		at,
		audit
	});
}

/** A figure of income as it stands (`<member>:now`, `<member>:<year>`): its amount, and whose and which. */
function incomeNow(
	h: StubHousehold,
	target: string
): { from: number; record: string; field: string; ccy: 'GBP' | 'INR' } | undefined {
	const [member = '', year = ''] = target.split(':');
	const now = pay(h, member);
	const row = now?.history.find((r) => r.year === year);
	if (!now || (year !== 'now' && !row)) return undefined;
	return {
		from: year === 'now' ? now.amount : (row?.amount ?? 0),
		record: now.name,
		field: `take-home${year === 'now' ? '' : ` in ${year}`}`,
		ccy: 'GBP'
	};
}

/** A figure of income corrected in place: a member's pay now or in a year (`<member>:now`, `<member>:<year>`). */
export function correctIncome(h: StubHousehold, target: string, value: string, at: Date) {
	const who = mustAdmin(h);
	const to = amountOf(value);
	const now = incomeNow(h, target);
	if (!now) throw new Error('There is no such figure.');
	const { from, ccy } = now;
	if (to === from) throw new Error('That is the figure already.');
	const audit = inPlace(who, now.record, now.field, money(from, ccy), `${money(to, ccy)} a month`, at);
	return keep(h, { kind: 'income', target, from: String(from), to: String(to), how: 'in place', at, audit });
}

/** What an Undo says it undid. */
function undoneWords(h: StubHousehold, e: StubBudgetEdit): string {
	switch (e.kind) {
		case 'plan': {
			const ccy = categoryOf(h, e.target)?.ccy ?? 'GBP';
			return `${e.target} plan ${money(Number(e.to), ccy)} → ${money(Number(e.from), ccy)} a month from ${OPEN_NAME}`;
		}
		case 'key':
			return `${e.target} rises with ${keyWords(e.from)} again`;
		case 'add':
			return `${e.target} taken out of the budget`;
		case 'salary':
			return `${h.member(e.target)?.name ?? e.target}’s salary ${money(Number(e.to))} → ${money(Number(e.from))} a month from ${monthShort(OPEN_MONTH)}`;
		default:
			return `${e.target} back to ${e.from}`;
	}
}

/** An admin's Undo of a budget change still standing, in the chat or in place on the page. */
export function undoBudget(h: StubHousehold, id: string, at: Date, how: StubBudgetEdit['how'] = 'in the chat') {
	const who = mustAdmin(h);
	const edit = h.budgetEdits.find((e) => e.id === id && !e.undone);
	if (!edit) throw new Error('Nothing standing to undo.');
	const audit = `Audit · Undone · ${undoneWords(h, edit)} · ${who} · ${stamp(at)} · ${how}`;
	return h.undoBudgetEdit(id, { by: h.me, at, audit });
}

/** The figure a correction's id names, as it stands, in the form a correction sends it. */
function standingOf(h: StubHousehold, kind: string, target: string): { now: string; words: string } | undefined {
	const c = categoryOf(h, target);
	if (kind === 'plan' && c) return { now: String(c.plan), words: `${money(c.plan, c.ccy)} a month` };
	if (kind === 'key' && c) return { now: c.key, words: keyWords(c.key) };
	const income = kind === 'income' ? incomeNow(h, target) : undefined;
	return income && { now: String(income.from), words: `${money(income.from, income.ccy)} a month` };
}

/** A change to the budget made in place on the page (`BudgetCorrection`'s ids). One that waited offline carries the
 * figure the screen showed (`seen`), and is refused, with the figure it has now, if that figure moved meanwhile
 * (MA-201). */
export function correctBudget(h: StubHousehold, id: string, value: string, at: Date, seen?: string): StubBudgetEdit {
	const [kind = '', ...rest] = id.split(':');
	const target = rest.join(':');
	const standing = seen === undefined ? undefined : standingOf(h, kind, target);
	if (standing && standing.now !== seen) {
		throw new Error(`the figure changed while this waited. It is ${standing.words} now.`);
	}
	if (kind === 'plan') return changePlan(h, target, value, 'in place', at);
	if (kind === 'key') return changeKey(h, target, value, 'in place', at);
	if (kind === 'income') return correctIncome(h, target, value, at);
	throw new Error('That figure is not corrected here.');
}
