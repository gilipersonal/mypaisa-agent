/** The Overview from the stub household (board Web v4 · Dashboard, 1a Net worth first, with Web v4 · Home charts in place
 * of its own and owe meters, MA-359): the hero, then what we own and owe as a double ring and invested against owed,
 * then each country, each member, liquid and locked and what is due; below, how the debts run off, what matures next and the
 * largest assets. The sums are `sums.ts`'s; the words are the board's. The api's overview (MA-208's backend half)
 * replaces this, and the page does not change. */
import { timeOf } from '#lib/chat/days.ts';
import { ratePair, type Rates } from '#lib/formatting/fx.ts';
import { currencySymbol, type Decimal } from '#lib/formatting/money.ts';
import type { BudgetView, LedgerLine, LedgerLineId } from '#lib/wealth/budget.ts';
import type { Said } from '#lib/wealth/forecast.ts';
import type {
	AxisTick,
	CardRow,
	CashFlow,
	DisplayCurrency,
	FlowRow,
	DueItem,
	Fig,
	Hero,
	Meter,
	Overview,
	RecordRow,
	RunoffItem,
	WealthCard
} from '#lib/wealth/overview.ts';
import { dayLabel, dayParts, monthsBetween, shortDay } from './dates.ts';
import type { Change, RecordCurrency, Share, StubAsset, StubDebt, StubHousehold } from './household.ts';
import { HOUSEHOLD, liquidityOf, toGbp, totals, weight, type Totals, type View } from './sums.ts';
import { assetSaved, valueEditOf } from './asset-sheet.ts';
import { CARD_NOV, EMI_NOV, emiFigures } from './checkins.ts';
import { inCurrency, MONEY_WORDS } from './rates.ts';
import { buildMoved, type MovedScenario } from './attribution.ts';
import { buildBudget } from './budget-page.ts';
import { FIRST_MONTH, OPEN_MONTH } from './budget-plan.ts';

/** The day of the prices the figures are at: the figure set's Friday close. */
const PRICE_DAY = 'Fri 23 Oct';
const FOOT = 'Illustrative figures. Figures from the engine and the price registry; nothing here can trade.';
const COUNTRY = { UK: 'UK', IN: 'India' } as const;
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];

/** The two letters a record goes by until it has an icon (MA-241), as the board writes them. */
const LEADS: Record<string, string> = {
	home: 'HM',
	pune: 'FP',
	pension_arun: 'AV',
	sipp_asha: 'VG',
	balanced: 'BA',
	monzo_savings: 'MZ'
};
/** The board's own words for each member's share, and for the joint records. */
const SHARE_LINE: Record<string, string> = {
	arun: 'his own records and his half of the joint ones',
	asha: 'her own records and her half of the joint ones'
};
const JOINT_LINE = 'Joint: Home, Reading, the Pune flat, the mortgage and the Monzo pot, 50% each.';
const SHORT_NAME: Record<string, string> = { saver: 'the saver', sbi_fd: 'the SBI deposit' };
/** November's payments, as What's due and the first day's cash flow date them. */
const NOV_DUE = { mortgage: '2026-11-01', hdfc: '2026-11-05', sip: '2026-11-10', car: '2026-11-20' } as const;
/** October closes at the check-in on Sun 1 Nov, at 09:02 (MA-96). */
const OCTOBER_CLOSES = '2026-11-01';

const whole = (n: number): Decimal => String(Math.round(n));
const money = (n: number, currency: RecordCurrency, pre?: string, post?: string): Fig => ({
	amount: whole(n),
	currency,
	...(pre ? { pre } : {}),
	...(post ? { post } : {})
});
const percent = (a: number, b: number) => (b === 0 ? '0%' : `${String(Math.round((a / b) * 100))}%`);
const share = (a: number, b: number) => (b === 0 ? 0 : Math.min(1, Math.max(0, a / b)));
const plural = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;
const word = (n: number) => WORDS[n] ?? String(n);
const rate = (r: number) => `${String(Number((r * 100).toFixed(2)))}%`;

function ownerNames(h: StubHousehold, owners: readonly Share[]): string {
	return owners.map(([id]) => h.member(id)?.name ?? id).join(' and ');
}

function jointLine(h: StubHousehold, owners: readonly Share[]): string | undefined {
	if (owners.length < 2) return undefined;
	return owners.map(([id, pc]) => `${h.member(id)?.name ?? id} ${String(pc)}%`).join(' · ');
}

/** The totals in the currency the member reads them in, each the pound total at the day's rate, rounded once (MA-213:
 * £444,951 is ₹5,00,56,988, $578,436 or €520,593). In rupees, India is its own rupee sum; in every currency the last
 * part of each split is the rest, so each split still adds up (the board's own rule). */
function inDisplay(t: Totals, currency: DisplayCurrency, rates: Rates) {
	if (currency === 'GBP') {
		return {
			...t,
			members: t.members.map((m) => m.net)
		};
	}
	const x = (n: number) => inCurrency(n, 'GBP', currency, rates);
	const net = x(t.net);
	const own = x(t.own);
	const liquid = x(t.liquid);
	const fixed = x(t.fixed);
	const first = t.members.slice(0, -1).map((m) => x(m.net));
	const members = t.members.length > 0 ? [...first, net - first.reduce((a, b) => a + b, 0)] : [];
	const ind = currency === 'INR' ? t.indInr : x(t.ind);
	return {
		...t,
		net,
		own,
		owe: own - net,
		ind,
		uk: net - ind,
		liquid,
		fixed,
		locked: own - liquid - fixed,
		members
	};
}

