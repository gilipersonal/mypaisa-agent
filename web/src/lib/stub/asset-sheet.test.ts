/** One asset's sheet on household-v5 (MA-217, MA-380): each figure is the record's own or the generators' (`./oracle.ts`);
 * the deposit's quarters are plain compounding, written as figures; the words are the board's. */
import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { PAYMENTS_LOCK, XIRR_LOCK, buildAssets } from './assets.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold, type GrowthFlow } from './household.ts';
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
	it('MA-217 AC2: Parag Parikh shows its value, its units, and its XIRR from its own dated flows, with the engine’s working', () => {
		const ppfas = assetOf('ppfas');
		const g = ppfas.growth;
		const s = buildAssetSheet(boards(), 'ppfas', 'GBP');
		expect([s.over, s.title, s.sub, amount(s.value)]).toEqual([
			`Mutual fund · India · ${nameOf(ppfas.owners[0]?.[0] ?? '')}’s`,
			'Parag Parikh Flexi Cap',
			'Direct Growth · MF folio · CAMS',
			`INR ${String(ppfas.value)}`
		]);
		// S15: the NAV at the close of the record's own figure day, the day its value is at.
		expect([s.line, s.secret]).toEqual([
			`6,437.512 units × ₹87.30, the NAV at the ${dayLabel(g?.to ?? '')} close.`,
			'6,437.512'
		]);
		// The figure day is the growth's end, a Friday in October, never the prices' close.
		expect(dayLabel(g?.to ?? '')).not.toBe(dayLabel(SCENES.clock.prices_as_of));
		// The XIRR is the chip's, not a stat: Paid in, Gain and the value in pounds, three columns.
		expect(section(s, 'stats')?.cols).toBe(3);
		expect(section(s, 'stats')?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])).toEqual([
			['Paid in', `INR ${String(ppfas.invested)}`, '46 SIPs since Jan 2023'],
			['Gain', `INR ${String(ppfas.value - (ppfas.invested ?? 0))}`, '▲ 22.2% on what went in'],
			['In pounds', 'GBP 5101', 'paid in £4,175']
		]);
		expect(s.chips.map((c) => c.text)).toEqual(['Liquid', 'SIP ₹10,000 on the 10th']);
		expect(s.sections.map((x) => x.kind)).toEqual(['chart', 'stats', 'events', 'details', 'files']);
		expect(section(s, 'files')).toMatchObject({ rows: [], aside: 'none yet' });
		// The working solves the record's own dated flows, its first SIP to the value's day, to the board's 10.7%.
		const x = s.xirr;
		expect([x?.method, x?.text, x?.tone]).toEqual(['xirr', 'XIRR 10.7% · From pay-ins', 'neutral']);
		const w = x?.working;
		expect([w?.title, w?.intro, w?.heads, w?.rows, w?.solve]).toEqual([
			'XIRR: how 10.7% a year is worked out',
			undefined,
			undefined,
			[],
			[]
		]);
		expect(w?.steps?.map((x) => x.title)).toEqual([
			'The formula',
			'Worked out on one payment',
			'The same for all 46, added up',
			'Why it is not the plain gain'
		]);
		// Every SIP is listed, none folded away, down to a total that is the record's own value.
		expect([w?.payments?.label, w?.payments?.rows.length]).toEqual(['Check it: all 46 payments', 46]);
		expect(w?.payments?.rows[0]).toMatchObject({ day: 'Tue 10 Jan 2023', span: '3 yr 9 mo' });
		expect([amount(w?.payments?.total.paid), amount(w?.payments?.total.worth)]).toEqual(['INR 460000', 'INR 561995']);
		// A rate from its flows has no offer and no lock: there is nothing to replace.
		expect([w?.offer, w?.lock]).toEqual([undefined, undefined]);
		// S11: the figure set's own rate is a cross-check, equal at one decimal; the sheet never reads it.
		expect(`${((g?.rate ?? 0) * 100).toFixed(1)}%`).toBe('10.7%');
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

	it('MA-444 AC1: the flat being built shows its valuation, dated, with its own note; nothing paid so far or still to pay', () => {
		const flat = assetOf('property_under_construction_1');
		const s = buildAssetSheet(boards(), flat.id, 'GBP');
		expect([s.over.split(' · ')[0], s.valueNote, s.line, amount(s.value)]).toEqual([
			'Flat being built',
			`valued ${dayLabel(flat.valued ?? '', true)}`,
			flat.value_note,
			`INR ${String(flat.value)}`
		]);
		expect(JSON.stringify(s)).not.toMatch(/[Pp]aid so far|[Ss]till to pay|by possession/);
		// No record holds the payment schedule yet, so neither door shows its stages or "N of M stages" (MA-217 Q1 c);
		// its Events (MA-445) hold only the valuation.
		expect(section(s, 'events')?.rows.map((r) => r.id)).toEqual(['valued']);
		expect(JSON.stringify(s)).not.toMatch(/\d+ of \d+|Payment schedule|Next stage/);
		expect(s.valueEdit).toBeUndefined();
		expect(s.xirr).toBeUndefined();
	});

	it('MA-445 item 2: the flat being built has an Events section after its stats and before its files', () => {
		const flat = assetOf('property_under_construction_1');
		const s = buildAssetSheet(boards(), flat.id, 'GBP');
		expect(s.sections.map((x) => x.kind)).toEqual(['single', 'stats', 'events', 'details', 'files']);
		const events = section(s, 'events');
		expect([events?.title, events?.aside]).toEqual(['Events', '1 event']);
		expect(events?.rows.map((r) => [r.id, r.icon, r.title, r.note, amount(r.fig)])).toEqual([
			[
				'valued',
				'house',
				`Valuation · ${dayLabel(flat.valued ?? '', true)}`,
				`${ADMIN.name}, in the chat`,
				`INR ${String(flat.value)}`
			]
		]);
	});

	it('MA-445 item 2: the flat being built builds its Events as a property does: check-in, valuation, purchase', () => {
		const flat = assetOf('property_under_construction_1');
		const set = figuresWith((raw) => {
			raw.assets = raw.assets.map((a) =>
				a.id === flat.id || a.id === 'property_1'
					? { ...a, valuation_due: '2100-01-04', bought: ['2019-07-01', 6500000] as const }
					: a
			);
		});
		const h = new StubHousehold({ figures: set });
		const rows = (id: string) => section(buildAssetSheet(h, id, 'GBP'), 'events')?.rows ?? [];
		expect(rows(flat.id).map((r) => r.id)).toEqual(['checkin', 'valued', 'bought']);
		expect(rows(flat.id).map((r) => [r.id, r.icon, r.title])).toEqual(
			rows('property_1').map((r) => [r.id, r.icon, r.title])
		);
		expect(rows(flat.id).at(-1)).toEqual(rows('property_1').at(-1));
		expect(rows(flat.id)[0]?.note).toBe(`Is ${money(flat.value, 'INR')} still about right? Not answered yet`);
	});

	it('MA-445 item 1: a property with one valuation today and no price shows one value, and no Bought or Gain on paper', () => {
		const set = figuresWith((raw) => {
			raw.assets = raw.assets.map((a) => {
				if (a.id !== 'property_1') return a;
				const { bought: _bought, ...bare } = a;
				return { ...bare, valued: TODAY };
			});
		});
		const s = buildAssetSheet(new StubHousehold({ figures: set }), 'property_1', 'INR');
		expect(s.sections.map((x) => x.kind)).toEqual(['single', 'stats', 'events', 'details']);
		expect(section(s, 'single')?.title).toBe('One value on record');
		expect(section(s, 'stats')?.stats.map((x) => x.id)).toEqual(['mortgage', 'equity', 'half', 'valued']);
		expect(section(s, 'events')?.rows.map((r) => r.id)).toEqual(['valued']);
		expect(JSON.stringify(s)).not.toMatch(/Bought|Gain on paper/);
	});

	it('MA-445 item 1: household-v5’s undated flats with no price show one value; Home and Pune keep their charts', () => {
		for (const id of ['property_1', 'property_2']) {
			const s = buildAssetSheet(boards(), id, 'INR');
			expect(s.sections.map((x) => x.kind)).toEqual(['single', 'stats', 'events', 'details']);
			expect(section(s, 'stats')?.stats.some((x) => x.id === 'bought' || x.id === 'gain')).toBe(false);
		}
		for (const id of ['home', 'pune']) expect(buildAssetSheet(boards(), id, 'GBP').sections[0]?.kind).toBe('chart');
	});

	it('MA-445 item 1: a purchase and a valuation on one day are one point; the price and its gain stay', () => {
		const home = assetOf('home');
		const set = figuresWith((raw) => {
			raw.assets = raw.assets.map((a) => (a.id === 'home' ? { ...a, valued: home.bought?.[0] ?? '' } : a));
		});
		const s = buildAssetSheet(new StubHousehold({ figures: set }), 'home', 'GBP');
		expect(s.sections[0]?.kind).toBe('single');
		expect(
			section(s, 'stats')
				?.stats.slice(0, 2)
				.map((x) => x.id)
		).toEqual(['bought', 'gain']);
	});

	it('MA-444 AC2: its chips are Being built, its handover and An estimate, with no Locked; its sub names the handover', () => {
		const flat = assetOf('property_under_construction_1');
		const s = buildAssetSheet(boards(), flat.id, 'GBP');
		expect(s.chips.map((c) => [c.icon, c.text])).toEqual([
			['construction', 'Being built'],
			['key-round', `Handover ${flat.expected_possession ?? ''}`],
			['circle-question-mark', 'An estimate']
		]);
		expect(s.sub).toBe(`Being built · handover ${flat.expected_possession ?? ''}`);
	});

	it('MA-444 AC2: with no handover and no estimate on the record, only Being built is a chip and the sub is plain', () => {
		const flat = assetOf('property_under_construction_1');
		const set = figuresWith((raw) => {
			raw.assets = raw.assets.map((a) => {
				if (a.id !== flat.id) return a;
				const { expected_possession: _when, at_completion: _price, ...bare } = a;
				return { ...bare, estimate: false };
			});
		});
		const s = buildAssetSheet(new StubHousehold({ figures: set }), flat.id, 'GBP');
		expect(s.chips.map((c) => c.text)).toEqual(['Being built']);
		expect(s.sub).toBe('Being built');
		const ids = section(s, 'stats')?.stats.map((x) => x.id);
		expect(ids).not.toContain('handover');
		expect(ids).not.toContain('price');
		expect(section(s, 'stats')?.stats.find((x) => x.id === 'valued')?.note).toBe('the one valuation on record');
	});

	it('MA-444 AC3: one block, The flat: the loan, the equity, each third of the valuation, last valued, handover, at completion', () => {
		const flat = assetOf('property_under_construction_1');
		const loan = V5.debts.find((d) => d.linked === flat.id);
		const s = buildAssetSheet(boards(), flat.id, 'GBP');
		const names = V5.members.map((m) => `${m.name}’s`);
		const admin = V5.members.find((m) => m.admin)?.name ?? '';
		expect(s.sections.filter((x) => x.kind === 'stats')).toHaveLength(1);
		const block = section(s, 'stats');
		expect([block?.title, block?.aside]).toEqual(['The flat', 'as recorded']);
		expect(block?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])).toEqual([
			[
				'Loan on it',
				`INR ${String(loan?.balance)}`,
				`${loan?.name.split(' · ')[1]?.replace(/ \(.+\)$/, '') ?? ''}, ${admin}’s · drawn of ${money(loan?.sanctioned ?? 0, 'INR')} sanctioned`
			],
			['Equity', `INR ${String(Math.round(flat.value - (loan?.balance ?? 0)))}`, 'the valuation less the loan'],
			[
				'Each third',
				`INR ${String(Math.round(flat.value / 3))}`,
				`of the valuation: ${names[0] ?? ''}, ${names[1] ?? ''} and ${names[2] ?? ''}`
			],
			['Last valued', dayLabel(flat.valued ?? ''), `${admin}’s estimate`],
			['Handover', flat.expected_possession, 'expected'],
			['At completion', `INR ${String(flat.at_completion)}`, 'the price with its charges; not its value']
		]);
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

	it('MA-444 AC2: a handover written as a month reads as the month, and the Handover fact says how far off it is', () => {
		const flat = assetOf('property_under_construction_1');
		const [y = 0, m = 0] = TODAY.split('-').map(Number);
		/** The month `n` months after today's, written as the record writes it: "2029-06". */
		const monthOn = (n: number) => {
			const at = y * 12 + (m - 1) + n;
			return `${String(Math.floor(at / 12))}-${String((at % 12) + 1).padStart(2, '0')}`;
		};
		const sheetWith = (when: string) =>
			buildAssetSheet(
				new StubHousehold({
					figures: figuresWith((raw) => {
						raw.assets = raw.assets.map((a) => (a.id === flat.id ? { ...a, expected_possession: when } : a));
					})
				}),
				flat.id,
				'GBP'
			);
		const handover = (when: string) => section(sheetWith(when), 'stats')?.stats.find((x) => x.id === 'handover');
		const thirty = monthOn(30);
		const name = new Date(Date.UTC(2000, Number(thirty.slice(5)) - 1, 1)).toLocaleString('en-GB', {
			month: 'long',
			timeZone: 'UTC'
		});
		const s = sheetWith(thirty);
		expect(s.chips[1]?.text).toBe(`Handover ${name} ${thirty.slice(0, 4)}`);
		expect(s.sub).toBe(`Being built · handover ${name} ${thirty.slice(0, 4)}`);
		expect([handover(thirty)?.text, handover(thirty)?.note]).toEqual([
			`${name} ${thirty.slice(0, 4)}`,
			'expected, in about 2½ years'
		]);
		// Months under a year; a year to the nearest half, a half rounded up; a month here or gone is plain "expected".
		expect(handover(monthOn(1))?.note).toBe('expected, in about 1 month');
		expect(handover(monthOn(7))?.note).toBe('expected, in about 7 months');
		expect(handover(monthOn(12))?.note).toBe('expected, in about 1 year');
		expect(handover(monthOn(14))?.note).toBe('expected, in about 1 year');
		expect(handover(monthOn(15))?.note).toBe('expected, in about 1½ years');
		expect(handover(monthOn(0))?.note).toBe('expected');
		expect(handover(monthOn(-3))?.note).toBe('expected');
		// Any other text stays as the record writes it.
		expect([handover('2029')?.text, handover('2029')?.note]).toEqual(['2029', 'expected']);
	});

	it('MA-444 AC2: the Assets list row of a flat being built reads Being built and its handover, in every view', () => {
		const flat = assetOf('property_under_construction_1');
		for (const view of [HOUSEHOLD, ...V5.members.map((x) => x.id)]) {
			const row = buildAssets(boards(), view, 'GBP')
				.groups.flatMap((g) => g.rows)
				.find((r) => r.id === flat.id);
			expect(row?.note).toBe(`Being built · handover ${flat.expected_possession ?? ''}`);
		}
	});

	it('MA-444 AC3: a valuation due on the flat is said on Last valued; a note with no full stop gets one as the line', () => {
		const flat = assetOf('property_under_construction_1');
		const sheetWith = (due: string) =>
			buildAssetSheet(
				new StubHousehold({
					figures: figuresWith((raw) => {
						raw.assets = raw.assets.map((a) =>
							a.id === flat.id ? { ...a, valuation_due: due, value_note: 'a valuation' } : a
						);
					})
				}),
				flat.id,
				'GBP'
			);
		const valued = (due: string) => section(sheetWith(due), 'stats')?.stats.find((x) => x.id === 'valued')?.note;
		expect(valued('2000-01-03')).toBe(`overdue since ${dayLabel('2000-01-03')}`);
		expect(valued('2100-01-04')).toBe(`due again ${dayLabel('2100-01-04')}`);
		expect(sheetWith('2100-01-04').line).toBe('a valuation.');
	});

	it('MA-444 AC3: a flat being built with no price on record, one owner and an unsanctioned loan says so', () => {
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
		expect(stats.map((x) => x.id)).toEqual(['loan', 'equity', 'valued', 'handover']);
		// The lender alone, as the property sheet names its mortgage's: "SBI, Akash’s".
		expect(stats[0]?.note).toBe(`${loan.name.split(' · ')[1]?.replace(/ \(.+\)$/, '') ?? ''}, ${ADMIN.name}’s`);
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
		const missing = buildAssetSheet(boards(), 'nowhere', 'GBP');
		// Q3: the missing sheet says no "Illustrative figures" either.
		expect([missing.missing, missing.title, missing.sub, missing.xirr]).toEqual([true, 'Not found', '', undefined]);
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
			correctRecord(h, { recordId: 'home', field: 'value', value: '428,000.505', seen }, at);
		}).toThrow('Type an amount above nothing, with up to two decimals: 512.37');
		// a record's amounts take their pence (MA-459)
		const pence = boards();
		correctRecord(pence, { recordId: 'home', field: 'value', value: '428,000.50', seen }, at);
		expect(pence.recordCorrections.at(-1)?.value).toBe('428000.5');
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

