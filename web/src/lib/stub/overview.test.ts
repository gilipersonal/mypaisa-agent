import { describe, expect, it } from 'vitest';
import { timeOf } from '#lib/chat/days.ts';
import { convert, ratePair } from '#lib/formatting/fx.ts';
import type { DisplayCurrency, Part, WealthCard } from '#lib/wealth/overview.ts';
import { buildMoved } from './attribution.ts';
import { buildBudget } from './budget-page.ts';
import { FIRST_MONTH, OPEN_MONTH } from './budget-plan.ts';
import { monthOf } from './checkins.ts';
import { dayLabel, monthsBetween } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { investedToday } from './home-charts.ts';
import { StubHousehold, type StubAsset, type StubMember } from './household.ts';
import {
	MEMBERS,
	V5,
	adminOf,
	expectAt,
	figuresWith,
	nonAdmins,
	plansWith,
	rupeesOf,
	scenesWith,
	totalsOf
} from './oracle.ts';
import { buildCashFlow, buildOverview } from './overview.ts';
import { monzoSavings } from './records.ts';
import { netWorth } from './display.ts';
import { HOUSEHOLD, toGbp } from './sums.ts';

const ADMIN = adminOf();
const OTHER = nonAdmins()[0] ?? ADMIN;
const AT = new Date(SCENES.first_record.registered);
const FIRST = SCENES.first_record.record;
const CLOSE = SCENES.budget_close;
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
const pct = (a: number, b: number) => `${String(Math.round((a / b) * 100))}%`;
const pct1 = (a: number, b: number) => `${(Math.round((a / b) * 1000) / 10).toFixed(1)}%`;
/** household-v5's records the stub counts: every one but the stale. */
const COUNTED = V5.totals.counted_ids.length;
const assetsIn = (country: string) => V5.assets.filter((a) => a.stale !== true && a.country === country);
const debtsIn = (country: string) => V5.debts.filter((d) => d.stale !== true && d.country === country);

function after(): StubHousehold {
	const h = new StubHousehold();
	h.add(monzoSavings('5000', [ADMIN.id]), AT, 'added in the chat');
	return h;
}

function card(h: StubHousehold, id: string, view = HOUSEHOLD, currency: DisplayCurrency = 'GBP'): WealthCard {
	const found = buildOverview(h, view, currency)
		.rows.flatMap((r) => r.columns.flat())
		.find((c) => c.id === id);
	if (!found) throw new Error(`no card ${id}`);
	return found;
}

function part<K extends Part['kind']>(c: WealthCard, kind: K): Extract<Part, { kind: K }> {
	const found = c.parts.find((p): p is Extract<Part, { kind: K }> => p.kind === kind);
	if (!found) throw new Error(`no ${kind} in ${c.id}`);
	return found;
}

/** What Home misses on a household (MA-380): the hero not `netWorth`'s figure, a member's line not built from the
 * members, a scenes check-in on a record the household holds missing from What's due, What moved not ending at the
 * hero, or the records' invested and owed today not the run's. */
function homeMisses(h: StubHousehold): string[] {
	const misses: string[] = [];
	const o = buildOverview(h, HOUSEHOLD, 'GBP');
	if (o.hero.net?.amount !== String(netWorth(h, 'GBP'))) misses.push('hero');
	const members = part(card(h, 'by-member'), 'meters').items;
	if (
		members.map((m) => m.label).join() !== h.members.map((m) => m.name).join() ||
		String(sum(members.map((m) => Number(m.fig.amount)))) !== o.hero.net?.amount
	)
		misses.push('by-member');
	const due = part(card(h, 'due'), 'due').items.map((d) => d.title);
	const asked = h.scenes.check_ins.filter((c) => {
		const a = h.assets.find((x) => x.id === c.record);
		const d = h.debts.find((x) => x.id === c.record);
		return c.record === undefined || a?.valuation_due !== undefined || a?.sip !== undefined || d?.kind === 'home_loan';
	});
	if (
		asked.some(
			(c) => !due.some((t) => t === c.what || t.endsWith(`: ${h.assets.find((a) => a.id === c.record)?.name ?? '?'}`))
		)
	)
		misses.push('due');
	const moved = buildMoved(h, HOUSEHOLD, 'Household', 'GBP')?.moved.head?.line;
	if (String(moved?.flatMap((p) => (p.fig ? [p.fig.amount] : []))[1]) !== o.hero.net?.amount) misses.push('moved');
	const run = h.plansSet.home_charts.today;
	const now = investedToday(h);
	if (now.invested !== run.invested || now.owed !== run.owed) misses.push('invested');
	return misses;
}

