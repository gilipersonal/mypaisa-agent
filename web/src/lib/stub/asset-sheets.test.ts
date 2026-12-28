/** Every asset's sheet on household-v5 (MA-217, MA-380): each record has one, in its own currency; figures are the
 * records' own (`./oracle.ts`), the words the board's. */
import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold, type StubAsset } from './household.ts';
import { V5, adminOf, assetOf, expectAt, figuresWith, nameOf, nonAdmins } from './oracle.ts';
import { correctRecord } from './record-correct.ts';
import { monzoSavings } from './records.ts';

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K, n = 0) =>
	s.sections.filter((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind)[n];
const stats = (s: RecordSheet, n = 0) =>
	section(s, 'stats', n)?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note]);
const at = new Date(SCENES.correction.at);
const HEADS = ['GBP', 'INR', 'USD', 'EUR'] as const;
const ADMIN = adminOf();
const MEMBER = nonAdmins()[0]?.id ?? '';
const PRICE_LABEL = dayLabel(SCENES.clock.prices_as_of);
const money = (n: number, ccy: 'GBP' | 'INR') => formatMoney(String(n), ccy, { whole: true });

describe('every asset’s sheet', () => {
	it('MA-217 AC2: each record’s sheet shows its own value first, and the head’s currency beside it only when they differ', () => {
		const h = new StubHousehold();
		for (const a of [...h.assets, ...h.staleAssets]) {
			for (const head of HEADS) {
				const s = buildAssetSheet(h, a.id, head);
				expect(s.missing).toBeUndefined();
				expect(s.value.currency).toBe(a.ccy);
				expect(s.alt === undefined).toBe(a.ccy === head);
				expect(s.sections.length).toBeGreaterThan(0);
				expect([s.ask, s.update]).toEqual([`Ask about ${s.title}`, `Update ${s.title}`]);
			}
		}
	});

	it('MA-380 AC2: whose a record is reads its real split: half each, a third each, or each owner’s percentage', () => {
		const h = new StubHousehold();
		const over = (id: string) => buildAssetSheet(h, id, 'GBP').over.split(' · ').at(-1);
		const names = V5.members.map((m) => m.name);
		expect([over('home'), over('property_1'), over('ppf')]).toEqual([
			`${names[0] ?? ''} and ${names[1] ?? ''}, half each`,
			`${names[0] ?? ''}, ${names[1] ?? ''} and ${names[2] ?? ''}, a third each`,
			`${nameOf(assetOf('ppf').owners[0]?.[0] ?? '')}’s`
		]);
		const said = assetOf('share_2').owners.map(([id, pc]) => `${nameOf(id)} ${String(pc)}%`);
		expect(over('share_2')).toBe(said.join(' and '));
		for (const x of h.assets.filter((r) => r.owners.length > 1)) expect(over(x.id)).not.toContain('half each, ');
	});

	it('MA-217 AC3: a member who is not an admin is offered no figure to correct on any sheet', () => {
		const h = new StubHousehold({ me: MEMBER });
		for (const a of h.assets) {
			const s = buildAssetSheet(h, a.id, 'GBP');
			const edits = s.sections.flatMap((x) => (x.kind === 'stats' ? x.stats.filter((st) => st.edit) : []));
			expect([s.admin, s.valueEdit, edits]).toEqual([false, undefined, []]);
		}
	});

	it('MA-217 AC2: in dollars the fund’s figures read “In dollars”; in rupees, a rupee fund has nothing beside it', () => {
		const h = new StubHousehold();
		// 2c: the XIRR is the chip's, so the fund's stats are Paid in, Gain and the head's money: three, or two in rupees.
		expect(stats(buildAssetSheet(h, 'ppfas', 'USD'))?.[2]?.[0]).toBe('In dollars');
		expect(stats(buildAssetSheet(h, 'ppfas', 'EUR'))?.[2]?.[0]).toBe('In euros');
		expect(section(buildAssetSheet(h, 'ppfas', 'USD'), 'stats')?.cols).toBe(3);
		const inr = buildAssetSheet(h, 'ppfas', 'INR');
		expect([section(inr, 'stats')?.cols, stats(inr)?.length]).toEqual([2, 2]);
		expect(section(inr, 'events')?.rows[0]?.sub).toBeUndefined();
		expect(stats(buildAssetSheet(h, 'sbi_fd', 'INR'))?.[0]).toEqual([
			'At maturity',
			`INR ${String(assetOf('sbi_fd').growth?.at_maturity)}`,
			'the engine’s'
		]);
	});

	it('MA-217 AC2: the fixed-rate saver, the PPF and the LIC policy show their terms and when they mature', () => {
		const h = new StubHousehold();
		const owner = (id: string) => nameOf(assetOf(id).owners[0]?.[0] ?? '');
		const saver = buildAssetSheet(h, 'saver', 'GBP');
		expect(saver.chips.map((c) => c.text)).toEqual(['Locked until Mon 14 Dec 2026']);
		expect(stats(saver)).toEqual([
			['At maturity', `GBP ${String(assetOf('saver').growth?.at_maturity)}`, 'the engine’s'],
			['Rate', '4.6%', 'a year'],
			['Matures', 'Mon 14 Dec 2026', 'within the year'],
			['Whose', `${owner('saver')}’s`, 'all of it']
		]);
		expect(section(saver, 'callout')).toEqual({
			kind: 'callout',
			tone: 'ask',
			title: 'Still to be asked',
			text: `Renew it, or pay it out: nothing is decided yet. MyPaisa asks ${owner('saver')} on the day, Mon 14 Dec 2026.`
		});
		const ppf = buildAssetSheet(h, 'ppf', 'GBP');
		expect(stats(ppf)).toEqual([
			['Rate', '7.1%', 'a year, credited each 31 Mar'],
			['Matures', 'Mon 31 Mar 2031', 'MyPaisa asks on the day'],
			['Whose', `${owner('ppf')}’s`, 'all of it']
		]);
		expect(section(ppf, 'callout')).toBeUndefined();
		const lic = assetOf('lic');
		const s = buildAssetSheet(h, 'lic', 'GBP');
		// Its growth holds no maturity value, so the sheet shows none.
		expect(lic.growth?.at_maturity).toBeNull();
		expect(stats(s)).toEqual([
			['Sum assured', `INR ${String(lic.sum_assured)}`, 'paid at maturity'],
			['Premium', `INR ${String(lic.premium_year)}`, 'next Sun 28 Mar 2027'],
			['Matures', 'Fri 28 Mar 2031', 'MyPaisa asks on the day'],
			['Value', `INR ${String(lic.value)}`, 'surrender value'],
			['Whose', `${owner('lic')}’s`, 'all of it']
		]);
		expect(section(s, 'stats')?.stats[1]?.fig?.post).toBe(' a year');
	});

	it('MA-380 AC5: a deposit held at its principal until it matures shows what it pays then, as its growth holds it', () => {
		const h = new StubHousehold();
		for (const a of h.assets.filter((x) => x.growth?.method === 'fixed_maturity' && x.compounding === undefined)) {
			const s = buildAssetSheet(h, a.id, 'GBP');
			const due = a.growth?.at_maturity;
			if (a.kind === 'mis') {
				// MA-450: an MIS says it in At maturity, "₹8,25,000 comes back on Tue 2 Apr 2030".
				const back = s.sections.find((x) => x.kind === 'maturity');
				expect(back?.kind === 'maturity' ? back.head : undefined).toMatch(
					new RegExp(`^${formatMoney(String(due), 'INR', { whole: true })} comes back on `)
				);
				continue;
			}
			const shown = section(s, 'stats')?.stats.find((x) => x.id === 'at');
			expect(shown?.fig?.amount).toBe(due === null || due === undefined ? undefined : String(Math.round(due)));
		}
		const stale = buildAssetSheet(h, 'fixed_deposit_1', 'GBP');
		expect(stale.chips.map((c) => c.text)).toEqual(['Matured']);
		expect(stats(stale)?.find((x) => x[0] === 'Matures')?.[2]).toBe('matured');
	});

	it('MA-217 AC2: holdings say units × NAV or shares × price, and only shares or units can be corrected', () => {
		const h = new StubHousehold();
		const balanced = buildAssetSheet(h, 'balanced', 'GBP');
		expect([balanced.line, balanced.secret]).toEqual([
			`1234.518 units × £18.57, the NAV at the ${PRICE_LABEL} close.`,
			'1234.518'
		]);
		expect(stats(balanced)).toEqual([
			['Units', '1234.518', 'in the ISA'],
			['NAV', 'GBP 18.57', `the ${PRICE_LABEL} close`],
			['Whose', `${nameOf(assetOf('balanced').owners[0]?.[0] ?? '')}’s`, 'all of it']
		]);
		expect(section(balanced, 'stats')?.aside).toBe('tap the units to correct them');
		const infosys = buildAssetSheet(h, 'infosys', 'GBP');
		expect(infosys.line).toBe(`120 shares × ₹1,480.50, the price at the ${PRICE_LABEL} close.`);
		expect(stats(infosys)?.[0]).toEqual(['Shares', '120', 'in the Demat · Zerodha']);
		const robotics = buildAssetSheet(h, 'robotics', 'GBP');
		expect(stats(robotics)?.[0]?.[2]).toBe('in the general investment account');
		expect(section(robotics, 'events')?.rows[0]?.note).toBe('24.0506 shares × £12.64');
		// A close behind is only the London-listed three: the fund priced by its NAV is not.
		expect(buildAssetSheet(h, 'balanced', 'GBP', true).chips.map((c) => c.text)).toEqual(['Liquid']);
	});

	it('MA-217 AC2: the Pune flat, its loan, and a valuation overdue; the pot and the NRE account', () => {
		const h = new StubHousehold();
		const pune = assetOf('pune');
		const hdfc = V5.debts.find((d) => d.id === 'hdfc');
		const s = buildAssetSheet(h, 'pune', 'GBP');
		expect(s.chips.map((c) => c.text)).toEqual(['Locked', 'Valuation overdue since 15 Jul']);
		const names = pune.owners.map(([id]) => nameOf(id));
		expect(stats(s)?.slice(2)).toEqual([
			['Loan on it', `INR ${String(Math.round(hdfc?.balance ?? 0))}`, `HDFC, ${nameOf(hdfc?.owners[0]?.[0] ?? '')}’s`],
			['Equity', `INR ${String(Math.round(pune.value - (hdfc?.balance ?? 0)))}`, 'value less the mortgage'],
			['Each half', `INR ${String(pune.value / 2)}`, `${names[0] ?? ''}’s and ${names[1] ?? ''}’s`],
			['Last valued', dayLabel(pune.valued ?? ''), `overdue since ${dayLabel(pune.valuation_due ?? '')}`]
		]);
		expect(s.valueEdit?.lead).toBe('₹');
		const pot = buildAssetSheet(h, 'pot', 'GBP');
		expect(stats(pot)).toEqual([
			['Access', 'A pot', 'liquid now'],
			['Whose', `${names[0] ?? ''} and ${names[1] ?? ''}, half each`, 'shared']
		]);
		expect(section(pot, 'events')?.rows.map((r) => [r.title, amount(r.fig)])).toEqual([
			['Balance on record', `GBP ${String(assetOf('pot').value)}`]
		]);
		expect(pot.valueNote).toBe('as recorded');
		expect(stats(buildAssetSheet(h, 'nre', 'GBP'))?.[0]).toEqual(['Access', 'Instant', 'liquid now']);
	});

	it('MA-217 AC2: a record the figure set does not draw still has a sheet, with no line where there is one value', () => {
		const h = new StubHousehold();
		const [first, second] = V5.members;
		const bond: StubAsset = {
			id: 'bond',
			kind: 'bond',
			name: 'Savings bond',
			country: 'UK',
			ccy: 'USD',
			owners: [
				[first?.id ?? '', 60],
				[second?.id ?? '', 40]
			],
			value: 2000,
			liquidity: 'locked',
			xirr: null,
			xirr_note: 'no history yet'
		};
		h.add(bond, at, 'confirmed in the chat');
		const s = buildAssetSheet(h, 'bond', 'GBP');
		const whose = `${first?.name ?? ''} 60% and ${second?.name ?? ''} 40%`;
		expect([s.over, s.sub, amount(s.alt)]).toEqual([
			`Bond · UK · ${whose}`,
			'UK',
			`GBP ${String(Math.round(2000 / SCENES.clock.usd_per_gbp))}`
		]);
		// Its kind is in no class of the growth policy, so it takes no XIRR: no chip, and no "XIRR Not yet" (§12).
		expect(stats(s)).toEqual([['Whose', whose, 'shared']]);
		expect(s.xirr).toBeUndefined();
		expect(s.sections[0]?.kind).toBe('single');
	});
});

