import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildAssets } from './assets.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { StubHousehold } from './household.ts';
import { correctRecord } from './record-correct.ts';
import { monzoSavings } from './records.ts';
import { HOUSEHOLD, totals } from './sums.ts';

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K, n = 0) =>
	s.sections.filter((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind)[n];
const at = new Date(2026, 9, 26, 9, 52);

function boards(me?: string): StubHousehold {
	const h = new StubHousehold(me ? { me } : {});
	h.add(monzoSavings('5000', 'arun'), new Date(2026, 9, 26, 9, 41), 'confirmed in the chat');
	return h;
}

describe('one asset’s sheet', () => {
	it('MA-217 AC2: Parag Parikh shows its value, its units, and XIRR 10.7% with the engine’s working', () => {
		const s = buildAssetSheet(boards(), 'ppfas', 'GBP');
		expect([s.over, s.title, s.sub, amount(s.value), amount(s.alt)]).toEqual([
			'Mutual fund · India · Asha’s',
			'Parag Parikh Flexi Cap',
			'Direct Growth · MF folio · CAMS',
			'INR 561995',
			'GBP 4996'
		]);
		expect([s.line, s.secret]).toEqual(['6,437.512 units × ₹87.30, the NAV at the Fri 23 Oct close.', '6,437.512']);
		expect(s.chips.map((c) => [c.text, c.hidden])).toEqual([
			['Liquid', undefined],
			['SIP ₹10,000 on the 10th', 'SIP on the 10th']
		]);
		expect(section(s, 'stats')?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])).toEqual([
			['Paid in', 'INR 460000', '46 SIPs since Jan 2023'],
			['Gain', 'INR 101995', '▲ 22.2% on what went in'],
			['XIRR', '10.7%', 'a year, the engine’s'],
			['In pounds', 'GBP 4996', 'paid in £4,089']
		]);
		const w = section(s, 'working')?.working;
		expect(w?.rows.map((r) => [r.label, amount(r.fig), r.years])).toEqual([
			['Tue 10 Jan 2023 · SIP', 'INR 10000', '0.00'],
			['Fri 10 Feb 2023 · SIP', 'INR 10000', '0.08'],
			['42 more SIPs, one on each 10th', 'INR 420000', '…'],
			['Thu 10 Sep 2026 · SIP', 'INR 10000', '3.67'],
			['Sat 10 Oct 2026 · SIP', 'INR 10000', '3.75'],
			['Fri 23 Oct 2026 · value at the close', 'INR 561995', '3.78']
		]);
		expect(w?.solve).toEqual([
			'solve  Σ flow ÷ (1 + r)^years = 0',
			'newton 8% → 10.501% → 10.686% → 10.687%',
			'check  at r = 10.687% the 47 flows net to ₹0',
			'shown  10.7% a year'
		]);
		expect(section(s, 'events')?.rows.map((r) => [r.title, r.note])).toEqual([
			['Next: Tue 10 Nov', 'MyPaisa asks an admin whether it went through'],
			['SIP · Sat 10 Oct 2026', 'went through, Arun said so'],
			['SIP · Thu 10 Sep 2026', 'went through'],
			['First SIP · Tue 10 Jan 2023', '46 in all, ₹10,000 each']
		]);
		expect(section(s, 'files')?.rows).toEqual([
			{ name: 'CAMS statement, Sep 2026.pdf', note: 'PDF · the folio’s units and NAV' }
		]);
	});

	it('MA-217 AC2: the SBI deposit, compounded each quarter to ₹6,17,538, its principal, rate and day open to correct', () => {
		const s = buildAssetSheet(boards(), 'sbi_fd', 'GBP');
		expect(s.line).toBe(
			'₹5,00,000 at 7.1%, compounded each quarter since Tue 10 Mar 2026. Interest was last added on Thu 10 Sep.'
		);
		expect(s.chips.map((c) => c.text)).toEqual(['Locked until Sat 10 Mar 2029']);
		expect(section(s, 'stats')?.stats.map((x) => [amount(x.fig) ?? x.text, x.note])).toEqual([
			['INR 617538', '£5,489 at today’s rate'],
			['INR 117538', 'on ₹5,00,000'],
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
		expect(section(s, 'events')?.rows.map((r) => [r.title, r.note, amount(r.fig), amount(r.sub)])).toEqual([
			['Interest added · Thu 10 Sep 2026', 'second quarter', 'INR 9033', 'INR 517908'],
			['Interest added · Wed 10 Jun 2026', 'first quarter', 'INR 8875', 'INR 508875'],
			['Opened · Tue 10 Mar 2026', 'for 3 years at 7.1%', 'INR 500000', undefined]
		]);
		expect(section(s, 'events')?.foot).toBe('Next interest: Thu 10 Dec 2026.');
	});

	it('MA-217 AC2: Home, Reading, its valuations, its share of the mortgage and its open check-in', () => {
		const s = buildAssetSheet(boards(), 'home', 'GBP');
		expect([s.over, s.valueNote, s.sub, s.valueEdit?.label]).toEqual([
			'Property · UK · Arun and Asha, half each',
			'valued Thu 30 Apr',
			'Locked · valued Thu 30 Apr',
			'Value of Home, Reading'
		]);
		expect(section(s, 'stats')?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note])).toEqual([
			['Bought', 'GBP 330000', 'Fri 18 Jun 2021'],
			['Gain on paper', 'GBP 85000', '▲ 25.8% on the price'],
			['Mortgage on it', 'GBP 224353', 'Nationwide, joint'],
			['Equity', 'GBP 190647', 'value less the mortgage'],
			['Each half', 'GBP 207500', 'Arun’s and Asha’s'],
			['Last valued', 'Thu 30 Apr', 'due again Fri 30 Oct']
		]);
		expect(section(s, 'events')?.rows.map((r) => [r.title, r.note, r.text ?? amount(r.fig)])).toEqual([
			['Check-in · Mon 26 Oct, 09:00', 'Is £415,000 still about right? Not answered yet', 'open'],
			['Valuation · Thu 30 Apr 2026', 'Arun, in the chat', 'GBP 415000'],
			['Bought · Fri 18 Jun 2021', 'Arun and Asha, half each', 'GBP 330000']
		]);
	});

	it('MA-217 AC2: a pension and an account added today have one value, said where the line will be', () => {
		const p = buildAssetSheet(boards(), 'pension_arun', 'GBP');
		expect([p.valueNote, p.sub, p.sections[0]?.kind]).toEqual([
			'valued Wed 30 Sep',
			'Locked until 57 · valued Wed 30 Sep',
			'single'
		]);
		expect(section(p, 'stats')?.stats[0]).toMatchObject({ text: 'At 57', note: 'in 2048, when Arun is 57' });
		const m = buildAssetSheet(boards(), 'monzo_savings', 'GBP');
		expect([m.over, m.valueNote, m.chips.map((c) => c.text)]).toEqual([
			'Savings account · UK · Arun’s',
			'as said in the chat today',
			['Liquid', 'Added today, 09:41']
		]);
		expect(section(m, 'files')?.empty).toBe(
			'No files yet. A statement sent in the chat is kept with this record, and opens from here.'
		);
		expect(buildAssetSheet(boards(), 'nowhere', 'GBP').missing).toBe(true);
	});

	it('MA-217 AC2: a holding a close behind is valued at Thursday’s close and says so', () => {
		const s = buildAssetSheet(boards(), 'nasdaq', 'GBP', true);
		expect([amount(s.value), s.valueNote, s.line]).toEqual([
			'GBP 507',
			'at the Thu 22 Oct close',
			'0.4983 shares in the ISA, valued at the last price MyPaisa has.'
		]);
		expect(s.chips.map((c) => c.text)).toEqual(['Liquid', 'Price a close behind']);
		expect(section(s, 'callout')?.title).toBe('Friday’s price has not arrived');
	});

	it('MA-217 AC3: a member who is not an admin is offered nothing to correct', () => {
		const s = buildAssetSheet(boards('asha'), 'sbi_fd', 'GBP');
		expect(s.admin).toBe(false);
		expect(s.valueEdit).toBeUndefined();
		expect(section(s, 'stats', 1)?.aside).toBe('as recorded');
		expect(section(s, 'stats', 1)?.stats.some((x) => x.edit)).toBe(false);
	});
});