describe('MA-380: Home runs on household-v5 and its scenes', () => {
	it('MA-380 AC2: Home misses nothing on household-v5', () => {
		expect(homeMisses(new StubHousehold())).toEqual([]);
	});

	it('MA-380 AC2: a run whose today the records do not hold is named', () => {
		const plans = plansWith((p) => {
			p.home_charts.today.invested += 1;
		});
		expect(homeMisses(new StubHousehold({ plans }))).toEqual(['invested']);
	});

	it('MA-380 AC2: a fourth member is read as the three are: their line, their share, their view', () => {
		const fourth: StubMember = { id: 'm4', name: 'Fourth', role: 'member', admin: false };
		const figures = figuresWith((set) => {
			set.members.push(fourth);
			const pot = set.assets.find((a) => a.id === 'pot');
			if (pot)
				pot.owners = [
					[ADMIN.id, 50],
					[fourth.id, 50]
				];
		});
		const h = new StubHousehold({ figures });
		expect(homeMisses(h)).toEqual([]);
		expect(buildOverview(h, HOUSEHOLD, 'GBP').views.map((v) => v.label)).toEqual([
			'Household',
			'Me',
			...MEMBERS.filter((m) => m.id !== ADMIN.id).map((m) => m.name),
			fourth.name
		]);
		expect(Number(buildOverview(h, fourth.id, 'GBP').hero.net?.amount)).toBeGreaterThan(0);
	});
});

describe('the Overview before the first record', () => {
	const h = new StubHousehold();
	const o = buildOverview(h, HOUSEHOLD, 'GBP');

	it('MA-380 AC2: says whose it is, on the scenes’ day, and offers Household, Me and each other member', () => {
		expect(o.head).toBe(`Household · ${SCENES.clock.today_label}`);
		expect(o.views.map((v) => v.label)).toEqual(['Household', 'Me', ...nonAdmins().map((m) => m.name)]);
		expect(o.views.map((v) => v.id)).toEqual([HOUSEHOLD, ADMIN.id, ...nonAdmins().map((m) => m.id)]);
		expect(o.empty).toBe(false);
	});

	it('MA-380 AC4: the hero is netWorth’s figure, the scenes’ net worth, across every counted record', () => {
		expect(o.hero.over).toBe(`Net worth · ${SCENES.clock.today_label}`);
		expect(o.hero.net).toEqual({ amount: String(expectAt('start').net_gbp), currency: 'GBP' });
		expect(o.hero.line).toBe(`Across ${String(COUNTED)} records in the UK and India`);
		expect(o.hero.delta).toBeUndefined();
		expect(o.hero.rate).toBe(
			`${ratePair('INR', h.rates)} · ECB reference rate, ${dayLabel(V5.fx.as_of)} · prices at the ${SCENES.clock.prices_label}`
		);
		for (const [view] of [[HOUSEHOLD], ...MEMBERS.map((m) => [m.id])] as const)
			for (const c of ['GBP', 'INR', 'USD', 'EUR'] as const)
				expect(buildOverview(h, view, c).hero.net?.amount).toBe(String(netWorth(h, c, view)));
	});

	it('MA-95: lays out what moved net worth under the hero, the chart cards, then the month’s cash flow first on the left and the run-off on the right', () => {
		expect(o.rows.map((r) => r.columns.map((col) => col.map((c) => c.id)))).toEqual([
			[['moved'], ['saving']],
			[['own-owe']],
			[['invested-owed']],
			[
				['cash-flow', 'by-country', 'by-member'],
				['liquidity', 'due', 'runoff']
			],
			[['maturing'], ['largest']]
		]);
		expect(o.rows[0]?.layout).toBe('two');
	});
});