/** A change to a debt that a check-in recorded (MA-205): what it moved the view's net worth by, in pounds, and its words. */
function checkInChange(h: StubHousehold, view: View, change: Change) {
	if (change.line === undefined) return undefined;
	const debt = [...h.debts, ...h.closed].find((d) => d.id === change.recordId);
	if (!debt) return undefined;
	const now = h.closed.includes(debt) ? 0 : debt.balance;
	const moved =
		change.before === undefined ? 0 : toGbp(change.before - now, debt.ccy, h.rates) * weight(debt.owners, view);
	// What is owed is rounded once, so the total moves by the change in that rounded sum.
	const owed = h.debts.reduce((all, d) => all + toGbp(d.balance, d.ccy, h.rates) * weight(d.owners, view), 0);
	return { added: Math.round(owed + moved) - Math.round(owed), at: change.at, line: change.line };
}

function hero(h: StubHousehold, view: View, currency: DisplayCurrency, t: Totals, shown: number): Hero {
	const over = `Net worth · ${dayLabel(h.today)}`;
	// The rate the figures in force are at, and its day (MA-213): in pounds the rupee's, which the rupee records convert
	// at; in rupees, dollars or euros, that currency's.
	const pair = ratePair(currency === 'GBP' ? 'INR' : currency, h.rates);
	const rateLine = `${pair} · ECB reference rate, ${dayLabel(h.rates.day)} · prices at the ${PRICE_DAY} close`;
	if (h.empty) {
		return {
			over,
			line: 'Tell MyPaisa about one thing you own or owe, in your own words. The engine does the sums.',
			rate: rateLine
		};
	}
	const net = money(shown, currency);
	const places = [...new Set([...h.assets, ...h.debts].map((r) => r.country))];
	const where = places.length > 1 ? 'the UK and India' : places[0] === 'IN' ? 'India' : 'the UK';
	const across = `Across ${plural(t.nAssets + t.nDebts, 'record')} in ${where}`;
	const change = h.lastChange;
	const record = change && h.assets.find((a) => a.id === change.recordId);
	// MA-205: a payment a check-in recorded moves a debt; Undo says so with no figure.
	const paid = change && checkInChange(h, view, change);
	if (paid?.added === 0) return { over, net, line: `at ${timeOf(paid.at)} · ${paid.line}`, rate: rateLine };
	const added = paid ? paid.added : record ? toGbp(record.value, record.ccy, h.rates) * weight(record.owners, view) : 0;
	if (!change || (!record && !paid) || added === 0) return { over, net, line: across, rate: rateLine };

	const inr = currency === 'INR';
	const delta = currency === 'GBP' ? Math.round(added) : inCurrency(added, 'GBP', currency, h.rates);
	const crore = inr && shown >= 10_000_000 ? ` · about ₹${(shown / 10_000_000).toFixed(2)} crore in all` : '';
	return {
		over,
		net,
		delta: money(delta, currency, '▲ '),
		rollFrom: whole(shown - delta),
		changedAt: change.at.toISOString(),
		line: `at ${timeOf(change.at)} · ${paid ? paid.line : `${record?.name ?? ''}, ${change.how}`}${crore}`,
		rate: rateLine
	};
}

/** Home's two chart cards (MA-359; board Web v4 · Home charts, MA-355 c 1a), in place of the meters card they supersede.
 * Each names the view and currency it is for and reads its own query, so it loads, fails and empties by itself. */
function chartCards(view: View, currency: DisplayCurrency): CardRow[] {
	return [
		{
			layout: 'one',
			columns: [
				[{ id: 'own-owe', title: 'What we own and owe', aside: '', parts: [{ kind: 'ownowe', view, currency }] }]
			]
		},
		{
			layout: 'one',
			columns: [
				[
					{
						id: 'invested-owed',
						title: 'Invested against owed',
						aside: '',
						parts: [{ kind: 'investedowed', view, currency }]
					}
				]
			]
		}
	];
}

function byCountry(h: StubHousehold, view: View, t: Totals, d: ReturnType<typeof inDisplay>, c: DisplayCurrency) {
	const count = (country: string) => {
		const assets = h.assets.filter((a) => a.country === country && weight(a.owners, view) > 0).length;
		const debts = h.debts.filter((x) => x.country === country && weight(x.owners, view) > 0).length;
		return `${plural(assets, 'asset')}, ${debts === 1 ? '1 loan' : plural(debts, 'debt')}`;
	};
	const inr = c === 'INR';
	const india: Meter = {
		label: 'India',
		fig: money(d.ind, c),
		share: share(t.ind, t.net),
		tone: 'meter',
		note: `${percent(t.ind, t.net)} · ${count('IN')}, held in rupees${inr ? '' : ':'}`,
		...(inr ? {} : { noteFig: money(t.indInr, 'INR') }),
		aria: `India ${percent(t.ind, t.net)}`
	};
	const card: WealthCard = {
		id: 'by-country',
		title: 'By country',
		aside: `in ${MONEY_WORDS[c].many}`,
		parts: [
			{
				kind: 'meters',
				items: [
					{
						label: 'United Kingdom',
						fig: money(d.uk, c),
						share: share(t.uk, t.net),
						tone: 'meter',
						note: `${percent(t.uk, t.net)} · ${count('UK')}, held in pounds`,
						aria: `United Kingdom ${percent(t.uk, t.net)}`
					},
					india
				]
			}
		]
	};
	return card;
}

function byMember(t: Totals, d: ReturnType<typeof inDisplay>, c: DisplayCurrency): WealthCard {
	return {
		id: 'by-member',
		title: 'By member',
		aside: 'joint records by share',
		parts: [
			{
				kind: 'meters',
				items: t.members.map((m, i) => ({
					label: m.name,
					fig: money(d.members[i] ?? 0, c),
					share: share(m.net, t.net),
					tone: 'meter' as const,
					note: `${percent(m.net, t.net)} · ${SHARE_LINE[m.id] ?? 'their own records and their share of the joint ones'}`,
					aria: `${m.name} ${percent(m.net, t.net)}`
				}))
			},
			{ kind: 'text', text: JOINT_LINE }
		]
	};
}

