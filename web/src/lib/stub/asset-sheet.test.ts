/** One asset's sheet on household-v5 (MA-217, MA-380): each figure is the record's own or the generators' (`./oracle.ts`);
 * the deposit's quarters are plain compounding, written as figures; the words are the board's. */
import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildAssets } from './assets.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { V5, adminOf, assetOf, debtOf, expectAt, figuresWith, nameOf, nonAdmins } from './oracle.ts';
import { BEHIND_DAY } from './record-parts.ts';
import { correctRecord } from './record-correct.ts';
import { monzoSavings } from './records.ts';
import { HOUSEHOLD, totals } from './sums.ts';

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K, n = 0) =>
	s.sections.filter((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind)[n];
const ADMIN = adminOf();
const MEMBER = nonAdmins()[0]?.id ?? '';
const at = new Date(SCENES.correction.at);
const TODAY = SCENES.clock.today;
const money = (n: number, ccy: 'GBP' | 'INR') => formatMoney(String(n), ccy, { whole: true });

function boards(me?: string): StubHousehold {
	const h = new StubHousehold(me ? { me } : {});
	h.add(monzoSavings('5000', []), new Date(SCENES.first_record.registered), 'confirmed in the chat');
	return h;
}

describe('one asset’s sheet', () => {
	it('MA-217 AC2: Parag Parikh shows its value, its units, and the XIRR its growth holds, with the engine’s working', () => {
		const ppfas = assetOf('ppfas');
		const g = ppfas.growth;
		const s = buildAssetSheet(boards(), 'ppfas', 'GBP');
		expect([s.over, s.title, s.sub, amount(s.value)]).toEqual([
			`Mutual fund · India · ${nameOf(ppfas.owners[0]?.[0] ?? '')}’s`,
			'Parag Parikh Flexi Cap',
			'Direct Growth · MF folio · CAMS',
			`INR ${String(ppfas.value)}`
		]);
		expect([s.line, s.secret]).toEqual([
			`6,437.512 units × ₹87.30, the NAV at the ${dayLabel(SCENES.clock.prices_as_of)} close.`,
			'6,437.512'
		]);
		const shown = `${((g?.rate ?? 0) * 100).toFixed(1)}%`;
		expect(
			section(s, 'stats')
				?.stats.slice(0, 3)
				.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])
		).toEqual([
			['Paid in', `INR ${String(ppfas.invested)}`, '46 SIPs since Jan 2023'],
			['Gain', `INR ${String(ppfas.value - (ppfas.invested ?? 0))}`, '▲ 22.2% on what went in'],
			['XIRR', shown, 'a year, the engine’s']
		]);
		// The working solves the growth's own dated flows, from its first SIP to the value's day, to the growth's rate.
		const w = section(s, 'working')?.working;
		expect(w?.rows[0]?.label).toBe(`${dayLabel(g?.from ?? '', true)} · SIP`);
		expect(w?.rows.at(-1)?.label).toBe(`${dayLabel(g?.to ?? '', true)} · value at the close`);
		expect(w?.solve.at(-1)).toBe(`shown  ${shown} a year`);
		const solved = Number(/at r = ([\d.]+)% the 47 flows net to ₹0$/.exec(w?.solve[2] ?? '')?.[1]);
		expect(solved / 100).toBeCloseTo(g?.rate ?? 0, 4);
		expect(section(s, 'events')?.rows.map((r) => [r.title, r.note])).toEqual([
			['Next: Thu 10 Dec', 'MyPaisa asks an admin whether it went through'],
			['SIP · Sat 10 Oct 2026', `went through, ${ADMIN.name} said so`],
			['SIP · Thu 10 Sep 2026', 'went through'],
			['First SIP · Tue 10 Jan 2023', '46 in all, ₹10,000 each']
		]);
	});

	it('MA-217 AC2: the SBI deposit, compounded each quarter to what its growth pays, its terms open to correct', () => {
		const fd = assetOf('sbi_fd');
		const s = buildAssetSheet(boards(), 'sbi_fd', 'GBP');
		expect(s.line).toBe(
			'₹5,00,000 at 7.1%, compounded each quarter since Tue 10 Mar 2026. Interest was last added on Thu 10 Sep.'
		);
		expect(s.chips.map((c) => c.text)).toEqual(['Locked until Sat 10 Mar 2029']);
		const atMaturity = fd.growth?.at_maturity ?? 0;
		expect(section(s, 'stats')?.stats.map((x) => [amount(x.fig) ?? x.text, x.note])).toEqual([
			[`INR ${String(atMaturity)}`, `${money(Math.round(atMaturity / SCENES.clock.gbp_inr), 'GBP')} at today’s rate`],
			[`INR ${String(atMaturity - (fd.principal ?? 0))}`, 'on ₹5,00,000'],
			['Sat 10 Mar 2029', '3 years from opening']
		]);
		const terms = section(s, 'stats', 1);
		expect([terms?.title, terms?.aside]).toEqual(['Terms', 'tap a figure to correct it']);
		expect(terms?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note, x.edit?.kind])).toEqual([
			['Put in', 'INR 500000', 'the principal', 'amount'],
			['Rate', '7.1%', 'a year, compounded quarterly', 'rate'],
			['Opened', '10 Mar 2026', 'Tue 10 Mar 2026', 'date'],
			['Term', '3 years', 'to Sat 10 Mar 2029', undefined]
		]);
		// 500,000 at 7.1% a year, a quarter's interest added each 10th of the quarter.
		expect(section(s, 'events')?.rows.map((r) => [r.title, r.note, amount(r.fig), amount(r.sub)])).toEqual([
			['Interest added · Thu 10 Sep 2026', 'second quarter', 'INR 9033', 'INR 517908'],
			['Interest added · Wed 10 Jun 2026', 'first quarter', 'INR 8875', 'INR 508875'],
			['Opened · Tue 10 Mar 2026', 'for 3 years at 7.1%', 'INR 500000', undefined]
		]);
		expect(section(s, 'events')?.foot).toBe('Next interest: Thu 10 Dec 2026.');
	});

	it('MA-217 AC2: Home, Reading, its valuations, its share of the mortgage and its open check-in', () => {
		const home = assetOf('home');
		const mortgage = debtOf('mortgage');
		const s = buildAssetSheet(boards(), 'home', 'GBP');
		const [first = '', second = ''] = home.owners.map(([id]) => nameOf(id));
		const owners = `${first} and ${second}`;
		expect([s.over, s.valueNote, s.sub, s.valueEdit?.label]).toEqual([
			`Property · UK · ${owners}, half each`,
			`valued ${dayLabel(home.valued ?? '')}`,
			`Locked · valued ${dayLabel(home.valued ?? '')}`,
			'Value of Home, Reading'
		]);
		const [boughtOn = '', boughtFor = 0] = home.bought ?? [];
		expect(section(s, 'stats')?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])).toEqual([
			['Bought', `GBP ${String(boughtFor)}`, dayLabel(boughtOn, true)],
			['Gain on paper', `GBP ${String(home.value - boughtFor)}`, '▲ 25.8% on the price'],
			['Mortgage on it', `GBP ${String(Math.round(mortgage.balance))}`, 'Nationwide, joint'],
			['Equity', `GBP ${String(Math.round(home.value - mortgage.balance))}`, 'value less the mortgage'],
			['Each half', `GBP ${String(home.value / 2)}`, `${first}’s and ${second}’s`],
			['Last valued', dayLabel(home.valued ?? ''), `due again ${dayLabel(home.valuation_due ?? '')}`]
		]);
		expect(section(s, 'events')?.rows.map((r) => [r.title, r.note, r.text ?? amount(r.fig)])).toEqual([
			[
				`Check-in · ${dayLabel(TODAY)}, 09:00`,
				`Is ${money(home.value, 'GBP')} still about right? Not answered yet`,
				'open'
			],
			[`Valuation · ${dayLabel(home.valued ?? '', true)}`, `${ADMIN.name}, in the chat`, `GBP ${String(home.value)}`],
			[`Bought · ${dayLabel(boughtOn, true)}`, `${owners}, half each`, `GBP ${String(boughtFor)}`]
		]);
	});

	it('MA-380 AC2: a flat held in thirds reads as thirds: whose, and each owner’s share', () => {
		const flat = assetOf('property_1');
		const s = buildAssetSheet(boards(), 'property_1', 'GBP');
		const names = V5.members.map((m) => m.name);
		expect(s.over).toBe(`Property · India · ${names[0] ?? ''}, ${names[1] ?? ''} and ${names[2] ?? ''}, a third each`);
		const third = section(s, 'stats')?.stats.find((x) => x.id === 'half');
		expect([third?.label, amount(third?.fig), third?.note]).toEqual([
			'Each third',
			`INR ${String(Math.round(flat.value / 3))}`,
			`${names[0] ?? ''}’s, ${names[1] ?? ''}’s and ${names[2] ?? ''}’s`
		]);
	});

	it('MA-380 AC2: the flat being built has its own sheet: what is paid against its price, its loan and its stages', () => {
		const flat = assetOf('property_under_construction_1');
		const plan = V5.payment_schedules[flat.id];
		const stages = plan?.stages ?? [];
		const year = Number(TODAY.slice(0, 4));
		const paid = stages.filter((st) => st.year <= year);
		const loan = V5.debts.find((d) => d.linked === flat.id);
		const s = buildAssetSheet(boards(), flat.id, 'GBP');
		expect([s.over.split(' · ')[0], s.valueNote, s.sub, amount(s.value)]).toEqual([
			'Flat being built',
			'paid so far',
			`Being built · possession ${flat.expected_possession ?? ''}`,
			`INR ${String(flat.value)}`
		]);
		// What is paid so far is the stages due by this year: the record's value is their sum.
		expect(paid.reduce((a, st) => a + st.amount, 0)).toBe(flat.value);
		expect(s.chips.map((c) => c.text)).toEqual([
			'Locked',
			`Possession ${flat.expected_possession ?? ''}`,
			'An estimate'
		]);
		expect(section(s, 'stats')?.stats.map((x) => [x.label, amount(x.fig)])).toEqual([
			['Paid so far', `INR ${String(flat.value)}`],
			['At completion', `INR ${String(flat.at_completion)}`],
			['Still to pay', `INR ${String((flat.at_completion ?? 0) - flat.value)}`],
			['Loan on it', `INR ${String(loan?.balance)}`],
			['Each third', `INR ${String(Math.round(flat.value / 3))}`]
		]);
		expect(section(s, 'stats')?.stats.find((x) => x.id === 'loan')?.note).toBe(
			`drawn of ${money(loan?.sanctioned ?? 0, 'INR')} sanctioned`
		);
		const schedule = section(s, 'events');
		expect([schedule?.title, schedule?.aside]).toEqual([
			'Payment schedule',
			`${String(paid.length)} of ${String(stages.length)} stages paid`
		]);
		expect(schedule?.rows.map((r) => [r.title, amount(r.fig)])).toEqual(
			stages.map((st) => [`${st.stage} · ${String(st.year)}`, `INR ${String(st.amount)}`])
		);
		const next = stages.find((st) => st.year > year);
		expect(schedule?.rows.filter((r) => r.chip).map((r) => r.title)).toEqual([
			`${next?.stage ?? ''} · ${String(next?.year)}`
		]);
		expect(s.valueEdit).toBeUndefined();
	});

	it('MA-217 AC2: a SIP whose day this month has passed is next taken on its day next month', () => {
		const ppfas = assetOf('ppfas');
		const set = figuresWith((raw) => {
			raw.assets = raw.assets.map((a) => (a.id === ppfas.id ? { ...a, sip: [ppfas.sip?.[0] ?? 0, 1] as const } : a));
		});
		const [y = 0, m = 0] = TODAY.split('-').map(Number);
		const next = m === 12 ? `${String(y + 1)}-01-01` : `${String(y)}-${String(m + 1).padStart(2, '0')}-01`;
		const s = buildAssetSheet(new StubHousehold({ figures: set }), ppfas.id, 'GBP');
		expect(section(s, 'events')?.rows[0]?.title).toBe(`Next: ${dayLabel(next)}`);
	});

	it('MA-380 AC2: a flat being built with no price on record, one owner and an unsanctioned loan says so', () => {
		const flat = assetOf('property_under_construction_1');
		const loan = V5.debts.find((d) => d.linked === flat.id);
		if (!loan) throw new Error('household-v5 has no loan on the flat being built');
		const set = figuresWith((raw) => {
			const { [flat.id]: _plan, ...rest } = raw.payment_schedules;
			raw.payment_schedules = rest;
			raw.assets = raw.assets.map((a) => {
				if (a.id !== flat.id) return a;
				const { at_completion: _price, ...bare } = a;
				return { ...bare, owners: [[ADMIN.id, 100]] };
			});
			raw.debts = raw.debts.map((d) => {
				if (d.id !== loan.id) return d;
				const { sanctioned: _s, ...bare } = d;
				return { ...bare, owners: [[ADMIN.id, 100]] };
			});
		});
		const s = buildAssetSheet(new StubHousehold({ figures: set }), flat.id, 'GBP');
		const stats = section(s, 'stats')?.stats ?? [];
		expect(stats.map((x) => x.id)).toEqual(['paid', 'loan']);
		expect(stats[1]?.note).toBe(`${loan.name}, ${ADMIN.name}’s`);
	});

	it('MA-217 AC2: a pension and an account added today have one value, said where the line will be', () => {
		const pension = assetOf('pension_arun');
		const p = buildAssetSheet(boards(), 'pension_arun', 'GBP');
		expect([p.valueNote, p.sub, p.sections[0]?.kind]).toEqual([
			`valued ${dayLabel(pension.valued ?? '')}`,
			`Locked until 57 · valued ${dayLabel(pension.valued ?? '')}`,
			'single'
		]);
		// No member's birth year is on record, so the age is the scheme's.
		expect(section(p, 'stats')?.stats[0]).toMatchObject({ text: 'At 57', note: 'at the age the scheme sets' });
		const m = buildAssetSheet(boards(), 'monzo_savings', 'GBP');
		expect([m.over, m.valueNote, m.chips.map((c) => c.text)]).toEqual([
			`Savings account · UK · ${ADMIN.name}’s`,
			'as said in the chat today',
			['Liquid', 'Added today, 09:41']
		]);
		expect(buildAssetSheet(boards(), 'nowhere', 'GBP').missing).toBe(true);
	});

	it('MA-380 AC2: a pension says the year it unlocks when its holder’s birth year is on record', () => {
		// household-v5 holds no birth year; a household's own file may.
		const pension = assetOf('pension_arun');
		const owner = pension.owners[0]?.[0] ?? '';
		const born = 1980;
		const set = figuresWith((raw) => {
			raw.members = raw.members.map((m) => (m.id === owner ? { ...m, born } : m));
		});
		const p = buildAssetSheet(new StubHousehold({ figures: set }), pension.id, 'GBP');
		expect(section(p, 'stats')?.stats[0]).toMatchObject({
			text: `At ${String(pension.unlocks_at)}`,
			note: `in ${String(born + (pension.unlocks_at ?? 0))}, when ${nameOf(owner)} is ${String(pension.unlocks_at)}`
		});
	});

	it('MA-213 AC1: a rupee fund’s sheet in dollars or euros says its value in the head’s currency', () => {
		for (const [head, words] of [
			['USD', 'In dollars'],
			['EUR', 'In euros']
		] as const) {
			const stat = section(buildAssetSheet(boards(), 'ppfas', head), 'stats')?.stats.find((x) => x.id === 'head');
			expect([stat?.label, stat?.fig?.currency]).toEqual([words, head]);
		}
	});

	it('MA-217 AC2: a holding a close behind is valued at the close before and says so, in the days’ own words', () => {
		const s = buildAssetSheet(boards(), 'nasdaq', 'GBP', true);
		expect([amount(s.value), s.valueNote, s.line]).toEqual([
			'GBP 507',
			`at the ${dayLabel(BEHIND_DAY)} close`,
			'0.4983 shares in the ISA, valued at the last price MyPaisa has.'
		]);
		expect(s.chips.map((c) => c.text)).toEqual(['Liquid', 'Price a close behind']);
		expect(section(s, 'callout')?.title).toBe('Tuesday’s price has not arrived');
	});

	it('MA-217 AC3: a member who is not an admin is offered nothing to correct', () => {
		const s = buildAssetSheet(boards(MEMBER), 'sbi_fd', 'GBP');
		expect(s.admin).toBe(false);
		expect(s.valueEdit).toBeUndefined();
		expect(section(s, 'stats', 1)?.aside).toBe('as recorded');
		expect(section(s, 'stats', 1)?.stats.some((x) => x.edit)).toBe(false);
	});
});