describe('the Overview after the scenes’ first record', () => {
	const h = after();
	const o = buildOverview(h, HOUSEHOLD, 'GBP');
	const at = expectAt('after_first_record');

	it('MA-380 AC3: moves the hero to the scenes’ figure and says what did it', () => {
		expect(o.hero.net?.amount).toBe(String(at.net_gbp));
		expect(o.hero.delta).toEqual({
			amount: String(at.net_gbp - expectAt('start').net_gbp),
			currency: 'GBP',
			pre: '▲ '
		});
		expect(o.hero.rollFrom).toBe(String(expectAt('start').net_gbp));
		expect(o.hero.changedAt).toBe(AT.toISOString());
		expect(o.hero.line).toBe(`at ${timeOf(AT)} · ${FIRST.name}, added in the chat`);
	});

	it('hands own and owe and invested against owed to their own cards, for the view and currency', () => {
		expect(card(h, 'own-owe')).toMatchObject({
			title: 'What we own and owe',
			parts: [{ kind: 'ownowe', view: HOUSEHOLD, currency: 'GBP' }]
		});
		expect(card(h, 'invested-owed', OTHER.id, 'INR')).toMatchObject({
			title: 'Invested against owed',
			parts: [{ kind: 'investedowed', view: OTHER.id, currency: 'INR' }]
		});
		expect(card(h, 'own-owe', 'nobody').parts[0]).toMatchObject({ view: HOUSEHOLD });
		const meters = o.rows
			.flatMap((r) => r.columns.flat())
			.flatMap((c) => c.parts)
			.flatMap((p) => (p.kind === 'meters' ? p.items.map((m) => m.label) : []));
		expect(meters).not.toContain('We own');
		expect(meters).not.toContain('We owe');
	});

	it('MA-380 AC3: by country: the scenes’ UK and India, India with its rupees beside it', () => {
		const [uk, india] = part(card(h, 'by-country'), 'meters').items;
		const t = totalsOf(HOUSEHOLD);
		expect(uk).toMatchObject({
			fig: { amount: String(at.by_country_gbp.UK) },
			note: `${pct(at.by_country_gbp.UK, at.net_gbp)} · ${String(assetsIn('UK').length + 1)} assets, ${String(debtsIn('UK').length)} debts, held in pounds`
		});
		expect(india).toMatchObject({
			fig: { amount: String(at.by_country_gbp.IN) },
			note: `${pct(at.by_country_gbp.IN, at.net_gbp)} · ${String(assetsIn('IN').length)} assets, ${String(debtsIn('IN').length)} debts, held in rupees:`,
			noteFig: { amount: String(Math.round(t.INR.own) - Math.round(t.INR.owe)), currency: 'INR' }
		});
	});

	it('MA-380 AC2: by member: every member of the set, the scenes’ figures, in their own words', () => {
		const c = card(h, 'by-member');
		expect(part(c, 'meters').items.map((m) => [m.label, m.fig.amount, m.note])).toEqual(
			MEMBERS.map((m) => [
				m.name,
				String(at.by_member_gbp[m.id]),
				`${pct(at.by_member_gbp[m.id] ?? 0, at.net_gbp)} · their own records and their share of the joint ones`
			])
		);
		const joint = [...V5.assets, ...V5.debts].filter((r) => r.stale !== true && r.owners.length > 1);
		const largest = [...joint].sort(
			(a, b) =>
				toGbp('value' in b ? b.value : b.balance, b.ccy, h.rates) -
				toGbp('value' in a ? a.value : a.balance, a.ccy, h.rates)
		)[0];
		const text = part(c, 'text').text;
		expect(text).toMatch(new RegExp(`^Joint, by share: ${largest?.name ?? '?'}, 50% each; `));
		expect(text).toMatch(new RegExp(`; and ${String(joint.length - 3)} more records\\.$`));
	});

	it('MA-380 AC3: liquid and locked: the scenes’ liquid, the three adding up to what is owned', () => {
		const c = card(h, 'liquidity');
		const stack = part(c, 'stack');
		const [liquid, fixed, locked] = stack.items.map((s) => Number(s.fig.amount));
		expect(liquid).toBe(at.liquid_gbp);
		expect(sum([liquid ?? 0, fixed ?? 0, locked ?? 0])).toBe(at.own_gbp);
		expect(c.aside).toBe(`${pct(locked ?? 0, at.own_gbp)} is locked`);
		expect(stack.items[0]?.note).toMatch(/^\d+ records: cash, savings, funds and shares$/);
		const next = V5.assets
			.filter((a) => a.stale !== true && a.matures && a.at_maturity !== undefined)
			.sort((a, b) => (a.matures ?? '').localeCompare(b.matures ?? ''))[0];
		expect(stack.items[1]).toMatchObject({
			noteFig: { amount: String(Math.round(next?.at_maturity ?? 0)), currency: next?.ccy },
			noteAfter: `on ${dayLabel(next?.matures ?? '')}`
		});
	});

	it('MA-380 AC3: what is due: the scenes’ check-ins and the loans on autopay, in date order', () => {
		const items = part(card(h, 'due'), 'due').items;
		const titles = items.map((d) => d.title);
		const asked = (record: string) => SCENES.check_ins.find((c) => c.record === record);
		const home = V5.assets.find((a) => a.id === 'home');
		const pune = V5.assets.find((a) => a.id === 'pune');
		expect(titles).toContain(SCENES.check_ins.find((c) => c.record === undefined)?.what);
		expect(titles).toContain(`Valuation due: ${home?.name ?? ''}`);
		expect(titles).toContain(`Valuation overdue: ${pune?.name ?? ''}`);
		expect(titles).toContain(asked(SCENES.emi.record)?.what);
		expect(titles).toContain(asked('ppfas')?.what);
		// a maturity is in Maturing next and the card bill under the list
		expect(titles).not.toContain(asked('saver')?.what);
		expect(titles).not.toContain(asked(SCENES.card_bill.record)?.what);
		for (const d of V5.debts.filter((x) => x.autopay && x.payment !== undefined && x.payment_day !== undefined))
			expect(items.find((i) => i.title === d.name)).toMatchObject({
				fig: { amount: String(Math.round(d.payment ?? 0)), currency: d.ccy },
				chip: { text: 'Autopay' }
			});
		// a check-in asked on or before today reads as today
		for (const d of items) expect(d.today).toBe(d.weekday === 'Today');
		const pune2 = items.find((d) => d.title === `Valuation overdue: ${pune?.name ?? ''}`);
		expect(pune2).toMatchObject({ today: true, noteFig: { amount: String(pune?.value) } });
		const emi = items.find((d) => d.title === asked(SCENES.emi.record)?.what);
		expect(emi).toMatchObject({
			day: String(Number(SCENES.emi.due.slice(8))),
			note: `India · ${ADMIN.name}`,
			fig: { amount: String(Math.round(SCENES.emi.payment)), currency: 'INR' }
		});
		expect(items.every((d) => !('owners' in d))).toBe(true);
	});

	it('the run-off: each loan to the day it ends, the longest the whole axis', () => {
		const c = card(h, 'runoff');
		expect(c.asideFig).toEqual({ amount: String(at.owe_gbp), currency: 'GBP' });
		const r = part(c, 'runoff');
		const ending = V5.debts.filter((d) => d.stale !== true && d.balance > 0 && d.ends);
		expect(r.items).toHaveLength(ending.length);
		const months = r.items.map((i) => monthsBetween(SCENES.clock.today, ending.find((d) => d.id === i.id)?.ends ?? ''));
		expect([...months].sort((a, b) => a - b)).toEqual(months);
		expect(r.items.at(-1)?.share).toBe(1);
		const mortgage = r.items.find((i) => i.id === 'mortgage');
		expect(mortgage?.note).toBe('UK · joint 50% each · fixed 4.39% to 30 Jun 2028 ·');
		expect(r.axis[0]).toEqual({ label: 'Now', at: 0 });
		expect(r.axis.at(-1)?.at).toBe(1);
		const paid = V5.debts.find((d) => d.id === SCENES.card_bill.record)?.statement;
		expect(part(c, 'text')).toMatchObject({
			text: `Barclaycard: nothing owed; ${monthOf(`2026-${String(Number((paid?.date ?? '').slice(5, 7)) - 1).padStart(2, '0')}-01`)}'s`,
			fig: { amount: String(paid?.balance) },
			after: 'was paid in full. Each loan frees its payment when it ends.' // the due day is not the day it was paid (MA-496)
		});
	});

	it('maturing next: every fixed term in date order', () => {
		const items = part(card(h, 'maturing'), 'due').items;
		const terms = V5.assets
			.filter((a) => a.stale !== true && a.matures)
			.sort((a, b) => (a.matures ?? '').localeCompare(b.matures ?? ''));
		expect(items.map((d) => d.id)).toEqual(terms.map((a) => a.id));
		const saver = items.find((d) => d.id === 'saver');
		expect(saver).toMatchObject({
			note: `UK · ${OTHER.name} · 4.6% · now`,
			fig: { amount: String(Math.round(V5.assets.find((a) => a.id === 'saver')?.at_maturity ?? 0)) }
		});
	});

	it('the largest assets: five rows, the largest first, in their own currency, and the rest in one line', () => {
		const c = card(h, 'largest');
		const rows = part(c, 'rows').items;
		expect(rows).toHaveLength(5);
		const gbp = (id: string) => {
			const a = h.assets.find((x) => x.id === id);
			return a ? toGbp(a.value, a.ccy, h.rates) : 0;
		};
		const sizes = rows.map((r) => gbp(r.id));
		expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
		const home = rows.find((r) => r.id === 'home');
		expect(home).toMatchObject({
			place: 'UK · £',
			joint: `${ADMIN.name} 50% · ${OTHER.name} 50%`,
			fig: { amount: '415000' }
		});
		expect(part(c, 'text')).toMatchObject({ text: `${String(h.assets.length - 5)} more records,`, after: 'in all.' });
		expect(part(c, 'link').href).toBe('/assets');
	});
});