function liquidity(h: StubHousehold, view: View, t: Totals, d: ReturnType<typeof inDisplay>, c: DisplayCurrency) {
	const mine = h.assets.filter((a) => weight(a.owners, view) > 0);
	const locked = mine.filter((a) => liquidityOf(a) === 'locked');
	const homes = locked.filter((a) => a.kind === 'property').length;
	const pensions = locked.filter((a) => a.unlocks_at !== undefined);
	const next = mine
		.filter((a) => a.matures && a.at_maturity !== undefined)
		.sort((a, b) => (a.matures ?? '').localeCompare(b.matures ?? ''))[0];
	const lockedNote = [
		homes > 0 ? `${word(homes)} ${homes === 1 ? 'home' : 'homes'}` : '',
		pensions.length > 0
			? `${word(pensions.length)} ${pensions.length === 1 ? 'pension that unlocks' : 'pensions that unlock'} at ${String(pensions[0]?.unlocks_at ?? '')}`
			: ''
	]
		.filter(Boolean)
		.join(', and ');
	const pc = (n: number) => `${String(Math.round(share(n, t.own) * 1000) / 10)}%`;
	const card: WealthCard = {
		id: 'liquidity',
		title: 'Liquid and locked',
		aside: `${percent(t.locked, t.own)} is locked`,
		parts: [
			{
				kind: 'stack',
				aria: `Liquid now ${pc(t.liquid)}, fixed term ${pc(t.fixed)}, locked ${pc(t.locked)} of what we own`,
				items: [
					{
						label: 'Liquid now',
						fig: money(d.liquid, c),
						share: share(t.liquid, t.own),
						tone: 'chart-2',
						note: `${plural(t.nLiquid, 'record')}: cash, savings, funds and shares`
					},
					{
						label: 'Fixed term',
						fig: money(d.fixed, c),
						share: share(t.fixed, t.own),
						tone: 'chart-5',
						note: next
							? `${String(t.nFixed)} pay out at maturity; next ${SHORT_NAME[next.id] ?? next.name},`
							: `${String(t.nFixed)} pay out at maturity`,
						...(next?.matures && next.at_maturity !== undefined
							? { noteFig: money(next.at_maturity, next.ccy), noteAfter: `on ${dayLabel(next.matures)}` }
							: {})
					},
					{
						label: 'Locked',
						fig: money(d.locked, c),
						share: share(t.locked, t.own),
						tone: 'chart-4',
						note: lockedNote || 'nothing locked'
					}
				]
			}
		]
	};
	return card;
}

/** One dated line, with the record it belongs to, so a member's view shows only what is theirs. */
function dueItem(
	h: StubHousehold,
	when: string,
	record: string | undefined,
	rest: Omit<DueItem, 'id' | 'today' | 'weekday' | 'day' | 'month'>
): DueItem & { owners?: readonly Share[] } {
	const p = dayParts(when);
	const today = when.slice(0, 10) <= h.today;
	const owners = [...h.assets, ...h.debts].find((r) => r.id === record)?.owners;
	return {
		id: `${when}:${rest.title}`,
		today,
		weekday: today ? 'Today' : p.weekday,
		day: today ? dayParts(h.today).day : p.day,
		month: today ? dayParts(h.today).month : p.month,
		...rest,
		...(owners ? { owners } : {})
	};
}

/** A valuation check-in's value was corrected in place today, which answers it (MA-201). */
function answeredInPlace(h: StubHousehold, a: StubAsset): boolean {
	return h.recordCorrections.some((c) => c.recordId === a.id && c.field === 'value' && a.valued === h.today);
}

/** A valuation check-in's line, its figure one an admin corrects in place, and what the last correction said (MA-201;
 * board Web v4 · Correct in place, f1, Home). */
function valuationAsk(h: StubHousehold, a: StubAsset, asks: string): Pick<DueItem, 'note' | 'noteEdit' | 'saved'> {
	const answered = answeredInPlace(h, a);
	const edit = valueEditOf(
		h,
		a,
		'Your estimate. Save writes a correction with its audit row and answers the check-in. Net worth follows, the engine’s figure.'
	);
	const saved = assetSaved(h, a.id);
	return {
		note: answered ? 'Answered in place:' : asks,
		...(edit ? { noteEdit: { ...edit, sub: `${edit.sub ?? 'Not valued yet'} · this morning’s check-in asks` } } : {}),
		...(saved ? { saved } : {})
	};
}