describe('what a correction leaves on the sheet', () => {
	it('MA-217 AC3: the price paid, a pension’s value and the shares, each saved with its audit line', () => {
		const h = new StubHousehold();
		h.add(monzoSavings('5000', []), new Date(SCENES.first_record.registered), 'confirmed in the chat');
		const day = dayLabel(SCENES.clock.today);
		correctRecord(h, { recordId: 'home', field: 'bought', value: '335000', seen: '330000' }, at);
		const home = buildAssetSheet(h, 'home', 'GBP');
		expect(home.saved).toMatchObject({ at: 'section', section: 1 });
		expect([home.saved?.audit, home.saved?.follow]).toEqual([
			`Audit · Home, Reading · bought for £330,000 → £335,000 · ${ADMIN.name} · ${day} 09:52 · in place`,
			'The gain on paper follows.'
		]);
		expect(stats(home)?.[0]?.[1]).toBe('GBP 335000');
		const pension = assetOf('pension_arun');
		correctRecord(h, { recordId: 'pension_arun', field: 'value', value: '90,000', seen: String(pension.value) }, at);
		const s = buildAssetSheet(h, 'pension_arun', 'GBP');
		const net = expectAt('after_first_record').net_gbp + (90000 - pension.value);
		expect([s.saved?.audit, s.saved?.follow]).toEqual([
			`Audit · Workplace pension · Aviva · value ${money(pension.value, 'GBP')} → £90,000 · ${ADMIN.name} · ${day} 09:52 · in place`,
			`Net worth is now ${money(net, 'GBP')}, the engine’s figure.`
		]);
		correctRecord(h, { recordId: 'monzo_savings', field: 'value', value: '5500', seen: '5000' }, at);
		expect(section(buildAssetSheet(h, 'monzo_savings', 'GBP'), 'stats')?.aside).toBe('after the correction');
		const pune = assetOf('pune');
		correctRecord(h, { recordId: 'pune', field: 'value', value: '1,15,00,000', seen: String(pune.value) }, at);
		const p = buildAssetSheet(h, 'pune', 'GBP');
		expect(p.chips.map((c) => c.text)).toEqual(['Locked', 'Valuation check-in answered']);
		const paid = pune.bought?.[1] ?? 0;
		expect(stats(p)?.find((x) => x[0] === 'Gain on paper')).toEqual([
			'Gain on paper',
			`INR ${String(11500000 - paid)}`,
			`▲ ${(((11500000 - paid) / paid) * 100).toFixed(1)}% on the price`
		]);
	});

	it('MA-217 AC3: a price paid above the value shows a loss on paper', () => {
		const h = new StubHousehold();
		correctRecord(h, { recordId: 'home', field: 'bought', value: '450000', seen: '330000' }, at);
		const gain = section(buildAssetSheet(h, 'home', 'GBP'), 'stats')?.stats[1];
		expect([gain?.fig?.pre, gain?.up, gain?.note]).toEqual(['▼ ', false, '▼ 7.8% on the price']);
	});

	it('MA-380 AC2: a deposit that does not say how it compounds keeps its value when its rate is corrected', () => {
		const h = new StubHousehold();
		const fd = assetOf('fixed_deposit_4');
		expect(fd.compounding).toBeUndefined();
		const seen = String(Number(((fd.rate ?? 0) * 100).toFixed(2)));
		correctRecord(h, { recordId: fd.id, field: 'rate', value: '8', seen }, at);
		const now = h.assets.find((a) => a.id === fd.id);
		expect([now?.rate, now?.value, now?.at_maturity]).toEqual([0.08, fd.value, fd.at_maturity]);
	});

	it('MA-380 AC2: a stale record’s value corrected in place is today’s: it is kept, and it counts again', () => {
		const h = new StubHousehold();
		const fd = assetOf('fixed_deposit_1');
		const value = String(Math.round(fd.value));
		correctRecord(h, { recordId: fd.id, field: 'value', value, seen: String(fd.value) }, at);
		expect(h.recordCorrections.map((c) => [c.recordId, c.field, c.value])).toEqual([[fd.id, 'value', value]]);
		const now = h.assets.find((a) => a.id === fd.id);
		expect([now?.value, now?.valued, now?.stale]).toEqual([Number(value), SCENES.clock.today, undefined]);
		expect(h.staleAssets.some((a) => a.id === fd.id)).toBe(false);
		expect(buildAssetSheet(h, fd.id, 'GBP').saved?.audit).toContain(`${ADMIN.name} · `);
	});
});

