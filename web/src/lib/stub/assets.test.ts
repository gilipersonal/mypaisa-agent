/** The Assets page on household-v5 (MA-217, MA-380): its figures are the generators' own (`./oracle.ts`), worked out in
 * Python, never by the builder under test; its words are the board's, with the figures and days put in. */
import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { buildAssets, growthOf, kindLine, methodsCard, ordinal, xirrChip } from './assets.ts';
import { FIRST_ROWS, WHOLE_ROWS } from './folds.ts';
import { dayLabel, shortDay } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { buildOwnOwe } from './home-charts.ts';
import {
	StubHousehold,
	v5Figures,
	type FigureSet,
	type GrowthFlow,
	type HouseholdV5,
	type StubAsset
} from './household.ts';
import { V5, adminOf, assetOf, expectAt, figuresWith, nameOf, nonAdmins } from './oracle.ts';
import { BEHIND_DAY, HOLDINGS, nameOf as recordName } from './record-parts.ts';
import { monzoSavings } from './records.ts';
import { HOUSEHOLD } from './sums.ts';

const ADMIN = adminOf().id;
const MEMBER = nonAdmins()[0]?.id ?? '';
const FIRST = new Date(SCENES.first_record.registered);

/** The household as the day draws it: household-v5's records with the Monzo savings the chat confirmed at 09:41. */
function boards(options: { me?: string; figures?: FigureSet } = {}): StubHousehold {
	const h = new StubHousehold(options);
	h.add(monzoSavings('5000', []), FIRST, 'confirmed in the chat');
	return h;
}

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const n = (f: Fig | undefined) => Number(f?.amount ?? NaN);
const fresh = V5.assets.filter((a) => a.stale !== true);
const COUNT = fresh.length + 1;
const RATE = SCENES.clock.gbp_inr;

/** What the Assets page misses of a figure set's own totals and shares: the page is built from `set`, the expected
 * figures and words from `v5` (the oracle), so a fault planted in either is named (lessons 3, 16). */
function missesAssets(v5: HouseholdV5, set: FigureSet): string[] {
	const misses: string[] = [];
	const h = new StubHousehold({ figures: set });
	const p = buildAssets(h, HOUSEHOLD, 'GBP');
	const own = v5.totals.by_ccy.GBP.own + v5.totals.by_ccy.INR.own / v5.fx.rates.GBPINR;
	if (Math.abs(n(p.summary.hero.total) - own) > 1) misses.push(`own: shows ${String(n(p.summary.hero.total))}`);
	if (sum(p.groups.map((g) => n(g.total))) !== n(p.summary.hero.total)) misses.push('the kinds do not add up');
	// Each joint record reads at the member's own share: a third as a third, never "half".
	const word = (pc: number) =>
		Math.abs(pc - 50) < 0.01 ? 'half' : Math.abs(pc - 100 / 3) < 0.01 ? 'third' : `${String(Number(pc.toFixed(2)))}%`;
	for (const m of v5.members) {
		const rows = buildAssets(h, m.id, 'GBP').groups.flatMap((g) => g.rows);
		for (const a of v5.assets.filter((x) => x.owners.length > 1 && x.stale !== true)) {
			const pc = a.owners.find(([id]) => id === m.id)?.[1];
			if (pc === undefined) continue;
			const note = rows.find((r) => r.id === a.id)?.note ?? '';
			// MA-444: a flat being built says so, and its handover, in place of whose and where.
			if (a.kind === 'property_under_construction') {
				const built = `Being built${a.expected_possession ? ` · handover ${a.expected_possession}` : ''}`;
				if (note !== built) misses.push(`${m.id} ${a.id}: "${note}"`);
				continue;
			}
			const whose = m.id === h.me ? 'Your' : `${m.name}’s`;
			if (!note.startsWith(`${whose} ${word(pc)}`)) misses.push(`${m.id} ${a.id}: "${note}"`);
		}
	}
	return misses;
}