function due(h: StubHousehold, view: View): WealthCard {
	const asset = (id: string) => h.assets.find((a) => a.id === id);
	const debt = (id: string) => h.debts.find((x) => x.id === id);
	const asks = { tone: 'pause', text: 'Asks you' } as const;
	const autopay = { tone: 'neutral', text: 'Autopay' } as const;
	const home = asset('home');
	const pune = asset('pune');
	const mortgage = debt('mortgage');
	const hdfc = debt('hdfc');
	const car = debt('car');
	const items = [
		home &&
			dueItem(h, '2026-10-26', 'home', {
				title: 'Valuation due: Home, Reading',
				...valuationAsk(h, home, 'Asks: still about'),
				noteFig: money(home.value, home.ccy),
				chip: answeredInPlace(h, home) ? { tone: 'add', text: 'Done' } : asks
			}),
		pune &&
			dueItem(h, '2026-10-26', 'pune', {
				title: 'Valuation overdue: Flat, Pune',
				...valuationAsk(h, pune, `Due since ${shortDay(pune.valuation_due ?? h.today)}. Asks: still about`),
				noteFig: money(pune.value, pune.ccy),
				chip: answeredInPlace(h, pune) ? { tone: 'add', text: 'Done' } : asks
			}),
		mortgage?.payment !== undefined &&
			dueItem(h, NOV_DUE.mortgage, 'mortgage', {
				title: 'Mortgage · Nationwide',
				note: 'UK · joint, 50% each',
				fig: money(mortgage.payment, mortgage.ccy),
				chip: autopay
			}),
		dueItem(h, OCTOBER_CLOSES, undefined, {
			title: "Close October's budget",
			note: 'Anything not on a statement?',
			chip: asks
		}),
		hdfc?.payment !== undefined &&
			dueItem(h, NOV_DUE.hdfc, 'hdfc', {
				title: 'Home loan EMI · HDFC',
				...emiDue(h, hdfc.balance),
				fig: money(hdfc.payment, hdfc.ccy),
				chip: h.answerOf(EMI_NOV)?.answer === 'paid' ? { tone: 'add', text: 'Done' } : asks
			}),
		// MA-205: once November's EMI is paid, December's joins what is due.
		hdfc?.payment !== undefined &&
			h.answerOf(EMI_NOV)?.answer === 'paid' &&
			dueItem(h, emiFigures().next, 'hdfc', {
				title: 'Home loan EMI · HDFC',
				note: 'India · Arun · December’s',
				fig: money(hdfc.payment, hdfc.ccy),
				chip: asks
			}),
		asset('ppfas') &&
			dueItem(h, NOV_DUE.sip, 'ppfas', {
				title: 'SIP · Parag Parikh',
				note: 'India · Asha',
				fig: money(10000, 'INR'),
				chip: asks
			}),
		car?.payment !== undefined &&
			dueItem(h, NOV_DUE.car, 'car', {
				title: 'Car loan · Close Brothers',
				note: 'UK · Arun',
				fig: money(car.payment, car.ccy),
				chip: autopay
			})
	]
		.filter((it) => it !== undefined && it !== false)
		.filter((it) => !it.owners || weight(it.owners, view) > 0)
		.map(({ owners: _owners, ...it }) => it);
	return {
		id: 'due',
		title: "What's due",
		aside: 'next 30 days',
		parts: [
			{ kind: 'due', items },
			{
				kind: 'text',
				// MA-205: the card bill paid in its check-in leaves what is due.
				text:
					h.answerOf(CARD_NOV)?.answer === 'paid'
						? 'Each check-in arrives in the chat; one tap records it.'
						: 'Also Fri 20 Nov: the Barclaycard bill, from the statement on Sun 1 Nov. Each check-in arrives in the chat; one tap records it.'
			}
		]
	};
}

/** November's EMI as its check-in left it (MA-205; board Web v4 · Check-ins): paid, with what is left to pay and the
 * row ticked to Done; open again after Undo; or as it was asked. */
function emiDue(h: StubHousehold, balance: number): Pick<DueItem, 'note' | 'noteFig' | 'done'> {
	const answer = h.answerOf(EMI_NOV);
	if (answer?.answer === 'paid') {
		return { note: `Paid ${timeOf(answer.at)} · left to pay`, noteFig: money(balance, 'INR'), done: true };
	}
	if (answer?.answer === 'undone')
		return { note: 'Open again after Undo · left to pay', noteFig: money(balance, 'INR') };
	return { note: 'India · Arun' };
}

function debtNote(h: StubHousehold, d: StubDebt): string {
	const whose = d.owners.length > 1 ? `joint ${String(d.owners[0]?.[1] ?? 50)}% each` : ownerNames(h, d.owners);
	const fixed =
		d.rate !== undefined && d.rate_note?.startsWith('fixed to ')
			? ` · fixed ${rate(d.rate)} ${d.rate_note.slice('fixed '.length).split(',')[0] ?? ''}`
			: '';
	return `${COUNTRY[d.country]} · ${whose}${fixed} ·`;
}

function runoff(h: StubHousehold, view: View, d: ReturnType<typeof inDisplay>, c: DisplayCurrency): WealthCard {
	const loans = h.debts
		.filter((x) => weight(x.owners, view) > 0 && x.balance > 0 && x.ends)
		.map((x) => ({ x, months: monthsBetween(h.today, x.ends ?? h.today) }))
		.sort((a, b) => a.months - b.months);
	const longest = loans.at(-1);
	const span = longest?.months ?? 0;
	const items: RunoffItem[] = loans.map(({ x, months }) => ({
		id: x.id,
		name: x.name.replace(/ \((.+)\)$/, (_m, what: string) => `, the ${what}`),
		fig: money(x.balance * weight(x.owners, view), x.ccy),
		share: share(months, span),
		note: debtNote(h, x),
		...(x.payment !== undefined ? { noteFig: money(x.payment, x.ccy, undefined, ' a month') } : {}),
		ends: `paid off ${dayLabel(x.ends ?? h.today, true)}`,
		aria: `${(x.name.split(' · ')[0] ?? x.name).trim()}, ${plural(months, 'month')} left`
	}));
	const axis: AxisTick[] = [];
	if (longest?.x.ends) {
		const start = Number(h.today.slice(0, 4));
		const end = Number(longest.x.ends.slice(0, 4));
		axis.push({ label: 'Now', at: 0 });
		for (let y = Math.ceil((start + 1) / 5) * 5; y < end; y += 5) {
			axis.push({ label: String(y), at: share(monthsBetween(h.today, `${String(y)}-01-01`), span) });
		}
		const last = dayParts(longest.x.ends);
		axis.push({ label: `${last.month} ${last.year}`, at: 1 });
	}
	const cleared = h.debts.find(
		(x) => x.kind === 'credit_card' && x.balance === 0 && x.statement && weight(x.owners, view) > 0
	);
	return {
		id: 'runoff',
		title: 'What we owe, and how it runs off',
		aside: 'in all',
		asideFig: money(d.owe, c),
		parts: [
			{ kind: 'runoff', items, axis },
			cleared?.statement
				? {
						kind: 'text',
						text: `${cleared.name}: nothing owed; October's`,
						fig: money(cleared.statement.balance, cleared.ccy),
						after: `was paid in full on ${dayLabel(cleared.statement.due)}. Each loan frees its payment when it ends.`
					}
				: { kind: 'text', text: 'Each loan frees its payment when it ends.' }
		]
	};
}