describe('a correction in place', () => {
	it('MA-217 AC3: Home, Reading’s value corrected to £428,000 moves the list, the totals and the sheet', () => {
		const h = boards();
		correctRecord(h, { recordId: 'home', field: 'value', value: '428,000', seen: '415000' }, at);
		expect(totals(h, HOUSEHOLD).net).toBe(457951);
		const s = buildAssetSheet(h, 'home', 'GBP');
		expect([amount(s.value), s.valueNote, s.sub]).toEqual([
			'GBP 428000',
			'your estimate, Mon 26 Oct',
			'Locked · your estimate, Mon 26 Oct'
		]);
		expect([s.saved?.audit, s.saved?.follow]).toEqual([
			'Audit · Home, Reading · value £415,000 → £428,000, your estimate · Arun · Mon 26 Oct 09:52 · in place',
			'Net worth is now £457,951, the engine’s figure.'
		]);
		expect(s.chips.map((c) => c.text)).toEqual(['Locked', 'Valuation check-in answered']);
		expect(section(s, 'stats')?.aside).toBe('after the correction');
		expect(section(s, 'stats')?.stats.map((x) => amount(x.fig) ?? x.text)).toEqual([
			'GBP 330000',
			'GBP 98000',
			'GBP 224353',
			'GBP 203647',
			'GBP 214000',
			'Mon 26 Oct'
		]);
		expect(section(s, 'events')?.rows.map((r) => [r.title, r.note, r.text ?? amount(r.fig)])).toEqual([
			['Correction · Mon 26 Oct, 09:52', 'Arun, in place · your estimate · was £415,000', 'GBP 428000'],
			['Check-in · Mon 26 Oct, 09:00', 'Is £415,000 still about right? Answered by the correction', 'answered'],
			['Valuation · Thu 30 Apr 2026', 'Arun, in the chat', 'GBP 415000'],
			['Bought · Fri 18 Jun 2021', 'Arun and Asha, half each', 'GBP 330000']
		]);
		const list = buildAssets(h, HOUSEHOLD, 'GBP');
		expect([list.groups[0]?.label, amount(list.groups[0]?.total), list.groups[0]?.rows[0]?.chip?.text]).toEqual([
			'Property · 2',
			'GBP 525778',
			'Corrected today, 09:52'
		]);
	});

	it('MA-217 AC3: a correction is refused for a value it cannot take, for a member, and when the record has moved', () => {
		const h = boards();
		expect(() => {
			correctRecord(h, { recordId: 'home', field: 'value', value: '428,000.50', seen: '415000' }, at);
		}).toThrow('Type a whole amount above nothing: 35,000');
		correctRecord(h, { recordId: 'home', field: 'value', value: '428000', seen: '415000' }, at);
		expect(() => {
			correctRecord(h, { recordId: 'home', field: 'value', value: '430000', seen: '415000' }, at);
		}).toThrow(
			'this figure changed at another door while you were typing. It was £415,000 here and is £428,000 now, corrected by Arun on Mon 26 Oct at 09:52. Check the new figure, then Save again if it is still wrong.'
		);
		expect(() => {
			correctRecord(boards('asha'), { recordId: 'home', field: 'value', value: '430000', seen: '415000' }, at);
		}).toThrow('only an admin can correct a figure.');
	});

	it('MA-217 AC3: a rate, a date, a number of shares and a principal, each saved with what follows', () => {
		const h = boards();
		correctRecord(h, { recordId: 'sbi_fd', field: 'rate', value: '7.25', seen: '7.1' }, at);
		let s = buildAssetSheet(h, 'sbi_fd', 'GBP');
		expect(section(s, 'stats', 1)?.stats[1]?.text).toBe('7.25%');
		expect([s.saved?.audit, s.saved?.follow]).toEqual([
			'Audit · Fixed deposit · SBI · rate 7.1% → 7.25% · Arun · Mon 26 Oct 09:52 · in place',
			'The maturity value and the value today follow, the engine’s figures.'
		]);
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
		expect(s.saved?.audit).toContain('units 24.0506 → 25.0506 · Arun');
		expect(s.saved?.follow).toBe('The value follows at the same price, the engine’s figure.');
		correctRecord(h, { recordId: 'hdfc', field: 'rate', value: '8.25', seen: '8.5' }, at);
		expect(h.debts.find((d) => d.id === 'hdfc')?.rate).toBe(0.0825);
	});
});