describe('the Overview in rupees', () => {
	const h = after();
	const o = buildOverview(h, HOUSEHOLD, 'INR');
	const at = expectAt('after_first_record');

	it('MA-380 AC3: shows every total in rupees, the records’ net worth in rupees, each split still adding up', () => {
		const worth = rupeesOf(h);
		expect(o.hero.net).toEqual({ amount: String(worth), currency: 'INR' });
		expect(o.hero.delta).toEqual({
			amount: convert(String(at.net_gbp - expectAt('start').net_gbp), 'GBP', 'INR', h.rates),
			currency: 'INR',
			pre: '▲ '
		});
		expect(o.hero.line).toContain(`about ₹${(worth / 10_000_000).toFixed(2)} crore in all`);
		const country = card(h, 'by-country', HOUSEHOLD, 'INR');
		expect(country.aside).toBe('in rupees');
		const [uk, india] = part(country, 'meters').items;
		expect(Number(uk?.fig.amount) + Number(india?.fig.amount)).toBe(worth);
		expect(india?.noteFig).toBeUndefined();
		expect(india?.note).toMatch(/ held in rupees$/);
		const members = part(card(h, 'by-member', HOUSEHOLD, 'INR'), 'meters').items.map((m) => Number(m.fig.amount));
		expect(sum(members)).toBe(worth);
	});

	it('keeps each record in its own currency, a pound record with its rupees beside it', () => {
		const rows = part(card(h, 'largest', HOUSEHOLD, 'INR'), 'rows').items;
		expect(rows.find((r) => r.id === 'home')).toMatchObject({
			fig: { amount: '415000', currency: 'GBP' },
			alt: { amount: convert('415000', 'GBP', 'INR', h.rates) }
		});
		expect(rows.find((r) => r.id === 'pune')?.alt).toBeUndefined();
		expect(part(card(h, 'largest', HOUSEHOLD, 'INR'), 'text').fig?.currency).toBe('INR');
	});
});