function maturing(h: StubHousehold, view: View): WealthCard {
	const items: DueItem[] = h.assets
		.filter((a) => a.matures && weight(a.owners, view) > 0)
		.sort((a, b) => (a.matures ?? '').localeCompare(b.matures ?? ''))
		.map((a) => {
			const p = dayParts(a.matures ?? h.today);
			const who = `${COUNTRY[a.country]} · ${ownerNames(h, a.owners)}`;
			const base = {
				id: a.id,
				today: false,
				weekday: p.weekday,
				day: p.day,
				month: p.month,
				year: p.year,
				title: a.name
			};
			if (a.at_maturity !== undefined) {
				return {
					...base,
					note: `${who} · ${rate(a.rate ?? 0)} · now`,
					noteFig: money(a.value, a.ccy),
					fig: money(a.at_maturity, a.ccy),
					chip: { tone: 'pause', text: 'Asks you' }
				};
			}
			if (a.sum_assured !== undefined) {
				return {
					...base,
					note: `${who} · sum assured`,
					noteFig: money(a.sum_assured, a.ccy),
					chip: { tone: 'neutral', text: 'Policy' }
				};
			}
			return {
				...base,
				note: `${who} · ${rate(a.rate ?? 0)} · now`,
				noteFig: money(a.value, a.ccy),
				chip: { tone: 'neutral', text: a.kind.toUpperCase() }
			};
		});
	return {
		id: 'maturing',
		title: 'Maturing next',
		aside: 'what the fixed terms pay',
		parts: [{ kind: 'due', items }]
	};
}

function assetNote(h: StubHousehold, a: StubAsset): string {
	if (a.owners.length > 1) {
		if (!a.valued) return a.account ?? 'joint';
		const overdue = a.valuation_due !== undefined && a.valuation_due < h.today;
		return `valued ${shortDay(a.valued)}${overdue ? ' · overdue' : ''}`;
	}
	const who = ownerNames(h, a.owners);
	if (a.unlocks_at !== undefined) return `${who} · unlocks at ${String(a.unlocks_at)}`;
	return a.account ? `${who} · ${a.account}` : who;
}

function largest(h: StubHousehold, view: View, c: DisplayCurrency): WealthCard {
	const ranked = h.assets
		.map((a) => ({ a, w: weight(a.owners, view), gbp: toGbp(a.value, a.ccy, h.rates) * weight(a.owners, view) }))
		.filter((x) => x.w > 0)
		.sort((a, b) => b.gbp - a.gbp);
	const top = ranked.slice(0, 5);
	const others = ranked.slice(5);
	// Each record in its own currency, with the member's beside it when that differs: "≈ £97,778" in pounds, as the
	// board writes it; plain in rupees, dollars and euros ("€5,845", MA-279).
	const rows: RecordRow[] = top.map(({ a, w }) => {
		const joint = jointLine(h, a.owners);
		const edit = valueEditOf(
			h,
			a,
			'Save writes a correction with its audit row. Net worth follows, the engine’s figure.'
		);
		const saved = assetSaved(h, a.id);
		const shown = inCurrency(a.value * w, a.ccy, c, h.rates);
		const alt = a.ccy === c ? undefined : money(shown, c, c === 'GBP' ? '≈ ' : undefined);
		return {
			id: a.id,
			lead:
				LEADS[a.id] ??
				a.name
					.replace(/[^A-Za-z]/g, '')
					.slice(0, 2)
					.toUpperCase(),
			name: a.name,
			place: `${COUNTRY[a.country]} · ${currencySymbol(a.ccy)}`,
			...(joint ? { joint } : {}),
			note: assetNote(h, a),
			fig: money(a.value * w, a.ccy),
			...(alt ? { alt } : {}),
			// The pencil corrects the record's own value, so it shows only where the row shows all of it (MA-201).
			...(w === 1 && edit ? { edit } : {}),
			...(saved ? { saved } : {})
		};
	});
	const restGbp = Math.round(others.reduce((s, x) => s + x.gbp, 0));
	return {
		id: 'largest',
		title: 'Largest assets',
		aside: 'each in its own currency',
		parts: [
			{ kind: 'rows', items: rows },
			...(others.length > 0
				? [
						{
							kind: 'text' as const,
							text: `${plural(others.length, 'more record')},`,
							fig: money(inCurrency(restGbp, 'GBP', c, h.rates), c),
							after: 'in all.'
						}
					]
				: []),
			{ kind: 'link', text: 'All assets', href: '/assets' }
		]
	};
}

/* ---------- this month's cash flow (MA-95; board MA-95 a 1a, the month in one bar) ---------- */

/** Which day Home is read on, for the cash flow and what moved net worth: a month under way (the figure set's Mon 26
 * Oct), or the first day of the next, before money moves (the boards' "1st of the month" states). */
export type HomeDay = 'so-far' | 'first-day';

/** The review states Home can be read in (the boards' states); Home as it stands reads none. */
export interface HomeReview {
	day?: HomeDay;
	moved?: MovedScenario;
}