describe('MA-493: a loan in another currency, a fall, and a value with no valuation day', () => {
	const FLAT = 'property_under_construction_1';
	/** Past the day household-v5's records went on record, Wed 2 Dec 2026. */
	const LATER = '2027-02-09';
	const statOf = (s: RecordSheet, id: string) => section(s, 'stats')?.stats.find((x) => x.id === id);
	/** household-v5 with one record changed, read on another of the household's days; `undated`, with no valuation day. */
	function household(id: string, change: Partial<StubAsset>, today = LATER, undated = false): StubHousehold {
		const figures = figuresWith((raw) => {
			raw.clock.today = today;
			raw.assets = raw.assets.map((a) => {
				if (a.id !== id) return a;
				const { valued, ...bare } = a;
				return { ...bare, ...(undated || valued === undefined ? {} : { valued }), ...change };
			});
		});
		return new StubHousehold({ figures });
	}
	const sheetOf = (id: string, change: Partial<StubAsset>, today = LATER, undated = false) =>
		buildAssetSheet(household(id, change, today, undated), id, 'INR');

	it.each([
		['property_1', 'mortgage'],
		[FLAT, 'loan']
	])('MA-493: %s with a loan in pounds has the loan in pounds and no equity', (id, loan) => {
		const figures = figuresWith((raw) => {
			raw.debts = raw.debts.map((d) => (d.linked === id ? { ...d, ccy: 'GBP', balance: 21000 } : d));
		});
		const apart = buildAssetSheet(new StubHousehold({ figures }), id, 'INR');
		expect(amount(statOf(apart, loan)?.fig)).toBe('GBP 21000');
		expect(statOf(apart, 'equity')).toBeUndefined();
		// In one currency nothing changes.
		const same = buildAssetSheet(new StubHousehold(), id, 'INR');
		const owed = V5.debts.find((d) => d.linked === id)?.balance ?? 0;
		expect(amount(statOf(same, 'equity')?.fig)).toBe(`INR ${String(Math.round(assetOf(id).value - owed))}`);
	});

	it('MA-493: a fund that fell is a loss with a down arrow and no minus; one level with what went in wears no arrow', () => {
		const gain = (value: number, invested: number) => {
			const x = statOf(sheetOf('ppfas', { value, invested }), 'gain');
			return [x?.label, x?.fig?.pre, x?.fig?.amount, x?.up, x?.note];
		};
		expect(gain(350000, 400000)).toEqual(['Loss', '▼ ', '50000', false, '▼ 12.5% on what went in']);
		expect(gain(450000, 400000)).toEqual(['Gain', '▲ ', '50000', true, '▲ 12.5% on what went in']);
		for (const level of [400000, 400000.3, 399999.7])
			expect(gain(level, 400000)).toEqual(['Gain', undefined, '0', undefined, 'worth what went in']);
		expect(gain(5000, 0)).toEqual(['Gain', '▲ ', '5000', true, 'more than what went in']);
		expect(gain(0, 0)).toEqual(['Gain', undefined, '0', undefined, 'worth what went in']);
	});

	it('MA-493: a home below its price says a loss once, and one at its price wears no arrow', () => {
		const gain = (price: number) => {
			const x = statOf(sheetOf('home', { bought: ['2021-06-18', price] }), 'gain');
			return [x?.label, x?.fig?.pre, x?.fig?.amount, x?.up, x?.note];
		};
		expect(gain(500000)).toEqual(['Loss on paper', '▼ ', '85000', false, '▼ 17.0% on the price']);
		expect(gain(415000)).toEqual(['Gain on paper', undefined, '0', undefined, 'worth the price']);
	});

	it.each([
		['property_2', 'on record since Wed 2 Dec', 'On record since Wed 2 Dec'],
		[FLAT, 'on record since Wed 2 Dec 2026', 'Being built · handover 2029']
	])('MA-493: %s with no valuation day says when it went on record, and the day stays', (id, valueNote, sub) => {
		for (const today of ['2026-12-02', LATER, '2028-01-05']) {
			const s = sheetOf(id, {}, today, true);
			expect([s.valueNote, s.sub]).toEqual([valueNote, sub]);
			const x = statOf(s, 'valued');
			expect([x?.label, x?.text, x?.note]).toEqual([
				'On record since',
				'Wed 2 Dec',
				'when it was valued is not on record'
			]);
			expect(section(s, 'events')?.rows.map((r) => r.title)).toEqual(['Went on record · Wed 2 Dec 2026']);
		}
		const late = statOf(sheetOf(id, { valuation_due: '2027-01-04' }, LATER, true), 'valued');
		expect([late?.label, late?.text, late?.note]).toEqual(['On record since', 'Wed 2 Dec', 'overdue since Mon 4 Jan']);
	});

	it('MA-493: an undated value and a price are one value on record; a correction steps from the day it went on record', () => {
		expect(sheetOf('home', {}, LATER, true).sections[0]?.kind).toBe('single');
		const h = household('home', {}, LATER, true);
		correctRecord(h, { recordId: 'home', field: 'value', value: '428000', seen: '415000' }, at);
		const s = buildAssetSheet(h, 'home', 'GBP');
		expect(section(s, 'events')?.rows.find((r) => r.id === 'valued')?.title).toBe('Went on record · Wed 2 Dec 2026');
		const chart = section(s, 'chart')?.chart;
		const line = chart?.kind === 'line' ? chart.value : [];
		expect(line[1]?.[0]).toBe(line[2]?.[0]);
		expect(line[2]?.[0]).toBeLessThan(1);
	});

	it('MA-493: a valuation with its day on record is as it was', () => {
		const s = sheetOf('home', {});
		expect([s.valueNote, s.sub]).toEqual(['valued Thu 30 Apr', 'Valued Thu 30 Apr']);
		const x = statOf(s, 'valued');
		expect([x?.label, x?.text, x?.note]).toEqual(['Last valued', 'Thu 30 Apr', 'overdue since Sun 6 Dec']);
		expect(section(s, 'events')?.rows[1]?.title).toBe('Valuation · Thu 30 Apr 2026');
	});
});