describe('a correction in place', () => {
	const { correction } = SCENES;
	const seen = String(correction.from);

	it('MA-217 AC3: Home, Reading’s value corrected moves the list, the totals and the sheet', () => {
		const h = boards();
		correctRecord(h, { recordId: correction.record, field: correction.field, value: String(correction.to), seen }, at);
		const net = expectAt('after_correction').net_gbp;
		expect(totals(h, HOUSEHOLD).net).toBe(net);
		const s = buildAssetSheet(h, 'home', 'GBP');
		expect([amount(s.value), s.valueNote, s.sub]).toEqual([
			`GBP ${String(correction.to)}`,
			`your estimate, ${dayLabel(TODAY)}`,
			`Locked · your estimate, ${dayLabel(TODAY)}`
		]);
		expect([s.saved?.audit, s.saved?.follow]).toEqual([
			`Audit · Home, Reading · value ${money(correction.from, 'GBP')} → ${money(correction.to, 'GBP')}, your estimate · ${ADMIN.name} · ${dayLabel(TODAY)} 09:52 · in place`,
			`Net worth is now ${money(net, 'GBP')}, the engine’s figure.`
		]);
		expect(s.chips.map((c) => c.text)).toEqual(['Locked', 'Valuation check-in answered']);
		expect(section(s, 'stats')?.aside).toBe('after the correction');
		expect(section(s, 'events')?.rows[0]).toMatchObject({
			title: `Correction · ${dayLabel(TODAY)}, 09:52`,
			note: `${ADMIN.name}, in place · your estimate · was ${money(correction.from, 'GBP')}`
		});
		const list = buildAssets(h, HOUSEHOLD, 'GBP');
		expect(list.groups[0]?.rows.find((r) => r.id === 'home')?.chip?.text).toBe('Corrected today, 09:52');
		expect(amount(list.summary.hero.total)).toBe(`GBP ${String(expectAt('after_correction').own_gbp)}`);
	});

	it('MA-380 AC2: a member reads an admin’s correction of a property as that admin’s estimate', () => {
		const h = boards(MEMBER);
		const home = assetOf(correction.record);
		h.correctRecord(
			{ recordId: home.id, field: 'value', value: String(correction.to), was: seen, by: ADMIN.id, at },
			{ ...home, value: correction.to, valued: TODAY }
		);
		expect(buildAssetSheet(h, home.id, 'GBP').saved?.audit).toBe(
			`Audit · ${home.name} · value ${money(correction.from, 'GBP')} → ${money(correction.to, 'GBP')}, ${ADMIN.name}’s estimate · ${ADMIN.name} · ${dayLabel(TODAY)} 09:52 · in place`
		);
	});

	it('MA-217 AC3: a correction is refused for a value it cannot take, for a member, and when the record has moved', () => {
		const h = boards();
		expect(() => {
			correctRecord(h, { recordId: 'home', field: 'value', value: '428,000.50', seen }, at);
		}).toThrow('Type a whole amount above nothing: 35,000');
		correctRecord(h, { recordId: 'home', field: 'value', value: String(correction.to), seen }, at);
		expect(() => {
			correctRecord(h, { recordId: 'home', field: 'value', value: '430000', seen }, at);
		}).toThrow(
			`this figure changed at another door while you were typing. It was ${money(correction.from, 'GBP')} here and is ${money(correction.to, 'GBP')} now, corrected by ${ADMIN.name} on ${dayLabel(TODAY)} at 09:52. Check the new figure, then Save again if it is still wrong.`
		);
		expect(() => {
			correctRecord(boards(MEMBER), { recordId: 'home', field: 'value', value: '430000', seen }, at);
		}).toThrow('only an admin can correct a figure.');
	});

	it('MA-217 AC3: a rate, a date, a number of shares and a principal, each saved with what follows', () => {
		const h = boards();
		correctRecord(h, { recordId: 'sbi_fd', field: 'rate', value: '7.25', seen: '7.1' }, at);
		let s = buildAssetSheet(h, 'sbi_fd', 'GBP');
		expect(section(s, 'stats', 1)?.stats[1]?.text).toBe('7.25%');
		expect([s.saved?.audit, s.saved?.follow]).toEqual([
			`Audit · Fixed deposit · SBI · rate 7.1% → 7.25% · ${ADMIN.name} · ${dayLabel(TODAY)} 09:52 · in place`,
			'The maturity value and the value today follow, the engine’s figures.'
		]);
		// The maturity value follows the rate, in the record's growth too, which the sheet reads.
		const after = h.assets.find((a) => a.id === 'sbi_fd');
		expect(after?.growth?.at_maturity).toBe(after?.at_maturity);
		expect(section(s, 'stats')?.stats[0]?.fig?.amount).toBe(String(after?.at_maturity));
		expect(after?.at_maturity).toBeGreaterThan(assetOf('sbi_fd').growth?.at_maturity ?? Infinity);
		correctRecord(h, { recordId: 'sbi_fd', field: 'opened', value: '12 Mar 2026', seen: '2026-03-10' }, at);
		s = buildAssetSheet(h, 'sbi_fd', 'GBP');
		expect(
			section(s, 'stats', 1)
				?.stats.slice(2)
				.map((x) => [x.text, x.note])
		).toEqual([
			['12 Mar 2026', 'Thu 12 Mar 2026'],
			['3 years', 'to Mon 12 Mar 2029']
		]);
		correctRecord(h, { recordId: 'sbi_fd', field: 'principal', value: '5,50,000', seen: '500000' }, at);
		expect(section(buildAssetSheet(h, 'sbi_fd', 'GBP'), 'stats', 1)?.stats[0]?.fig?.amount).toBe('550000');
		correctRecord(h, { recordId: 'robotics', field: 'units', value: '25.0506', seen: '24.0506' }, at);
		s = buildAssetSheet(h, 'robotics', 'GBP');
		expect([section(s, 'stats')?.stats[0]?.text, amount(s.value)]).toEqual(['25.0506', 'GBP 317']);
		expect(s.saved?.audit).toContain(`units 24.0506 → 25.0506 · ${ADMIN.name}`);
		expect(s.saved?.follow).toBe('The value follows at the same price, the engine’s figure.');
		correctRecord(h, { recordId: 'hdfc', field: 'rate', value: '8.25', seen: '8.5' }, at);
		expect(h.debts.find((d) => d.id === 'hdfc')?.rate).toBe(0.0825);
	});
});