const MONTHS = [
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
const monthOf = (id: string) => MONTHS[Number(id.slice(5, 7)) - 1] ?? '';
const said = (text: string): Said => ({ text });
const figSaid = (fig: Fig): Said => ({ fig });
const share1 = (a: number, b: number) => `${(b === 0 ? 0 : Math.round((a / b) * 1000) / 10).toFixed(1)}%`;
const lineOf = (b: BudgetView, id: LedgerLineId): LedgerLine | undefined => b.ledger.lines.find((l) => l.id === id);
const amountOf = (l: LedgerLine | undefined) => (l ? Number(l.fig.amount) : 0);
const listed = (names: readonly string[]) =>
	names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

/** The figure that follows a word in a line's words: the plan after "plan" in the total's. */
function figAfter(parts: readonly Said[], word: string): Fig | undefined {
	const at = parts.findIndex((p) => p.text?.replace(/[·\s]+/g, ' ').trim() === word);
	return at < 0 ? undefined : parts.slice(at + 1).find((p) => p.fig)?.fig;
}

/** A line's words with each amount, in order: "Arun" £4,350, "Asha" £3,050, "Pune rent" £160. */
function pairs(parts: readonly Said[]): { label: string; fig: Fig }[] {
	const out: { label: string; fig: Fig }[] = [];
	let label = '';
	for (const p of parts) {
		if (p.fig) {
			out.push({
				label: label
					.replace(/^[\s·]+/, '')
					.replace(/^expected:\s*/, '')
					.trim(),
				fig: p.fig
			});
			label = '';
		} else label += p.text ?? '';
	}
	return out;
}

/** The EMIs' names as a row writes them: "Mortgage, car loan and HDFC"; "Half the mortgage, the car loan and HDFC". */
function emiWords(line: LedgerLine, member: boolean, days = false): string {
	const named = pairs(line.sub).map(({ label }) => {
		const acronym = /^[A-Z]{2,}/.test(label);
		const word = acronym ? label : label.toLowerCase();
		const key = label.toLowerCase().includes('mortgage') ? 'mortgage' : label === 'HDFC' ? 'hdfc' : 'car';
		return {
			when: NOV_DUE[key],
			text: days
				? `${word} ${dayLabel(NOV_DUE[key])}`
				: member && !acronym && !word.startsWith('half ')
					? `the ${word}`
					: word
		};
	});
	// On the first day each EMI is named with the day it is taken, in the order they fall.
	if (days) named.sort((a, b) => a.when.localeCompare(b.when));
	const names = named.map((n) => n.text);
	const text = days ? names.join(', ') : listed(names);
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/** This month's cash flow for the view, in the member's currency, read from the Budget's own month as the Budget page
 * reads it (`buildBudget`), so the card and the page say the same figures. */
export function buildCashFlow(
	h: StubHousehold,
	view: View,
	currency: DisplayCurrency,
	day: HomeDay = 'so-far'
): CashFlow {
	const now = new Date(`${h.today}T09:00:00`);
	const october = buildBudget(h, { month: FIRST_MONTH, view, currency }, now);
	if (october.empty) {
		return {
			state: 'no-budget',
			title: 'This month’s cash flow',
			href: '/budget',
			leftLine: '',
			bar: [],
			barAria: '',
			axis: '',
			rows: [],
			foot: [],
			footHidden: '',
			aria: [said('This month’s cash flow: no budget yet. Opens Budget.')]
		};
	}
	return day === 'first-day' ? firstDay(h, view, currency, october, now) : soFar(h, view, currency, october);
}

function soFar(h: StubHousehold, view: View, currency: DisplayCurrency, b: BudgetView): CashFlow {
	const member = view === HOUSEHOLD ? undefined : h.member(view);
	const fig = (n: number, pre = ''): Fig => money(Math.abs(n), currency, pre || undefined);
	const spendLine = lineOf(b, 'spending');
	const emiLine = lineOf(b, 'emis');
	const sipLine = lineOf(b, 'sip');
	const income = amountOf(lineOf(b, 'income'));
	const spend = amountOf(spendLine);
	const emis = amountOf(emiLine);
	const sip = amountOf(sipLine);
	const left = Number(b.ledger.total.fig.amount);
	const planned = Number(figAfter(b.ledger.total.sub, 'plan')?.amount ?? left);
	const plan = income - emis - sip - planned;
	const title = `${monthOf(FIRST_MONTH)}’s cash flow`;
	const whose = member ? (view === h.me ? 'your' : `${member.name}’s`) : 'the household’s';
	const gap = left - planned;
	const verdict: CashFlow['verdict'] = !spendLine
		? { said: [said(`No spending on ${whose} lines, so nothing to set against a plan`)], tone: 'plain' }
		: gap === 0
			? { said: [said('On the '), figSaid(fig(planned)), said(' planned')], tone: 'plain' }
			: {
					said: [
						figSaid(fig(gap, gap > 0 ? '▲ ' : '▼ ')),
						said(gap > 0 ? ' more than the ' : ' less than the '),
						figSaid(fig(planned)),
						said(' planned')
					],
					tone: gap > 0 ? 'up' : 'down'
				};
	const under = plan - spend;
	const rows: FlowRow[] = [];
	if (spendLine)
		rows.push({
			key: 'spending',
			label: 'Spending',
			note:
				under === 0
					? [said('on the '), figSaid(fig(plan)), said(' plan')]
					: [
							figSaid(fig(under, under > 0 ? '▼ ' : '▲ ')),
							said(under > 0 ? ' under the ' : ' over the '),
							figSaid(fig(plan)),
							said(' plan')
						],
			fig: fig(spend),
			share: share1(spend, income)
		});
	if (emiLine)
		rows.push({
			key: 'emis',
			label: 'EMIs',
			note: [said(emiWords(emiLine, member !== undefined))],
			fig: fig(emis),
			share: share1(emis, income)
		});
	if (sipLine)
		rows.push({
			key: 'sip',
			label: 'SIP',
			note: [said('Parag Parikh Flexi Cap')],
			fig: fig(sip),
			share: share1(sip, income)
		});
	const parts = [
		{ key: 'spending' as const, n: spend, words: 'spending' },
		{ key: 'emis' as const, n: emis, words: 'EMIs' },
		{ key: 'sip' as const, n: sip, words: 'SIP' },
		{ key: 'left' as const, n: Math.max(0, left), words: 'left over' }
	].filter((p) => p.n > 0);
	const tail = memberTail(h, view, b);
	const closes = `${monthOf(FIRST_MONTH)} closes on ${dayLabel(OCTOBER_CLOSES)}`;
	const { foot, footHidden } =
		currency === 'GBP'
			? takeHome(h, view, b, tail, `${closes}, when its statements are in.`)
			: (() => {
					const words = `In ${MONEY_WORDS[currency].many} at ${ratePair(currency, h.rates)}, ${dayLabel(h.rates.day)}: each line is its pounds at that rate, as Budget shows it. ${tail || `${closes}.`}`;
					return { foot: [said(words)], footHidden: words };
				})();
	const aria: Said[] = [said(`${title} so far: take-home `), figSaid(fig(income))];
	if (spendLine)
		aria.push(said('; spending '), figSaid(fig(spend)), said(' of '), figSaid(fig(plan)), said(' planned'));
	if (emiLine) aria.push(said('; EMIs '), figSaid(fig(emis)));
	if (sipLine) aria.push(said('; SIP '), figSaid(fig(sip)));
	aria.push(said('; '), figSaid(fig(left)), said(` left over, ${share1(left, income)} of take-home. Opens Budget.`));
	return {
		state: 'month',
		title,
		href: '/budget',
		left: money(left, currency),
		leftLine: `left over so far, ${share1(left, income)} of take-home`,
		verdict,
		bar: parts.map((p) => ({ key: p.key, share: income === 0 ? 0 : p.n / income })),
		barAria: `Of the take-home: ${parts.map((p) => `${p.words} ${share1(p.n, income)}`).join(', ')}`,
		axis: 'So far, of the take-home',
		total: money(income, currency),
		rows,
		foot,
		footHidden,
		aria
	};
}

/** Why a member's lines leave something out, as the board says it: the SIP is the other member's, or the spending
 * plan is kept under the admin. */
function memberTail(h: StubHousehold, view: View, b: BudgetView): string {
	if (view === HOUSEHOLD) return '';
	const all = buildBudget(h, { month: FIRST_MONTH, view: HOUSEHOLD, currency: 'GBP' }, new Date(`${h.today}T09:00:00`));
	const sipOwner = h.assets.find((a) => a.id === 'ppfas')?.owners[0]?.[0];
	const admin = h.members.find((m) => m.admin)?.name ?? 'Arun';
	if (!lineOf(b, 'spending') && lineOf(all, 'spending'))
		return `The spending plan and ${monthOf(FIRST_MONTH)}’s statements are kept under ${admin}, so Spending is not here; Household shows every line.`;
	if (!lineOf(b, 'sip') && lineOf(all, 'sip'))
		return `The SIP is ${h.member(sipOwner ?? '')?.name ?? 'another member'}’s, so it is not here; Household shows every line.`;
	return '';
}

/** "Take-home: Arun £4,350, Asha £3,050 and the Pune rent £160." from the income line's own words and amounts; with
 * Hide amounts on, the board keeps the names: "Take-home: Arun’s and Asha’s pay and the Pune rent." */
function takeHome(h: StubHousehold, view: View, b: BudgetView, tail: string, closes: string) {
	const income = lineOf(b, 'income');
	const items = pairs(income?.sub ?? []).map(({ label, fig }, i) => {
		const rent = /rent$/i.test(label);
		const name = rent ? (label.startsWith('half') ? label : `the ${label}`) : label;
		if (view === HOUSEHOLD || rent || i > 0) return { name, fig, pay: !rent };
		return { name: view === h.me ? 'your pay' : `${h.member(view)?.name ?? label}’s pay`, fig, pay: false };
	});
	const foot: Said[] = [said('Take-home: ')];
	items.forEach((it, i) => {
		foot.push(said(`${i === 0 ? '' : i === items.length - 1 ? ' and ' : ', '}${it.name} `), figSaid(it.fig));
	});
	const after = view === HOUSEHOLD ? closes : tail;
	foot.push(said(`.${after ? ` ${after}` : ''}`));
	const pays = items.filter((it) => it.pay).map((it) => `${it.name}’s`);
	const rest = items.filter((it) => !it.pay).map((it) => it.name);
	const hidden = [pays.length > 0 ? `${listed(pays)} pay` : '', ...rest].filter(Boolean);
	return { foot, footHidden: `Take-home: ${listed(hidden)}.${after ? ` ${after}` : ''}` };
}

function firstDay(h: StubHousehold, view: View, currency: DisplayCurrency, october: BudgetView, now: Date): CashFlow {
	const b = buildBudget(h, { month: OPEN_MONTH, view, currency }, now);
	const member = view !== HOUSEHOLD;
	const income = amountOf(lineOf(b, 'income'));
	const spendLine = lineOf(b, 'spending');
	const emiLine = lineOf(b, 'emis');
	const sipLine = lineOf(b, 'sip');
	const left = Number(b.ledger.total.fig.amount);
	const octLeft = Number(october.ledger.total.fig.amount);
	const octIncome = amountOf(lineOf(october, 'income'));
	const title = `${monthOf(OPEN_MONTH)}’s cash flow`;
	const rows: FlowRow[] = [];
	if (spendLine)
		rows.push({
			key: 'spending',
			label: 'Spending plan',
			note: [
				said(`${spendLine.sub[0]?.text?.split(' · ')[0] ?? ''} · actuals come with ${monthOf(OPEN_MONTH)}’s statements`)
			],
			fig: money(amountOf(spendLine), currency),
			share: 'planned'
		});
	if (emiLine)
		rows.push({
			key: 'emis',
			label: 'EMIs',
			note: [said(emiWords(emiLine, member, true))],
			fig: money(amountOf(emiLine), currency),
			share: 'planned'
		});
	if (sipLine)
		rows.push({
			key: 'sip',
			label: 'SIP',
			note: [said(`Parag Parikh Flexi Cap · ${dayLabel(NOV_DUE.sip)}`)],
			fig: money(amountOf(sipLine), currency),
			share: 'planned'
		});
	const bar = [
		{ key: 'spending' as const, n: amountOf(spendLine) },
		{ key: 'emis' as const, n: amountOf(emiLine) },
		{ key: 'sip' as const, n: amountOf(sipLine) },
		{ key: 'left' as const, n: Math.max(0, left) }
	].filter((p) => p.n > 0);
	const closed = `${monthOf(FIRST_MONTH)} closed this morning at 09:02`;
	return {
		state: 'first-day',
		title,
		href: '/budget',
		left: money(left, currency),
		leftLine: `planned to be left over, ${share1(left, income)} of take-home`,
		verdict: { said: [said('Nothing has come in or gone out yet')], tone: 'plain' },
		bar: bar.map((p) => ({ key: p.key, share: income === 0 ? 0 : p.n / income })),
		barAria: 'The plan, of the take-home: spending, EMIs, SIP and what is left over, in outline until money moves',
		axis: 'The plan, of the take-home expected',
		total: money(income, currency),
		rows,
		foot: [
			said(`${closed}: `),
			figSaid(money(octLeft, currency)),
			said(` left over, ${share1(octLeft, octIncome)} of take-home.`)
		],
		footHidden: `${closed}, with ${share1(octLeft, octIncome)} of take-home left over.`,
		aria: [
			said(`${title}: nothing has come in or gone out yet. Planned: `),
			figSaid(money(left, currency)),
			said(` left over, ${share1(left, income)} of `),
			figSaid(money(income, currency)),
			said(` take-home. ${monthOf(FIRST_MONTH)} closed with `),
			figSaid(money(octLeft, currency)),
			said(' left over. Opens Budget.')
		]
	};
}

function cashFlowCard(flow: CashFlow): WealthCard {
	return { id: 'cash-flow', title: flow.title, aside: '', parts: [{ kind: 'cashflow', flow }] };
}

/** What moved net worth and where the saving went: two cards straight under the hero (board MA-95 b 2b). */
function movedRow(
	h: StubHousehold,
	view: View,
	label: string,
	currency: DisplayCurrency,
	review: HomeReview
): CardRow[] {
	const scenario = review.moved ?? (review.day === 'first-day' ? 'first-day' : 'october');
	const built = buildMoved(h, view, label, currency, scenario);
	if (!built) return [];
	const moved: WealthCard = {
		id: 'moved',
		title: built.moved.title,
		aside: '',
		parts: [{ kind: 'moved', moved: built.moved }]
	};
	if (!built.saving) return [{ layout: 'one', columns: [[moved]] }];
	const saving: WealthCard = {
		id: 'saving',
		title: built.saving.title,
		aside: '',
		parts: [{ kind: 'saving', saving: built.saving }]
	};
	return [{ layout: 'two', columns: [[moved], [saving]] }];
}

function emptyRows(): CardRow[] {
	return [
		{
			layout: 'one',
			columns: [
				[
					{
						id: 'say-it',
						title: 'Say it the way you would to a friend',
						aside: 'in the chat',
						parts: [
							{
								kind: 'text',
								text: '"£5,000 in Monzo savings, instant access." "Our flat in Pune, bought for 65 lakh in 2015." "The mortgage with Nationwide, £1,456 a month." The agent asks only what is missing, one thing at a time, and nothing is saved until you Confirm.'
							},
							{
								kind: 'text',
								text: 'Your net worth, each country, each member, what is liquid and what is due will build here as records arrive, in pounds or rupees.'
							}
						]
					},
					{
						id: 'start',
						title: 'Or start from one of these',
						aside: 'each opens the chat',
						parts: [
							{
								kind: 'list',
								items: [
									{
										id: 'savings',
										icon: 'piggy-bank',
										title: 'A savings account or cash',
										note: 'Which bank, and roughly how much',
										action: 'Open in chat'
									},
									{
										id: 'property',
										icon: 'house',
										title: 'A property, in the UK or India',
										note: 'Where, whose, and what it is worth to you',
										action: 'Open in chat'
									},
									{
										id: 'debt',
										icon: 'landmark',
										title: 'A loan, a mortgage or a card',
										note: 'Who lends, the payment, and when it ends',
										action: 'Open in chat'
									},
									{
										id: 'statement',
										icon: 'file-text',
										title: 'A statement or a screenshot',
										note: 'A PDF, CSV or picture; the agent reads it and asks',
										action: 'Open in chat'
									}
								]
							},
							{
								kind: 'text',
								text: 'No form here creates a record: each of these starts a conversation, and only Confirm saves.'
							}
						]
					}
				]
			]
		}
	];
}

export function buildOverview(
	h: StubHousehold,
	view: View,
	currency: DisplayCurrency,
	review: HomeReview = {}
): Overview {
	const known = view === HOUSEHOLD || h.member(view) !== undefined ? view : HOUSEHOLD;
	const t = totals(h, known);
	const d = inDisplay(t, currency, h.rates);
	const views = [
		{ id: HOUSEHOLD, label: 'Household' },
		{ id: h.me, label: 'Me' },
		...h.members.filter((m) => m.id !== h.me).map((m) => ({ id: m.id, label: m.name }))
	];
	const who = views.find((v) => v.id === known)?.label ?? 'Household';
	const base = {
		empty: h.empty,
		head: `${who} · ${dayLabel(h.today)} · Illustrative figures`,
		view: known,
		views,
		currency,
		hero: hero(h, known, currency, t, d.net),
		foot: FOOT
	};
	const flow = cashFlowCard(buildCashFlow(h, known, currency, review.day));
	if (h.empty)
		return {
			...base,
			rows: [...chartCards(known, currency), ...emptyRows(), { layout: 'one', columns: [[flow]] }]
		};
	// What moved net worth and where the saving went sit straight under the hero (MA-95 b 2b). Under the chart cards the
	// two columns stay balanced by height (Arun, 25 Nov 2026): the month's cash flow first on the left (MA-95 a 1a), then
	// By country and By member; Liquid and locked, What's due and the run-off on the right; then Maturing next beside
	// Largest assets.
	const left = [flow, byCountry(h, known, t, d, currency)];
	if (known === HOUSEHOLD) left.push(byMember(t, d, currency));
	return {
		...base,
		rows: [
			...movedRow(h, known, who, currency, review),
			...chartCards(known, currency),
			{
				layout: 'two',
				columns: [left, [liquidity(h, known, t, d, currency), due(h, known), runoff(h, known, d, currency)]]
			},
			{ layout: 'two', columns: [[maturing(h, known)], [largest(h, known, currency)]] }
		]
	};
}