describe('the Assets page on stub data', () => {
	it('MA-217 AC1: what we own, across every record, split liquid, fixed and locked as the board draws', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP');
		const e = expectAt('after_first_record');
		expect(p.head).toBe(`${String(COUNT)} assets in the UK and India`);
		expect(amount(p.summary.hero.total)).toBe(`GBP ${String(e.own_gbp)}`);
		expect(p.summary.hero.aside).toBe(`${String(COUNT)} records`);
		const [liquid, fixed, locked] = p.summary.hero.parts;
		expect(amount(liquid?.fig)).toBe(`GBP ${String(e.liquid_gbp)}`);
		expect(n(fixed?.fig) + n(locked?.fig)).toBe(e.own_gbp - e.liquid_gbp);
		// A fixed term is a record with a day it matures that is not yet liquid; a PPF and a policy are locked to theirs.
		const held = fresh.filter((a) => a.matures !== undefined && a.liquidity.startsWith('locked'));
		const policies = held.filter((a) => a.kind === 'endowment' || a.kind === 'ulip').length;
		const ppfs = held.filter((a) => a.kind === 'ppf').length;
		expect(fixed?.note).toBe(`${String(held.length - policies - ppfs)} pay out at maturity`);
		expect(locked?.note).toBe(`4 homes, 5 pensions, ${String(policies)} policies, ${String(ppfs)} PPF`);
		expect(p.summary.hero.line).toBe(
			`UK and India, in pounds at £1 = ₹${RATE.toFixed(2)} (ECB, ${dayLabel(SCENES.clock.rate_day)})`
		);
	});

	it('MA-217 AC1: the list groups Home’s five kinds, largest first, each with its total', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP');
		expect(p.groups.map((g) => g.id)).toEqual(['property', 'pensions', 'investments', 'deposits', 'cash']);
		expect(sum(p.groups.map((g) => g.count ?? 0))).toBe(COUNT);
		expect(sum(p.groups.map((g) => n(g.total)))).toBe(n(p.summary.hero.total));
		const home = assetOf('home');
		const pune = assetOf('pune');
		const rows = p.groups.flatMap((g) => g.rows);
		const row = (id: string) => rows.find((r) => r.id === id);
		expect([row('home')?.note, row('home')?.chip?.text]).toEqual([
			'Joint · UK',
			`Valuation due ${dayLabel(home.valuation_due ?? '')}`
		]);
		expect([row('pune')?.note, row('pune')?.chip?.text, amount(row('pune')?.fig)]).toEqual([
			'Joint · India',
			`Valuation overdue since ${shortDay(pune.valuation_due ?? '')}`,
			`INR ${String(pune.value)}`
		]);
		const ppfas = assetOf('ppfas');
		// 2c: the XIRR is the row's chip, not its note, and "No buy history" gives way to the default's chip.
		expect([row('ppfas')?.note, row('ppfas')?.xirr]).toEqual([
			`${nameOf(ppfas.owners[0]?.[0] ?? '')} · India`,
			{ method: 'xirr', text: 'XIRR 10.7% · From pay-ins', tone: 'neutral' }
		]);
		expect([row('infosys')?.chip, row('infosys')?.xirr?.text]).toEqual([undefined, 'XIRR 6% · Default']);
		expect(rows.some((r) => r.chip?.text === 'No buy history')).toBe(false);
		expect(row('monzo_savings')?.chip?.text).toBe('Added today, 09:41');
		// Each kind is largest first, in pounds.
		for (const g of p.groups) {
			const gbp = g.rows.map((r) => (r.fig.currency === 'GBP' ? n(r.fig) : n(r.alt)));
			expect(gbp).toEqual([...gbp].sort((a, b) => b - a));
		}
		expect(p.groups.some((g) => g.rows.length > WHOLE_ROWS && g.rest !== undefined)).toBe(true);
	});

	it('MA-217 AC1: By kind and Whose and where hold Home’s ring and its member split', () => {
		const h = boards();
		const p = buildAssets(h, HOUSEHOLD, 'GBP');
		const ring = buildOwnOwe(h, HOUSEHOLD, 'GBP');
		expect(p.summary.byKind?.map((k) => [k.label, amount(k.fig), k.shareText])).toEqual(
			ring.kinds.map((k) => [k.label, amount(k.fig), k.shareText])
		);
		const members = p.summary.whose?.members ?? [];
		expect(members.map((m) => m.label)).toEqual(V5.members.map((m) => m.name));
		expect(sum(members.map((m) => n(m.fig)))).toBe(n(p.summary.hero.total));
		expect(members.every((m) => m.note.endsWith('% · their own, and their share of each joint record'))).toBe(true);
		// The UK holds the pound records, the Monzo savings among them; India the rest, its rupees said once.
		const uk = V5.totals.by_ccy.GBP.own + 5000;
		expect(p.summary.whose?.places.map((m) => [m.label, amount(m.fig)])).toEqual([
			['United Kingdom', `GBP ${String(uk)}`],
			['India', `GBP ${String(n(p.summary.hero.total) - uk)}`]
		]);
		expect(p.summary.whose?.places[1]?.note).toContain(
			formatMoney(String(Math.round(V5.totals.by_ccy.INR.own)), 'INR', { whole: true })
		);
	});

	it('MA-217 AC1: Maturing next lists the fixed terms, soonest first, at what each pays as its growth holds it', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP');
		const rows = p.summary.maturing.rows;
		const days = rows.map((r) => assetOf(r.id).matures ?? '');
		expect(days).toEqual([...days].sort());
		expect(rows).toHaveLength(fresh.filter((a) => a.matures !== undefined).length);
		const saver = assetOf('saver');
		const at = (id: string) => rows.find((r) => r.id === id);
		expect([at('saver')?.note, amount(at('saver')?.fig), at('saver')?.subText]).toEqual([
			`${dayLabel(saver.matures ?? '')} · ${nameOf(saver.owners[0]?.[0] ?? '')} · MyPaisa asks then`,
			`GBP ${String(saver.growth?.at_maturity)}`,
			'at maturity'
		]);
		const lic = assetOf('lic');
		expect([amount(at('lic')?.fig), at('lic')?.subText]).toEqual([`INR ${String(lic.sum_assured)}`, 'sum assured']);
		expect(at('ppf')?.subText).toBe('today');
	});

	it('MA-217 AC1: the filters narrow the list and the summary to India, maturing in 1 to 5 years', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP', { kind: 'all', country: 'IN', matures: 'five' });
		const today = SCENES.clock.today;
		const by = (years: number) => `${String(Number(today.slice(0, 4)) + years)}${today.slice(4)}`;
		const match = fresh.filter(
			(a) => a.country === 'IN' && a.matures !== undefined && a.matures > by(1) && a.matures <= by(5)
		);
		expect(p.matching).toBe(`${String(match.length)} of ${String(COUNT)} records`);
		expect(p.summary.hero.over).toBe(`Matching · ${String(match.length)} of ${String(COUNT)} records`);
		expect(p.summary.hero.under).toBe('India · matures in 1 to 5 years');
		expect(amount(p.summary.hero.alt)).toBe(`INR ${String(Math.round(sum(match.map((a) => a.value))))}`);
		expect(sum(p.groups.map((g) => n(g.total)))).toBe(n(p.summary.hero.total));
		const toTheirDay = match.filter((a) => ['ppf', 'endowment', 'ulip'].includes(a.kind)).length;
		expect(p.summary.hero.parts.map((s) => s.note)).toEqual([
			'none',
			`${String(match.length - toTheirDay)} records`,
			`${String(toTheirDay)} records`
		]);
		const matures = p.menus.find((m) => m.id === 'matures');
		expect(matures?.options.map((o) => [o.title, o.sub ?? ''])).toEqual([
			['Any time', ''],
			['Within a year', `by ${dayLabel(by(1), true)}`],
			['1 to 5 years', `by ${dayLabel(by(5), true)}`],
			['After 5 years', expect.stringMatching(/^\d+ pensions, at 57 and 60$/)],
			['No date', 'nothing matures or unlocks']
		]);
		expect(sum(matures?.options.slice(1).map((o) => o.count) ?? [])).toBe(COUNT);
		const uk = fresh.filter((a) => a.country === 'UK').length + 1;
		expect(p.menus.find((m) => m.id === 'country')?.options.map((o) => o.count)).toEqual([COUNT, uk, COUNT - uk]);
	});

	it('MA-217 AC1: filters that leave nothing say which, and change no record', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP', { kind: 'cash', country: 'all', matures: 'year' });
		expect(p.groups).toEqual([]);
		expect(p.matching).toBe(`0 of ${String(COUNT)} records`);
		expect(p.noMatch).toEqual({
			line: 'No record is both Cash and maturing within a year.',
			text: 'Kind is Cash and Matures is Within a year. The filters only change the view; nothing here changes a record.'
		});
		const uk = buildAssets(boards(), HOUSEHOLD, 'GBP', { kind: 'property', country: 'UK', matures: 'year' });
		expect(uk.noMatch).toEqual({
			line: 'No record is both Property, held in the UK and maturing within a year.',
			text: 'Kind is Property, Country is the UK and Matures is Within a year. The filters only change the view; nothing here changes a record.'
		});
		const india = buildAssets(boards(), HOUSEHOLD, 'GBP', { kind: 'cash', country: 'IN', matures: 'year' });
		expect(india.noMatch?.line).toBe('No record is both Cash, held in India and maturing within a year.');
	});

	it('MA-380 AC2: a member’s view shows their records and each joint one at their own share, a third as a third', () => {
		const house = buildAssets(boards(), HOUSEHOLD, 'GBP');
		const p = buildAssets(boards(), MEMBER, 'GBP');
		const name = nameOf(MEMBER);
		expect(p.summary.hero.over).toBe(`What ${name} owns`);
		// A member's total is their part of the household's Whose and where.
		expect(amount(p.summary.hero.total)).toBe(amount(house.summary.whose?.members.find((m) => m.label === name)?.fig));
		const row = (id: string) => p.groups.flatMap((g) => g.rows).find((r) => r.id === id);
		expect(row('home')?.note).toBe(`${name}’s half · UK`);
		expect(row('property_1')?.note).toBe(`${name}’s third · India`);
		const share = assetOf('share_2').owners.find(([id]) => id === MEMBER)?.[1] ?? 0;
		expect(row('share_2')?.note).toBe(`${name}’s ${String(share)}% · India`);
		expect(p.summary.hero.line).toContain(`. Joint records at ${name}’s share of each.`);
		expect(p.summary.whose?.title).toBe('Where');
		const me = buildAssets(boards(), ADMIN, 'GBP');
		expect(me.head.startsWith('Me · ')).toBe(true);
		expect(me.summary.hero.over).toBe('What I own');
		expect(me.groups.flatMap((g) => g.rows).find((r) => r.id === 'home')?.note).toBe('Your half · UK');
	});

	it('MA-217 AC1: in rupees each record keeps its own currency first, and every total is at the day’s rate', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'INR');
		const home = p.groups.flatMap((g) => g.rows).find((r) => r.id === 'home');
		expect([amount(home?.fig), amount(home?.alt)]).toEqual([
			`GBP ${String(assetOf('home').value)}`,
			`INR ${String(Math.round(assetOf('home').value * RATE))}`
		]);
		expect(sum(p.groups.map((g) => n(g.total)))).toBe(n(p.summary.hero.total));
		const own = expectAt('after_first_record').own_gbp * RATE;
		expect(Math.abs(n(p.summary.hero.total) - own)).toBeLessThan(RATE);
	});

	it('MA-217 AC1: the London-listed prices a close behind are valued at the close before, and the words follow the days', () => {
		const p = buildAssets(boards(), HOUSEHOLD, 'GBP', undefined, true);
		const listed = Object.entries(HOLDINGS).filter(([, x]) => x.listed);
		const moved = sum(listed.map(([, x]) => x.move));
		expect(Math.abs(n(p.summary.hero.total) - (expectAt('after_first_record').own_gbp - moved))).toBeLessThanOrEqual(1);
		const rows = p.groups.flatMap((g) => g.rows);
		for (const [id, x] of listed) {
			const row = rows.find((r) => r.id === id);
			expect([amount(row?.fig), row?.chip?.text]).toEqual([
				`GBP ${String(Math.round(assetOf(id).value - x.move))}`,
				`${dayLabel(BEHIND_DAY)} close`
			]);
		}
		expect(p.summary.stale?.title).toBe('Three prices are a close behind');
		expect(p.summary.stale?.text).toContain(
			`valued at the ${dayLabel(BEHIND_DAY)} close: Tuesday’s London prices have not arrived. Every other price is the ${dayLabel(SCENES.clock.prices_as_of)} close.`
		);
		expect(p.summary.hero.line.endsWith('. Three prices are a close behind.')).toBe(true);
		// Planted: one listed holding left, said in the singular
		const [keep, ...gone] = listed.map(([id]) => id);
		const one = new StubHousehold({
			figures: figuresWith((set) => {
				set.assets = set.assets.filter((a) => !gone.includes(a.id));
			})
		});
		const single = buildAssets(one, HOUSEHOLD, 'GBP', undefined, true).summary.stale;
		expect(single?.title).toBe('One price is a close behind');
		expect(single?.text.startsWith(`${recordName(assetOf(keep ?? ''))} is valued at the `)).toBe(true);
		expect(single?.text.endsWith('it moves on its own when the prices come.')).toBe(true);
	});

	it('MA-217 AC1: with no records the page says so, and names the admin to a member', () => {
		const p = buildAssets(new StubHousehold({ empty: true, me: MEMBER }), HOUSEHOLD, 'GBP');
		expect(p.empty).toBe(true);
		expect(p.head).toBe('No assets yet');
		expect([p.admin, p.adminName]).toEqual([false, adminOf().name]);
	});

	it('MA-380 AC2: the page holds household-v5’s own totals and shares, and the check names a planted fault', () => {
		expect(missesAssets(V5, v5Figures(V5))).toEqual([]);
		// The flat in Pune held a third each in a copy: the page follows the record, so the oracle's words miss it.
		const thirds = figuresWith((set) => {
			const pune = set.assets.find((a) => a.id === 'pune');
			if (pune) pune.owners = set.members.map((m, i) => [m.id, i === 0 ? 33.34 : 33.33] as const);
		});
		expect(missesAssets(V5, thirds)).toEqual(
			expect.arrayContaining([
				expect.stringMatching(new RegExp(`^${ADMIN} pune: "Your third`)),
				expect.stringMatching(new RegExp(`^${MEMBER} pune: `))
			])
		);
		// The page's own total, planted a thousand pounds off in the oracle.
		const GBP = { ...V5.totals.by_ccy.GBP, own: V5.totals.by_ccy.GBP.own + 1000 };
		const off: HouseholdV5 = { ...V5, totals: { ...V5.totals, by_ccy: { ...V5.totals.by_ccy, GBP } } };
		expect(missesAssets(off, v5Figures(V5))).toEqual([expect.stringMatching(/^own: shows /)]);
	});
});