describe('the Overview in dollars and euros (MA-213)', () => {
	const h = after();
	const amounts = (c: WealthCard, kind: 'meters' | 'stack') =>
		part(c, kind).items.map((m: { fig: { amount: string } }) => m.fig.amount);

	it('MA-213 AC1: shows every total in dollars and euros, what is owned less what is owed, each at the day’s rate', () => {
		const at = expectAt('after_first_record');
		for (const c of ['EUR', 'USD'] as const) {
			const o = buildOverview(h, HOUSEHOLD, c);
			const [own, owe] = [at.own_gbp, at.owe_gbp].map((n) => Number(convert(String(n), 'GBP', c, h.rates)));
			expect(o.currency).toBe(c);
			expect(o.hero.net).toEqual({ amount: String((own ?? 0) - (owe ?? 0)), currency: c });
			expect(o.hero.line).not.toContain('crore');
			expect(card(h, 'by-country', HOUSEHOLD, c).aside).toBe(c === 'EUR' ? 'in euros' : 'in dollars');
			const india = part(card(h, 'by-country', HOUSEHOLD, c), 'meters').items[1];
			expect(india?.note).toMatch(/ held in rupees:$/);
			expect(card(h, 'runoff', HOUSEHOLD, c).asideFig).toEqual({ amount: String(owe), currency: c });
		}
	});

	it('MA-213 AC2: names the rate the figures are at, and its day, under the hero', () => {
		const line = (c: DisplayCurrency) => buildOverview(h, HOUSEHOLD, c).hero.rate;
		const tail = `ECB reference rate, ${dayLabel(V5.fx.as_of)} · prices at the ${SCENES.clock.prices_label}`;
		expect(line('GBP')).toBe(`${ratePair('INR', h.rates)} · ${tail}`);
		expect(line('INR')).toBe(`${ratePair('INR', h.rates)} · ${tail}`);
		expect(line('USD')).toBe(`${ratePair('USD', h.rates)} · ${tail}`);
		expect(line('EUR')).toBe(`${ratePair('EUR', h.rates)} · ${tail}`);
		expect(ratePair('INR', h.rates)).toBe(`£1 = ₹${SCENES.clock.gbp_inr.toFixed(2)}`);
		expect(buildOverview(new StubHousehold({ empty: true }), HOUSEHOLD, 'EUR').hero.rate).toMatch(/^£1 = €1\.17 · /);
	});

	it('MA-213 AC4: the four views agree: each split adds up to the hero, and what moved it is at the day’s rate', () => {
		const pounds = buildOverview(h, HOUSEHOLD, 'GBP');
		for (const c of ['INR', 'USD', 'EUR'] as const) {
			const o = buildOverview(h, HOUSEHOLD, c);
			expect(o.hero.net?.amount).toBe(String(netWorth(h, c)));
			expect(o.hero.delta?.amount).toBe(convert(pounds.hero.delta?.amount ?? '', 'GBP', c, h.rates));
			for (const id of ['by-country', 'by-member'] as const) {
				const total = amounts(card(h, id, HOUSEHOLD, c), 'meters').reduce((a, b) => a + Number(b), 0);
				expect(String(total)).toBe(o.hero.net?.amount);
			}
		}
	});

	it('MA-213 AC1: keeps each record in its own currency, with the euros beside it, pound and rupee records alike', () => {
		const rows = part(card(h, 'largest', HOUSEHOLD, 'EUR'), 'rows').items;
		expect(rows.find((r) => r.id === 'home')).toMatchObject({
			fig: { amount: '415000', currency: 'GBP' },
			alt: { amount: convert('415000', 'GBP', 'EUR', h.rates), currency: 'EUR' }
		});
		expect(rows.find((r) => r.id === 'pune')).toMatchObject({
			fig: { amount: '11000000', currency: 'INR' },
			alt: { amount: convert('11000000', 'INR', 'EUR', h.rates), currency: 'EUR' }
		});
		expect(rows.every((r) => r.alt?.pre === undefined)).toBe(true);
		expect(part(card(h, 'largest', HOUSEHOLD, 'EUR'), 'text').fig?.currency).toBe('EUR');
	});
});

describe('a member’s own view', () => {
	it('MA-380 AC2: shows each member their share: no By member card, only what is theirs', () => {
		const h = after();
		for (const m of nonAdmins()) {
			const o = buildOverview(h, m.id, 'GBP');
			expect(o.head).toBe(`${m.name} · ${SCENES.clock.today_label}`);
			expect(o.hero.net?.amount).toBe(String(expectAt('after_first_record').by_member_gbp[m.id]));
			expect(o.hero.delta).toBeUndefined();
			const ids = o.rows.flatMap((r) => r.columns.flat()).map((c) => c.id);
			expect(ids).not.toContain('by-member');
			const own = [...V5.assets, ...V5.debts].filter((r) => r.stale !== true && r.owners.some(([id]) => id === m.id));
			expect(o.hero.line).toMatch(new RegExp(`^Across ${String(own.length)} records in `));
			const loans = part(card(h, 'runoff', m.id), 'runoff').items.map((i) => i.id);
			for (const id of loans) expect(V5.debts.find((d) => d.id === id)?.owners.some(([o2]) => o2 === m.id)).toBe(true);
		}
	});

	it('shows Me the change I made, and falls back to the household for a stranger', () => {
		const h = after();
		expect(buildOverview(h, ADMIN.id, 'GBP').hero.delta?.amount).toBe('5000');
		expect(buildOverview(h, ADMIN.id, 'GBP').head).toMatch(/^Me · /);
		expect(buildOverview(h, 'nobody', 'GBP').view).toBe(HOUSEHOLD);
	});
});