/** A row of the working as the popover shows it: its label, its amount with its sign, and its years. */
const workingRows = (s: RecordSheet) =>
	s.xirr?.working.rows.map((r) => [r.label, r.fig ? `${r.fig.pre ?? ''}${amount(r.fig) ?? ''}` : r.text, r.years]);
const PAY_INS =
	'Opens the chat: a statement, screenshots, or the payments with their dates. Each comes back as a card to confirm.';
const STATEMENT = 'Opens the chat: an earlier statement with its date. It comes back as a card to confirm.';

describe('2c on one asset: the method chip and the working it opens', () => {
	it('MA-217 AC4: Mutual funds · Akash at the default, its working, and an admin’s offer to give the past pay-ins', () => {
		const s = buildAssetSheet(boards(), 'mutual_fund_1', 'GBP');
		expect([s.over, amount(s.value), amount(s.alt)]).toEqual([
			`Mutual fund · India · ${ADMIN.name}’s`,
			'INR 636274',
			'GBP 5775'
		]);
		expect(s.chips.map((c) => c.text)).toEqual(['Liquid']);
		expect(s.xirr).toEqual({
			method: 'default',
			text: 'XIRR 6% · Default',
			tone: 'pause',
			working: {
				title: 'XIRR: 6% is assumed, not worked out',
				lead: [
					{ text: 'Nothing on record says ' },
					{ text: 'when', strong: true },
					{
						text: ' the money went in, so there is no rate to find. MyPaisa uses the household’s default of '
					},
					{ text: '6% a year', strong: true },
					{ text: ' until it does.' }
				],
				steps: [
					expect.objectContaining({ title: 'What went in' }),
					{
						title: 'How long each rupee was in',
						text: [{ text: 'Not on record. This is what is missing.' }],
						missing: true
					},
					{
						title: 'What it is worth',
						text: [
							{ fig: { amount: '636274', currency: 'INR' }, strong: true },
							{ text: expect.stringMatching(/^ on \w{3} \d+ \w{3} 2026\.$/) as string }
						]
					}
				],
				rows: [],
				solve: [],
				offer: {
					label: 'Give MyPaisa the past payments',
					note: PAY_INS,
					ask: 'Give the past payments for Mutual funds · Akash'
				}
			}
		});
		// The board's sheet: one value, the record (no "XIRR Not yet"), and no files yet.
		expect(s.sections.map((x) => x.kind)).toEqual(['single', 'stats', 'details', 'files']);
		expect(section(s, 'stats')?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])).toEqual([
			['Value', 'INR 636274', 'the newest consolidated statement'],
			['Whose', `${ADMIN.name}’s`, 'all of it']
		]);
	});

	it('MA-217 AC4: a member who is not an admin reads the same working, with the lock line and no offer', () => {
		const s = buildAssetSheet(boards(MEMBER), 'mutual_fund_1', 'GBP');
		expect([s.xirr?.text, s.xirr?.working.offer, s.xirr?.working.lock]).toEqual([
			'XIRR 6% · Default',
			undefined,
			'Only an admin adds payments. Ask one of them in the chat.'
		]);
		expect(PAYMENTS_LOCK).toBe(s.xirr?.working.lock);
		const nps = buildAssetSheet(boards(MEMBER), 'nps_1', 'GBP');
		expect([nps.xirr?.working.offer, nps.xirr?.working.lock]).toEqual([undefined, XIRR_LOCK]);
	});

	it('MA-217 AC3: Akash’s Workplace pension · Aviva, XIRR over its two dated valuations, the board’s 18.8%', () => {
		const s = buildAssetSheet(boards(), 'workplace_pension_1', 'GBP');
		expect([s.over, s.valueNote, s.chips.map((c) => c.text)]).toEqual([
			`Workplace pension · UK · ${ADMIN.name}’s`,
			'valued Wed 2 Sep',
			['Locked until 57']
		]);
		expect([s.xirr?.method, s.xirr?.text, s.xirr?.tone]).toEqual([
			'valuation_xirr',
			'XIRR 18.8% · From valuations',
			'neutral'
		]);
		const w = s.xirr?.working;
		expect([w?.title, w?.intro, w?.heads]).toEqual([
			'XIRR 18.8% a year, from valuations',
			'Each dated valuation, the first as money in and the newest as money out. The engine finds the yearly rate that makes them meet.',
			['Date and valuation', 'Amount', 'Years']
		]);
		expect(workingRows(s)).toEqual([
			['Mon 6 Jan 2025 · an earlier statement', '−GBP 48440', '0.00'],
			['Wed 2 Sep 2026 · the newest statement', '+GBP 64396', '1.65'],
			['No date · a figure from an old sheet', 'GBP 38752', 'left out']
		]);
		expect(w?.solve).toEqual([
			'solve  Σ flow ÷ (1 + r)^years = 0',
			'newton 8% → 17.515% → 18.771% → 18.789%',
			'check  at r = 18.789% the 2 valuations net to £0',
			'shown  18.8% a year'
		]);
		expect(w?.note).toBe(
			'Whatever was paid in between the two valuations counts as growth here, so this is the pension’s growth with its contributions in it. Years count 365.25 days; Claude only puts it into words.'
		);
		expect([w?.offer, w?.lock]).toEqual([undefined, undefined]);
		// The chart joins the two valuations at the rate, a dot at each, on the board's scale.
		const chart = section(s, 'chart')?.chart;
		expect(chart?.legend).toEqual([{ key: 'line', text: 'The two dated valuations, joined at 18.8% a year' }]);
		expect(chart?.ys.map((t) => t.label)).toEqual(['£40k', '£60k']);
		expect(chart?.xs.map((t) => t.label)).toEqual(['Jan 2025', '2026', 'Sep 2026']);
		expect(chart?.dots.map((d) => [d.x, amount(d.amount)])).toEqual([
			[0, 'GBP 48440'],
			[1, 'GBP 64396']
		]);
		const [startAt, endAt] = [chart?.value[0], chart?.value.at(-1)];
		expect([startAt?.[1], endAt?.[1]]).toEqual([chart?.dots[0]?.y, chart?.dots[1]?.y]);
		expect(chart?.aria).toBe('The two dated valuations from Mon 6 Jan 2025 to Wed 2 Sep 2026, joined at 18.8% a year');
		const stats = section(s, 'stats');
		expect(stats?.stats.map((x) => [x.label, x.text, x.note])).toEqual([
			['Unlocks', 'At 57', 'at the age the scheme sets'],
			['Last valued', 'Wed 2 Sep', 'the newer of 2 dated valuations'],
			['Whose', `${ADMIN.name}’s`, 'all of it']
		]);
		expect(stats?.note).toBe('A pension counts as locked until the age it unlocks.');
		const events = section(s, 'events');
		expect([events?.aside, events?.rows.map((r) => [r.title, r.note, amount(r.fig)])]).toEqual([
			'3 on record',
			[
				['Valuation · Wed 2 Sep 2026', 'the newest statement', 'GBP 64396'],
				['Valuation · Mon 6 Jan 2025', 'an earlier statement', 'GBP 48440'],
				['A figure with no date', 'a figure from an old sheet; XIRR leaves it out', 'GBP 38752']
			]
		]);
		// In rupees each valuation has its rupees beside it.
		expect(amount(section(buildAssetSheet(boards(), 'workplace_pension_1', 'INR'), 'events')?.rows[0]?.sub)).toBe(
			`INR ${String(Math.round(64396 * SCENES.clock.gbp_inr))}`
		);
	});

	it('MA-217 AC3: NPS · Mashu with one dated valuation is at the default, in the pension’s words (S16, the addendum)', () => {
		const s = buildAssetSheet(boards(), 'nps_1', 'GBP');
		expect(s.xirr).toEqual({
			method: 'default',
			text: 'XIRR 6% · Default',
			tone: 'pause',
			working: {
				title: 'XIRR 6% a year, the default',
				intro:
					'No second dated valuation is on record, so this uses the household’s default growth of 6% a year. Send an earlier statement with its date and the real XIRR replaces it.',
				rows: [],
				solve: [
					'rule   2 or more dated valuations → XIRR',
					'found  1, Thu 8 Oct 2026',
					'shown  6% a year, the default'
				],
				offer: {
					label: 'Send MyPaisa an earlier statement',
					note: STATEMENT,
					ask: 'Send an earlier statement for NPS · Mashu'
				}
			}
		});
		expect(s.sections[0]?.kind).toBe('single');
		expect(section(s, 'stats')?.stats[1]).toMatchObject({ text: 'Thu 8 Oct', note: 'the one valuation on record' });
		const events = section(s, 'events');
		expect([events?.aside, events?.rows.map((r) => [r.title, r.note, amount(r.fig), amount(r.sub)])]).toEqual([
			'1 event',
			[['Valuation · Thu 8 Oct 2026', 'the value on record', 'INR 482679', 'GBP 4381']]
		]);
		// No pension says "no return is shown" any more (§12).
		for (const id of ['nps_1', 'pension_arun', 'sipp_asha', 'workplace_pension_2', 'workplace_pension_1'])
			expect(JSON.stringify(buildAssetSheet(boards(), id, 'GBP'))).not.toContain('no return is shown');
	});

	it('MA-217 AC3: the SIPP and the PPF take the default as funds do, the PPF beside its credited 7.1% (the addendum)', () => {
		const sipp = buildAssetSheet(boards(), 'sipp_asha', 'GBP');
		expect([
			sipp.xirr?.text,
			sipp.xirr?.working.title === 'XIRR: 6% is assumed, not worked out',
			sipp.xirr?.working.offer?.label
		]).toEqual(['XIRR 6% · Default', true, 'Give MyPaisa the past payments']);
		const ppf = buildAssetSheet(boards(), 'ppf', 'GBP');
		expect([ppf.xirr?.text, section(ppf, 'stats')?.stats[0]?.text]).toEqual(['XIRR 6% · Default', '7.1%']);
		// A deposit, a property and cash take no XIRR (Q4 a): no chip.
		for (const id of ['sbi_fd', 'home', 'pot', 'property_under_construction_1'])
			expect(buildAssetSheet(boards(), id, 'GBP').xirr).toBeUndefined();
		// No sheet says "XIRR Not yet" any more.
		const h = boards();
		for (const a of h.assets) expect(JSON.stringify(buildAssetSheet(h, a.id, 'GBP'))).not.toContain('Not yet');
	});

	it('MA-217 AC3: three dated valuations: the first and the newest are solved, the one between shows in Events (Q4 b)', () => {
		const set = figuresWith((raw) => {
			const wp = raw.assets.find((a) => a.id === 'workplace_pension_1');
			if (wp)
				wp.earlier_values = [
					...(wp.earlier_values ?? []),
					{ what: 'a mid-year statement', value: 55000, as_of: '2025-09-30' }
				];
		});
		const s = buildAssetSheet(new StubHousehold({ figures: set }), 'workplace_pension_1', 'GBP');
		expect(workingRows(s)?.map((r) => r[0])).toEqual([
			'Mon 6 Jan 2025 · an earlier statement',
			'Wed 2 Sep 2026 · the newest statement',
			'No date · a figure from an old sheet'
		]);
		expect(s.xirr?.text).toBe('XIRR 18.8% · From valuations');
		expect(section(s, 'stats')?.stats[1]?.note).toBe('the newest of 3 dated valuations');
		expect(section(s, 'events')?.rows.map((r) => r.title)).toEqual([
			'Valuation · Wed 2 Sep 2026',
			'Valuation · Tue 30 Sep 2025',
			'Valuation · Mon 6 Jan 2025',
			'A figure with no date'
		]);
		const chart = section(s, 'chart')?.chart;
		expect([chart?.legend[0]?.text, chart?.dots.length]).toEqual([
			'The three dated valuations, joined at 18.8% a year',
			3
		]);
	});

	it('MA-217 AC3: an XIRR the records cannot give: its chip and working say why, with the default’s offer (Q4 c)', () => {
		const made = (id: string, flows: readonly GrowthFlow[], value: number, to: string) =>
			figuresWith((raw) => {
				raw.assets.push({
					id,
					kind: 'share',
					name: 'IPO allotment · Zerodha',
					country: 'IN',
					ccy: 'INR',
					owners: [[ADMIN.id, 100]],
					value,
					liquidity: 'liquid',
					growth: { method: 'xirr', rate: null, to, flows }
				});
			});
		const ipo = buildAssetSheet(
			new StubHousehold({ figures: made('ipo', [['2026-11-16', 140000, 1000]], 196000, '2026-12-01') }),
			'ipo',
			'GBP'
		);
		expect(ipo.xirr).toEqual({
			method: 'xirr',
			text: 'XIRR · Not worked out',
			tone: 'pause',
			working: {
				title: 'XIRR not worked out',
				intro: 'The dated flows on record do not meet at one yearly rate between −99% and 1,000%, so no XIRR is shown.',
				rows: [],
				solve: [],
				offer: {
					label: 'Give MyPaisa the past payments',
					note: PAY_INS,
					ask: 'Give the past payments for IPO allotment · Zerodha'
				}
			}
		});
		const out = new StubHousehold({ figures: made('out', [['2025-01-01', -1000]], 5000, '2026-01-01'), me: MEMBER });
		const one = buildAssetSheet(out, 'out', 'GBP').xirr?.working;
		expect([one?.intro, one?.offer, one?.lock]).toEqual([
			'The flows on record all go one way, so no XIRR can be worked out.',
			undefined,
			PAYMENTS_LOCK
		]);
	});

	it('MA-217 AC4: the working’s words follow the record’s currency and its SIP’s day (S19)', () => {
		const set = figuresWith((raw) => {
			const ppfas = raw.assets.find((a) => a.id === 'ppfas');
			if (!ppfas?.growth?.flows) return;
			ppfas.ccy = 'GBP';
			ppfas.country = 'UK';
			ppfas.sip = [10000, 2];
			ppfas.growth.flows = ppfas.growth.flows.map((f) =>
				Array.isArray(f) ? [`${String(f[0]).slice(0, 8)}02`, f[1]] : f
			);
		});
		const s = buildAssetSheet(new StubHousehold({ figures: set }), 'ppfas', 'GBP');
		expect(s.chips[1]?.text).toBe('SIP £10,000 on the 2nd');
		expect(s.xirr?.working.steps?.[1]?.examples?.[0]?.paid).toEqual({ amount: '10000', currency: 'GBP' });
		expect(s.xirr?.working.payments?.rows[1]?.paid).toEqual({ amount: '10000', currency: 'GBP' });
	});

	it('MA-217 AC2: a holding reads its own units and price first, as the records store them (Q1 a)', () => {
		const s = buildAssetSheet(boards(), 'balanced', 'GBP');
		expect(s.line).toBe(`1234.518 units × £18.57, the NAV at the ${dayLabel(SCENES.clock.prices_as_of)} close.`);
		const set = figuresWith((raw) => {
			const b = raw.assets.find((a) => a.id === 'balanced');
			if (b) Object.assign(b, { units: 1000, price: 20 });
		});
		const own = buildAssetSheet(new StubHousehold({ figures: set }), 'balanced', 'GBP');
		expect(own.line).toBe(`1000 units × £20.00, the NAV at the ${dayLabel(SCENES.clock.prices_as_of)} close.`);
	});
});