/** household-v5 as the 2c board draws it (round 2, picked Fri 11 Dec 2026): its 87 counted records, nothing added. */
const v5 = (options: { me?: string; figures?: FigureSet } = {}) => new StubHousehold(options);
const groupOf = (p: ReturnType<typeof buildAssets>, id: string) => p.groups.find((g) => g.id === id);
const rowOf = (p: ReturnType<typeof buildAssets>, id: string) =>
	p.groups.flatMap((g) => g.rows).find((r) => r.id === id);

/** A made-up share, as the board's "Not worked out" frame draws it: one buy and its value, in rupees. */
function share(id: string, flows: readonly GrowthFlow[], value: number, to: string): StubAsset {
	return {
		id,
		kind: 'share',
		name: 'IPO allotment · Zerodha',
		country: 'IN',
		ccy: 'INR',
		owners: [[ADMIN, 100]],
		value,
		liquidity: 'liquid',
		growth: { method: 'xirr', rate: null, to, flows }
	};
}

describe('2c on the Assets page: every XIRR wears its method, on household-v5 as the board draws it', () => {
	it('MA-217 AC4: the board’s heads, kinds and lines, with no "Illustrative figures" (Q3)', () => {
		const p = buildAssets(v5(), HOUSEHOLD, 'GBP');
		expect(p.head).toBe('87 assets in the UK and India');
		expect(amount(p.summary.hero.total)).toBe('GBP 1178527');
		expect(p.groups.map((g) => [g.label, g.line, amount(g.total), g.shareText])).toEqual([
			['Property · 5', 'Flat, Pune’s valuation is overdue · 4 in India', 'GBP 654913', '55.6%'],
			['Pensions · 5', '4 at the default · 1 not worked out', 'GBP 202962', '17.2%'],
			['Investments · 30', '1 from pay-ins · 29 at the default', 'GBP 176058', '14.9%'],
			['Deposits · 30', '2 mature this month · 9 in 2027', 'GBP 122886', '10.4%'],
			['Cash · 17', 'Ready today · 13 in India', 'GBP 21708', '1.8%']
		]);
		for (const view of [HOUSEHOLD, ...V5.members.map((m) => m.id)]) {
			expect(buildAssets(v5(), view, 'GBP').head).not.toContain('Illustrative');
		}
	});

	it('MA-217 AC4: each pension’s row wears its method: one with two dated valuations and nothing paid in on record has no rate (MA-471), four at the default', () => {
		const p = buildAssets(v5(), HOUSEHOLD, 'GBP');
		expect(
			groupOf(p, 'pensions')?.rows.map((r) => [
				r.name,
				r.note,
				r.xirr?.text,
				r.xirr?.tone,
				amount(r.fig),
				amount(r.alt)
			])
		).toEqual([
			['Workplace pension · Aviva', 'Akash · opens at 57', 'XIRR 6% · Default', 'pause', 'GBP 86400', undefined],
			['Workplace pension · Aviva', 'Akash · opens at 57', 'XIRR · Not worked out', 'pause', 'GBP 64396', undefined],
			['SIPP · Vanguard', 'Mashu · opens at 57', 'XIRR 6% · Default', 'pause', 'GBP 31250', undefined],
			['Workplace pension', 'Mashu · opens at 57', 'XIRR 6% · Default', 'pause', 'GBP 16535', undefined],
			['NPS · Mashu', 'Mashu · India · opens at 60', 'XIRR 6% · Default', 'pause', 'INR 482679', 'GBP 4381']
		]);
		// Only a record that takes an XIRR wears one: no property or cash row, and of the deposits only the PPF.
		for (const id of ['property', 'cash']) expect(groupOf(p, id)?.rows.some((r) => r.xirr)).toBe(false);
		expect(
			groupOf(p, 'deposits')
				?.rows.filter((r) => r.xirr)
				.map((r) => [r.id, r.xirr?.text])
		).toEqual([['ppf', 'XIRR 6% · Default']]);
	});

	it('MA-217 AC9, MA-465 AC1: the rest under the three largest, and what each row leaves when it is chosen (S14)', () => {
		const inv = groupOf(buildAssets(v5(), HOUSEHOLD, 'GBP'), 'investments');
		const rows = inv?.rows ?? [];
		expect(inv?.rest?.label).toBe('The other 27 investments');
		expect(rows.slice(0, FIRST_ROWS).every((r) => r.restIf === undefined)).toBe(true);
		expect(rows.slice(FIRST_ROWS).every((r) => r.restIf?.label === 'The other 26 investments')).toBe(true);
		// The rows shown and the rest add up to the kind, whichever row is chosen.
		const shownOf = (r: (typeof rows)[number]) => Number(r.alt?.amount ?? r.fig.amount);
		const three = rows.slice(0, FIRST_ROWS).reduce((a, x) => a + shownOf(x), 0);
		expect(Math.abs(three + n(inv?.rest?.total) - n(inv?.total))).toBeLessThanOrEqual(FIRST_ROWS);
		for (const r of rows.slice(FIRST_ROWS))
			expect(Math.abs(three + shownOf(r) + n(r.restIf?.total) - n(inv?.total))).toBeLessThanOrEqual(FIRST_ROWS + 1);
		// Six is the first number that folds; five stay whole.
		const funds = (many: number) => {
			const h = new StubHousehold({ empty: true });
			for (let i = 1; i <= many; i++)
				h.add({ ...assetOf('balanced'), id: `f${String(i)}`, value: i * 10 }, FIRST, 'confirmed in the chat');
			return groupOf(buildAssets(h, HOUSEHOLD, 'GBP'), 'investments');
		};
		expect([funds(5)?.rest, funds(5)?.all, funds(5)?.rows.some((r) => r.restIf)]).toEqual([
			undefined,
			undefined,
			false
		]);
		expect([funds(6)?.rest?.label, funds(6)?.all?.label, funds(6)?.rows.at(-1)?.restIf?.label]).toEqual([
			'The other 3 investments',
			'Show all 6 investments',
			'The other 2 investments'
		]);
	});

	it('MA-217 AC4: the summary card counts how each XIRR is worked out (§6.4, the board’s words)', () => {
		const p = buildAssets(v5(), HOUSEHOLD, 'GBP');
		expect(p.summary.methods).toEqual({
			title: 'How each XIRR is worked out',
			aside: '36 records take one',
			rows: [
				{
					method: 'xirr',
					label: 'From pay-ins',
					count: '1 record',
					note: 'Parag Parikh Flexi Cap: XIRR over 47 dated flows'
				},
				{
					method: 'valuation_xirr',
					label: 'From valuations',
					count: '1 record',
					note: 'Akash’s Workplace pension · Aviva: what was paid in is not on record, so no XIRR'
				},
				{
					method: 'default',
					label: 'Default',
					count: '34 records',
					note: '6% a year: 29 investments, the PPF and the SIPP with no dated pay-ins, and 3 pensions with one valuation'
				}
			],
			foot: 'Property grows at its valuations or the household’s 6% CAGR, a deposit by its terms, and cash not at all: 51 records take no XIRR.'
		});
		// Mashu's own view: her records only, no twin name to tell apart.
		expect(buildAssets(v5(), 'mashu', 'GBP').summary.methods?.rows.map((r) => [r.count, r.note])).toEqual([
			['1 record', 'Parag Parikh Flexi Cap: XIRR over 47 dated flows'],
			['11 records', '6% a year: 8 investments and the SIPP with no dated pay-ins, and 2 pensions with one valuation']
		]);
		// Filtered, the card is not shown; nor where no record takes an XIRR.
		expect(
			buildAssets(v5(), HOUSEHOLD, 'GBP', { kind: 'pensions', country: 'all', matures: 'any' }).summary.methods
		).toBeUndefined();
		const h = v5();
		expect(
			methodsCard(
				h,
				h.assets.filter((a) => a.kind === 'cash').map((a) => ({ a, growth: growthOf(h, a) }))
			)
		).toBeUndefined();
	});

	it('MA-217 AC4: the card in the singular and plural (Q4 d), a pension alone, and the household’s own default rate', () => {
		const h = new StubHousehold({
			figures: figuresWith((set) => {
				set.growth_policy.default_rate = 0.07;
				set.growth_policy.property_cagr = 0.055;
				const ppfas = set.assets.find((a) => a.id === 'ppfas');
				const wp = set.assets.find((a) => a.id === 'workplace_pension_1');
				if (!ppfas || !wp) throw new Error('household-v5 has no ppfas or workplace_pension_1');
				set.assets.push(
					{ ...ppfas, id: 'ppfas_2', name: 'Parag Parikh again' },
					{ ...wp, id: 'wp_2', name: 'Another pension' }
				);
			})
		});
		const card = buildAssets(h, HOUSEHOLD, 'GBP').summary.methods;
		expect(card?.rows.map((r) => [r.count, r.note])).toEqual([
			['2 records', 'XIRR over each one’s dated flows'],
			['2 records', 'XIRR over each one’s values and what was paid in'],
			[
				'34 records',
				'7% a year: 29 investments, the PPF and the SIPP with no dated pay-ins, and 3 pensions with one valuation'
			]
		]);
		expect(card?.foot?.startsWith('Property grows at its valuations or the household’s 5.5% CAGR')).toBe(true);
		expect(rowOf(buildAssets(h, HOUSEHOLD, 'GBP'), 'mutual_fund_1')?.xirr?.text).toBe('XIRR 7% · Default');
		// Only pensions at the default, one of them: "a pension with one valuation"; one record takes one.
		const one = v5();
		const nps = one.assets.find((a) => a.id === 'nps_1');
		if (!nps) throw new Error('household-v5 has no nps_1');
		expect(methodsCard(one, [{ a: nps, growth: growthOf(one, nps) }])).toEqual({
			title: 'How each XIRR is worked out',
			aside: '1 record takes one',
			rows: [
				{ method: 'default', label: 'Default', count: '1 record', note: '6% a year: a pension with one valuation' }
			]
		});
	});

	it('MA-471 AC5: a pension with two dated valuations and nothing paid in on record has no rate, and says why', () => {
		const h = v5();
		const a = h.assets.find((x) => x.id === 'workplace_pension_1');
		if (!a) throw new Error('household-v5 has no workplace_pension_1');
		const g = growthOf(h, a);
		expect([g.method, g.rate, g.valuations.length, g.solve]).toEqual([
			'valuation_xirr',
			undefined,
			2,
			{ rate: null, steps: [], reason: 'paid_unknown' }
		]);
		const chip = xirrChip(h, a, g);
		expect([chip?.text, chip?.tone]).toEqual(['XIRR · Not worked out', 'pause']);
		expect(chip?.working.intro).toBe(
			'What was paid in is not on record. Without it, money paid in would look like growth, so no rate is shown.'
		);
		expect(chip?.working.offer?.label).toBe('Send MyPaisa an earlier statement');
	});

	it('MA-217 AC9: Needs a look no longer lists a record with no buy history; the card counts it (S5)', () => {
		const look = buildAssets(v5(), HOUSEHOLD, 'GBP').summary.look ?? [];
		expect(look.map((r) => r.title)).toEqual(['Home, Reading', 'Flat, Pune', '2 deposits mature this month']);
		expect(look.some((r) => r.title.includes('buy history'))).toBe(false);
	});

	it('MA-217 AC3: an XIRR the records cannot give is "Not worked out", and the kind line counts it (Q4 c)', () => {
		// The board's made-up share: −₹1,40,000 on Mon 16 Nov and ₹1,96,000 on Tue 1 Dec solve to 361,491% a year,
		// outside −99% to 1,000%.
		const h = new StubHousehold({
			figures: figuresWith((set) => {
				set.assets.push(share('ipo', [['2026-11-16', 140000, 1000]], 196000, '2026-12-01'));
			})
		});
		const p = buildAssets(h, HOUSEHOLD, 'GBP');
		expect(rowOf(p, 'ipo')?.xirr).toEqual({ method: 'xirr', text: 'XIRR · Not worked out', tone: 'pause' });
		expect(groupOf(p, 'investments')?.line).toBe('1 from pay-ins · 29 at the default · 1 not worked out');
		// The card counts it with its method, and the kind line keeps "0 not worked out" out.
		expect(p.summary.methods?.rows[0]?.count).toBe('2 records');
		expect(groupOf(buildAssets(v5(), HOUSEHOLD, 'GBP'), 'investments')?.line).not.toContain('not worked out');
		const g = growthOf(h, h.assets.find((a) => a.id === 'ipo') ?? assetOf('ppfas'));
		expect([g.method, g.rate, g.solve?.reason]).toEqual(['xirr', undefined, 'no_root']);
		// A near-total loss: the bisection's two ends have the same sign, so no rate.
		const loss = new StubHousehold({
			figures: figuresWith((set) => {
				set.assets.push(share('loss', [['2025-01-01', 100000]], 50, '2026-01-01'));
			})
		});
		expect(rowOf(buildAssets(loss, HOUSEHOLD, 'GBP'), 'loss')?.xirr?.text).toBe('XIRR · Not worked out');
		// Money only taken out: the flows all go one way.
		const out = new StubHousehold({
			figures: figuresWith((set) => {
				set.assets.push(share('out', [['2025-01-01', -1000]], 5000, '2026-01-01'));
			})
		});
		expect(growthOf(out, out.assets.find((a) => a.id === 'out') ?? assetOf('ppfas')).solve?.reason).toBe('one_sided');
	});

	it('MA-217 AC5: a share split to a tie is rounded as the backend rounds it, never as the float lands', () => {
		// 25.49% of £5,000 is exactly £1,274.50, which binary floats hold as 1,274.4999…: the share reads £1,275.
		const [first, second] = V5.members;
		const h = new StubHousehold({ empty: true });
		h.add(
			{
				...assetOf('balanced'),
				id: 'tie',
				value: 5000,
				owners: [
					[first?.id ?? '', 74.51],
					[second?.id ?? '', 25.49]
				]
			},
			FIRST,
			'confirmed in the chat'
		);
		const p = buildAssets(h, second?.id ?? '', 'GBP');
		expect(amount(rowOf(p, 'tie')?.fig)).toBe('GBP 1275');
		// The member's total is their part of the household's £5,000 split by largest remainder, the tie of the two
		// halves going to the member listed first: £3,726 and £1,274.
		expect(amount(p.summary.hero.total)).toBe('GBP 1274');
		expect(amount(buildAssets(h, first?.id ?? '', 'GBP').summary.hero.total)).toBe('GBP 3726');
	});

	it('MA-217 AC4: a kind line with no method counted reads as before, and ordinals are true ones (S19)', () => {
		const h = v5();
		const cash = h.assets.filter((a) => a.kind === 'savings_account').map((a) => ({ a, growth: growthOf(h, a) }));
		expect(kindLine(h, 'cash', cash)).toMatch(/^Ready today/);
		expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual([
			'1st',
			'2nd',
			'3rd',
			'4th',
			'10th',
			'11th',
			'12th',
			'13th',
			'21st',
			'22nd',
			'23rd',
			'31st'
		]);
	});
});