describe('an empty household', () => {
	const o = buildOverview(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP');

	it('says so in words, never £0, and shows how to begin', () => {
		expect(o.empty).toBe(true);
		expect(o.hero.net).toBeUndefined();
		expect(o.hero.line).toContain('in your own words');
		expect(o.rows.map((r) => r.columns.flat().map((c) => c.id))).toEqual([
			['own-owe'],
			['invested-owed'],
			['say-it', 'start'],
			['cash-flow']
		]);
		expect(o.rows.every((r) => r.layout === 'one')).toBe(true);
		const [say, start] = o.rows[2]?.columns[0] ?? [];
		expect(say?.title).toBe('Say it the way you would to a friend');
		expect(start && part(start, 'list').items.map((i) => i.title)).toEqual([
			'A savings account or cash',
			'A property, in the UK or India',
			'A loan, a mortgage or a card',
			'A statement or a screenshot'
		]);
	});
});

describe('records the figure set does not have', () => {
	const odd: StubAsset = {
		id: 'gold',
		kind: 'gold',
		name: '24k gold',
		country: 'IN',
		ccy: 'INR',
		owners: [
			[ADMIN.id, 50],
			[OTHER.id, 50]
		],
		value: 900_000_000,
		liquidity: 'liquid'
	};

	it('still read sensibly: a lead from the name, a joint record with no valuation, a term with no payout', () => {
		const h = new StubHousehold({ empty: true });
		h.add(odd, AT, 'added in the chat');
		h.add(
			{ ...odd, id: 'bond', name: 'RBI bond', matures: '2030-01-01', liquidity: 'locked until 1 Jan 2030' },
			AT,
			'x'
		);
		h.add({ ...odd, id: 'cash', name: 'Cash', owners: [[ADMIN.id, 100]], value: 100 }, AT, 'x');
		h.lastChange = undefined;
		const rows = part(card(h, 'largest'), 'rows').items;
		expect(rows[0]).toMatchObject({ lead: 'KG', note: 'joint' });
		expect(rows[2]).toMatchObject({ lead: 'CA', note: ADMIN.name });
		expect(buildOverview(h, HOUSEHOLD, 'GBP').hero.line).toContain('in India');
		const stack = part(card(h, 'liquidity'), 'stack');
		expect(stack.items[1]?.note).toBe('1 pays out at maturity');
		expect(stack.items[2]?.note).toBe('nothing locked');
		expect(part(card(h, 'maturing'), 'due').items[0]?.chip.text).toBe('GOLD');
		expect(part(card(h, 'runoff'), 'runoff')).toMatchObject({ items: [], axis: [] });
		expect(card(h, 'largest').parts.map((p) => p.kind)).toEqual(['rows', 'link']);
		expect(part(card(h, 'by-member'), 'text').text).toBe('Joint, by share: 24k gold, 50% each; RBI bond, 50% each.');
	});

	it('one home and one pension read in the singular; a UK-only household says so', () => {
		const h = new StubHousehold({ empty: true });
		h.add({ ...odd, id: 'h', kind: 'property', country: 'UK', ccy: 'GBP', liquidity: 'locked' }, AT, 'x');
		h.add({ ...odd, id: 'p', country: 'UK', ccy: 'GBP', liquidity: 'locked until 57', unlocks_at: 57 }, AT, 'x');
		h.lastChange = undefined;
		const locked = () => part(card(h, 'liquidity'), 'stack').items[2]?.note;
		expect(locked()).toBe('one home, and one pension that unlocks at 57');
		// MA-491: a PPF and a policy are named too, and are never the next to pay out.
		const held = { ...odd, matures: '2027-01-01', at_maturity: 900, liquidity: 'locked until 1 Jan 2027' };
		h.add({ ...held, id: 'plan', name: 'Lotus endowment', kind: 'endowment' }, AT, 'x');
		h.add({ ...held, id: 'ppf_1', name: 'PPF', kind: 'ppf' }, AT, 'x');
		h.lastChange = undefined;
		expect(locked()).toBe('one home, one pension that unlocks at 57, one policy, and one PPF');
		expect(part(card(h, 'liquidity'), 'stack').items[1]?.note).toBe('0 pay out at maturity');
		expect(buildOverview(h, HOUSEHOLD, 'GBP').hero.line).toContain('in the UK');
		// MA-491 (R1-f111): two pensions that unlock at two ages have both named.
		h.add({ ...odd, id: 'p2', country: 'UK', ccy: 'GBP', liquidity: 'locked until 60', unlocks_at: 60 }, AT, 'x');
		h.lastChange = undefined;
		expect(locked()).toContain('two pensions that unlock at 57 and 60');
	});
});

/* ---------- MA-95: this month's cash flow (board MA-95 a 1a) ---------- */

const NOW = new Date(`${SCENES.clock.today}T09:00:00`);
const flowAmounts = (said: readonly { fig?: { amount: string } }[]) =>
	said.flatMap((p) => (p.fig ? [Number(p.fig.amount)] : []));

/** The Budget page's first month, as the Budget page reads it: the ledger the card must agree with. */
function first(h: StubHousehold, view: string, currency: DisplayCurrency) {
	const b = buildBudget(h, { month: FIRST_MONTH, view, currency }, NOW);
	const line = (id: string) => Number(b.ledger.lines.find((l) => l.id === id)?.fig.amount ?? 0);
	return {
		income: line('income'),
		spending: line('spending'),
		emis: line('emis'),
		sip: line('sip'),
		left: Number(b.ledger.total.fig.amount)
	};
}

describe('MA-95 AC1: this month’s cash flow adds up', () => {
	const cases: readonly (readonly [string, DisplayCurrency])[] = [
		[HOUSEHOLD, 'GBP'],
		...MEMBERS.map((m) => [m.id, 'GBP'] as const),
		[HOUSEHOLD, 'INR'],
		[OTHER.id, 'INR'],
		[HOUSEHOLD, 'USD'],
		[HOUSEHOLD, 'EUR']
	];

	it('MA-95 AC1: reads the Budget’s own first month, and the bar’s parts are the take-home', () => {
		const h = new StubHousehold();
		for (const [view, currency] of cases) {
			const b = first(h, view, currency);
			const flow = buildCashFlow(h, view, currency);
			expect(flow.state).toBe('month');
			expect(Number(flow.total?.amount)).toBe(b.income);
			expect(Number(flow.left?.amount)).toBe(b.left);
			const rows = flow.rows.map((r) => Number(r.fig.amount));
			expect(sum(rows) + Number(flow.left?.amount)).toBe(b.income);
			expect(rows).toEqual([b.spending, b.emis, b.sip].filter((n) => n > 0));
			if (b.income > 0) {
				expect(sum(flow.bar.map((s) => s.share))).toBeCloseTo(1, 9);
				for (const r of flow.rows) expect(r.share).toBe(pct1(Number(r.fig.amount), b.income));
			}
			expect(flow.href).toBe('/budget');
		}
	});

	it('MA-95 AC1: the verdict and the spending row agree with the plan: ahead by what is left less what was planned', () => {
		const h = new StubHousehold();
		for (const [view, currency] of cases) {
			const b = first(h, view, currency);
			const flow = buildCashFlow(h, view, currency);
			const spending = flow.rows.find((r) => r.key === 'spending');
			if (!spending) {
				expect(flow.verdict?.tone).toBe('plain');
				continue;
			}
			const [ahead = 0, planned = 0] = flowAmounts(flow.verdict?.said ?? []);
			const [under = 0, plan = 0] = flowAmounts(spending.note);
			const sign = flow.verdict?.tone === 'down' ? -1 : 1;
			expect(b.left - planned).toBe(sign * ahead);
			expect(plan).toBe(b.income - b.emis - b.sip - planned);
			expect(Math.abs(plan - b.spending)).toBe(under);
		}
	});

	it('MA-380 AC3: the household’s month is the month the scenes closed: their left over, spending, EMIs and SIP', () => {
		expect(FIRST_MONTH).toBe(CLOSE.month);
		const flow = buildCashFlow(new StubHousehold(), HOUSEHOLD, 'GBP');
		expect(flow.title).toBe(`${monthOf(`${FIRST_MONTH}-01`)}’s cash flow`);
		expect(flow.left?.amount).toBe(String(CLOSE.surplus_actual));
		expect(flow.rows.map((r) => [r.label, Number(r.fig.amount), r.share])).toEqual([
			['Spending', CLOSE.spend_actual, pct1(CLOSE.spend_actual, CLOSE.income_gbp)],
			['EMIs', CLOSE.emis_gbp, pct1(CLOSE.emis_gbp, CLOSE.income_gbp)],
			['SIP', CLOSE.sip_gbp, pct1(CLOSE.sip_gbp, CLOSE.income_gbp)]
		]);
		// the month closed before today, and its words say so
		expect(CLOSE.closes <= SCENES.clock.today).toBe(true);
		expect(flow.leftLine).toBe(`left over, ${pct1(CLOSE.surplus_actual, CLOSE.income_gbp)} of take-home`);
		expect(flow.footHidden).toMatch(new RegExp(`closed on ${dayLabel(CLOSE.closes)}, with its statements in\\.$`));
		expect(flowAmounts(flow.foot)).toEqual(
			MEMBERS.flatMap((m) => {
				const pay = m.salary_net_month_gbp?.[CLOSE.month.slice(0, 4)];
				return pay === undefined ? [] : [pay];
			})
		);
		expect(sum(flowAmounts(flow.foot))).toBe(CLOSE.income_gbp);
		expect(flow.rows[2]?.note[0]?.text).toBe('Parag Parikh Flexi Cap');
	});

	it('MA-95 AC1: a month that closes after today says so far, and one that closed today says this morning', () => {
		const later = scenesWith((sc) => {
			sc.budget_close.closes = '2099-01-01';
		});
		const open = buildCashFlow(new StubHousehold({ scenes: later }), HOUSEHOLD, 'GBP');
		expect(open.leftLine).toBe(`left over so far, ${pct1(CLOSE.surplus_actual, CLOSE.income_gbp)} of take-home`);
		expect(open.axis).toBe('So far, of the take-home');
		expect(open.footHidden).toMatch(new RegExp(`closes on ${dayLabel('2099-01-01')}, when its statements are in\\.$`));
		expect(open.aria[0]?.text).toBe(`${open.title} so far: take-home `);
		const today = scenesWith((sc) => {
			sc.budget_close.closes = sc.clock.today;
		});
		const first = buildCashFlow(new StubHousehold({ scenes: today }), HOUSEHOLD, 'GBP', 'first-day');
		expect(first.foot[0]?.text).toBe(`${monthOf(`${FIRST_MONTH}-01`)} closed this morning: `);
	});

	it('MA-380 AC2: Me and each member see their own lines, and say what is left out', () => {
		const h = new StubHousehold();
		const me = buildCashFlow(h, ADMIN.id, 'GBP');
		expect(me.footHidden).toMatch(/^Take-home: your pay\./);
		expect(me.footHidden).toContain(`The SIP is ${OTHER.name}’s, so it is not here; Household shows every line.`);
		const other = buildCashFlow(h, OTHER.id, 'GBP');
		expect(other.rows.map((r) => r.key)).not.toContain('spending');
		expect(other.verdict?.said[0]?.text).toBe(`No spending on ${OTHER.name}’s lines, so nothing to set against a plan`);
		expect(other.footHidden).toContain(`kept under ${ADMIN.name}, so Spending is not here`);
		expect(sum(flowAmounts(other.foot))).toBe(Number(other.total?.amount));
		const none = MEMBERS.find((m) => m.salary_net_month_gbp === undefined);
		if (!none) throw new Error('every member earns');
		expect(buildCashFlow(h, none.id, 'GBP').footHidden).toMatch(
			new RegExp(`^No take-home on ${none.name}’s lines\\. `)
		);
	});

	it('MA-95 AC1: in rupees each line is the Budget’s, and the words say at what rate', () => {
		const h = new StubHousehold();
		const flow = buildCashFlow(h, HOUSEHOLD, 'INR');
		expect(flow.left).toEqual({ amount: String(first(h, HOUSEHOLD, 'INR').left), currency: 'INR' });
		expect(flow.foot[0]?.text).toBe(
			`In rupees at ${ratePair('INR', h.rates)}, ${dayLabel(h.rates.day)}: each line is its pounds at that rate, as Budget shows it. ${monthOf(`${FIRST_MONTH}-01`)} closed on ${dayLabel(CLOSE.closes)}.`
		);
	});

	it('MA-95 AC1: on the 1st the plan stands in outline and adds up to the take-home expected', () => {
		const h = new StubHousehold();
		const flow = buildCashFlow(h, HOUSEHOLD, 'GBP', 'first-day');
		expect(flow.state).toBe('first-day');
		expect(flow.title).toBe(`${monthOf(`${OPEN_MONTH}-01`)}’s cash flow`);
		expect(sum(flow.rows.map((r) => Number(r.fig.amount))) + Number(flow.left?.amount)).toBe(
			Number(flow.total?.amount)
		);
		expect(flow.rows.every((r) => r.share === 'planned')).toBe(true);
		// each EMI with a payment day is named with it, in the order they fall
		const mortgage = V5.debts.find((d) => d.id === 'mortgage');
		const day = `${OPEN_MONTH}-${String(mortgage?.payment_day ?? 0).padStart(2, '0')}`;
		expect(flow.rows[1]?.note[0]?.text).toMatch(new RegExp(`^Mortgage ${dayLabel(day)}, `));
		expect(flow.rows[2]?.note[0]?.text).toMatch(/^Parag Parikh Flexi Cap · /);
		expect(flowAmounts(flow.foot)).toEqual([first(h, HOUSEHOLD, 'GBP').left]);
		expect(buildOverview(h, HOUSEHOLD, 'GBP', { day: 'first-day' }).rows[0]?.layout).toBe('one');
	});

	it('MA-95 AC1: with no budget yet the card says so, and offers nothing to add', () => {
		const flow = buildCashFlow(new StubHousehold({ empty: true }), HOUSEHOLD, 'GBP');
		expect(flow).toMatchObject({ state: 'no-budget', title: 'This month’s cash flow', rows: [], bar: [] });
		expect(flow.left).toBeUndefined();
	});

	it('MA-95: the review states reach Home through its builder', () => {
		const h = new StubHousehold();
		const moved = buildOverview(h, HOUSEHOLD, 'GBP', { moved: 'net-fell' }).rows[0]?.columns[0]?.[0]?.parts[0];
		expect(moved?.kind === 'moved' && moved.moved.total?.up).toBe(false);
	});
});
