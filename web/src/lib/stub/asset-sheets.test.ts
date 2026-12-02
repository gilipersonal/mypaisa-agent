import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { StubHousehold, type StubAsset } from './household.ts';
import { correctRecord } from './record-correct.ts';
import { monzoSavings } from './records.ts';

const amount = (f: Fig | undefined) => (f ? `${f.currency} ${f.amount}` : undefined);
const section = <K extends SheetSection['kind']>(s: RecordSheet, kind: K, n = 0) =>
	s.sections.filter((x): x is Extract<SheetSection, { kind: K }> => x.kind === kind)[n];
const stats = (s: RecordSheet, n = 0) =>
	section(s, 'stats', n)?.stats.map((x) => [x.label, amount(x.fig) ?? x.text, x.note]);
const at = new Date(2026, 9, 26, 9, 52);
const HEADS = ['GBP', 'INR', 'USD', 'EUR'] as const;

describe('every asset’s sheet', () => {
	it('MA-217 AC2: each record’s sheet shows its own value first, and the head’s currency beside it only when they differ', () => {
		const h = new StubHousehold();
		for (const a of h.assets) {
			for (const head of HEADS) {
				const s = buildAssetSheet(h, a.id, head);
				expect(s.missing).toBeUndefined();
				expect(s.value.currency).toBe(a.ccy);
				expect(s.alt === undefined).toBe(a.ccy === head);
				expect(s.over.endsWith(a.owners.length > 1 ? 'half each' : '’s')).toBe(true);
				expect(s.sections.length).toBeGreaterThan(0);
				expect([s.ask, s.update]).toEqual([`Ask about ${s.title}`, `Update ${s.title}`]);
			}
		}
	});

	it('MA-217 AC3: a member who is not an admin is offered no figure to correct on any sheet', () => {
		const h = new StubHousehold({ me: 'asha' });
		for (const a of h.assets) {
			const s = buildAssetSheet(h, a.id, 'GBP');
			const edits = s.sections.flatMap((x) => (x.kind === 'stats' ? x.stats.filter((st) => st.edit) : []));
			expect([s.admin, s.valueEdit, edits]).toEqual([false, undefined, []]);
		}
	});

	it('MA-217 AC2: in dollars the fund’s figures read “In dollars”; in rupees, a rupee fund has nothing beside it', () => {
		const h = new StubHousehold();
		expect(stats(buildAssetSheet(h, 'ppfas', 'USD'))?.[3]?.[0]).toBe('In dollars');
		expect(stats(buildAssetSheet(h, 'ppfas', 'EUR'))?.[3]?.[0]).toBe('In euros');
		const inr = buildAssetSheet(h, 'ppfas', 'INR');
		expect([section(inr, 'stats')?.cols, stats(inr)?.length]).toEqual([3, 3]);
		expect(section(inr, 'events')?.rows[0]?.sub).toBeUndefined();
		expect(stats(buildAssetSheet(h, 'sbi_fd', 'INR'))?.[0]).toEqual(['At maturity', 'INR 617538', 'the engine’s']);
	});

	it('MA-217 AC2: the fixed-rate saver, the PPF and the LIC policy show their terms and when they mature', () => {
		const h = new StubHousehold();
		const saver = buildAssetSheet(h, 'saver', 'GBP');
		expect(saver.chips.map((c) => c.text)).toEqual(['Locked until Mon 14 Dec 2026']);
		expect(stats(saver)).toEqual([
			['At maturity', 'GBP 10460', 'the engine’s'],
			['Rate', '4.6%', 'a year'],
			['Matures', 'Mon 14 Dec 2026', 'within the year'],
			['Whose', 'Asha’s', 'all of it']
		]);
		expect(section(saver, 'callout')).toEqual({
			kind: 'callout',
			tone: 'ask',
			title: 'Still to be asked',
			text: 'Renew it, or pay it out: nothing is decided yet. MyPaisa asks Asha on the day, Mon 14 Dec 2026.'
		});
		const ppf = buildAssetSheet(h, 'ppf', 'GBP');
		expect(stats(ppf)).toEqual([
			['Rate', '7.1%', 'a year, credited each 31 Mar'],
			['Matures', 'Mon 31 Mar 2031', 'MyPaisa asks on the day'],
			['Whose', 'Arun’s', 'all of it']
		]);
		expect(section(ppf, 'callout')).toBeUndefined();
		const lic = buildAssetSheet(h, 'lic', 'GBP');
		expect(stats(lic)).toEqual([
			['Sum assured', 'INR 1000000', 'paid at maturity'],
			['Premium', 'INR 42000', 'next Sun 28 Mar 2027'],
			['Matures', 'Fri 28 Mar 2031', 'MyPaisa asks on the day'],
			['Value', 'INR 340000', 'surrender value'],
			['Whose', 'Asha’s', 'all of it']
		]);
		expect(section(lic, 'stats')?.stats[1]?.fig?.post).toBe(' a year');
		expect(section(lic, 'files')?.empty).toBe(
			'No files yet. A statement sent in the chat is kept with this record, and opens from here.'
		);
	});

	it('MA-217 AC2: holdings say units × NAV or shares × price, and only shares or units can be corrected', () => {
		const h = new StubHousehold();
		const balanced = buildAssetSheet(h, 'balanced', 'GBP');
		expect([balanced.line, balanced.secret]).toEqual([
			'1234.518 units × £18.57, the NAV at the Fri 23 Oct close.',
			'1234.518'
		]);
		expect(stats(balanced)).toEqual([
			['Units', '1234.518', 'in the ISA'],
			['NAV', 'GBP 18.57', 'the Fri 23 Oct close'],
			['Whose', 'Arun’s', 'all of it']
		]);
		expect(section(balanced, 'stats')?.aside).toBe('tap the units to correct them');
		const infosys = buildAssetSheet(h, 'infosys', 'GBP');
		expect(infosys.line).toBe('120 shares × ₹1,480.50, the price at the Fri 23 Oct close.');
		expect(stats(infosys)?.[0]).toEqual(['Shares', '120', 'in the Demat · Zerodha']);
		const robotics = buildAssetSheet(h, 'robotics', 'GBP');
		expect(stats(robotics)?.[0]?.[2]).toBe('in the general investment account');
		expect(section(robotics, 'events')?.rows[0]?.note).toBe('24.0506 shares × £12.64');
		// A close behind is only the London-listed three: the fund priced by its NAV is not.
		expect(buildAssetSheet(h, 'balanced', 'GBP', true).chips.map((c) => c.text)).toEqual(['Liquid']);
	});

	it('MA-217 AC2: the Pune flat, its loan, and a valuation overdue; Asha’s SIPP; the pot and the NRE account', () => {
		const h = new StubHousehold();
		const pune = buildAssetSheet(h, 'pune', 'GBP');
		expect(pune.chips.map((c) => c.text)).toEqual(['Locked', 'Valuation overdue since 15 Jul']);
		expect(stats(pune)?.slice(2)).toEqual([
			['Loan on it', 'INR 1513257', 'HDFC, Arun’s'],
			['Equity', 'INR 9486743', 'value less the mortgage'],
			['Each half', 'INR 5500000', 'Arun’s and Asha’s'],
			['Last valued', 'Thu 15 Jan', 'overdue since Wed 15 Jul']
		]);
		expect(pune.valueEdit?.lead).toBe('₹');
		const sipp = buildAssetSheet(h, 'sipp_asha', 'GBP');
		expect(stats(sipp)?.[0]).toEqual(['Unlocks', 'At 57', 'in 2050, when Asha is 57']);
		const pot = buildAssetSheet(h, 'pot', 'GBP');
		expect(stats(pot)).toEqual([
			['Access', 'A pot', 'liquid now'],
			['Whose', 'Arun and Asha, half each', 'shared']
		]);
		expect(section(pot, 'events')?.rows.map((r) => [r.title, amount(r.fig)])).toEqual([
			['Balance on record', 'GBP 181']
		]);
		expect(pot.valueNote).toBe('as recorded');
		expect(stats(buildAssetSheet(h, 'nre', 'GBP'))?.[0]).toEqual(['Access', 'Instant', 'liquid now']);
	});

	it('MA-217 AC2: a record the figure set does not draw still has a sheet, with no line where there is one value', () => {
		const h = new StubHousehold();
		const bond: StubAsset = {
			id: 'bond',
			kind: 'bond',
			name: 'Savings bond',
			country: 'UK',
			ccy: 'USD',
			owners: [
				['arun', 60],
				['asha', 40]
			],
			value: 2000,
			liquidity: 'locked',
			xirr: null,
			xirr_note: 'no history yet'
		};
		h.add(bond, at, 'confirmed in the chat');
		const s = buildAssetSheet(h, 'bond', 'GBP');
		expect([s.over, s.sub, amount(s.alt)]).toEqual(['Bond · UK · Arun and Asha', 'Locked · UK', 'GBP 1538']);
		expect(stats(s)).toEqual([
			['XIRR', 'Not yet', 'no history yet'],
			['Whose', 'Arun and Asha', 'shared']
		]);
		expect(s.sections[0]?.kind).toBe('single');
	});
});

describe('what a correction leaves on the sheet', () => {
	it('MA-217 AC3: the price paid, a pension’s value and the shares, each saved with its audit line', () => {
		const h = new StubHousehold();
		h.add(monzoSavings('5000', 'arun'), new Date(2026, 9, 26, 9, 41), 'confirmed in the chat');
		correctRecord(h, { recordId: 'home', field: 'bought', value: '335000', seen: '330000' }, at);
		const home = buildAssetSheet(h, 'home', 'GBP');
		expect(home.saved).toMatchObject({ at: 'section', section: 1 });
		expect([home.saved?.audit, home.saved?.follow]).toEqual([
			'Audit · Home, Reading · bought for £330,000 → £335,000 · Arun · Mon 26 Oct 09:52 · in place',
			'The gain on paper follows.'
		]);
		expect(stats(home)?.[0]?.[1]).toBe('GBP 335000');
		correctRecord(h, { recordId: 'pension_arun', field: 'value', value: '90,000', seen: '86400' }, at);
		const pension = buildAssetSheet(h, 'pension_arun', 'GBP');
		expect([pension.saved?.audit, pension.saved?.follow]).toEqual([
			'Audit · Workplace pension · Aviva · value £86,400 → £90,000 · Arun · Mon 26 Oct 09:52 · in place',
			'Net worth is now £448,551, the engine’s figure.'
		]);
		expect(section(pension, 'stats')?.aside).toBe('after the correction');
		correctRecord(h, { recordId: 'monzo_savings', field: 'value', value: '5500', seen: '5000' }, at);
		expect(section(buildAssetSheet(h, 'monzo_savings', 'GBP'), 'stats')?.aside).toBe('after the correction');
		correctRecord(h, { recordId: 'pune', field: 'value', value: '1,15,00,000', seen: '11000000' }, at);
		const pune = buildAssetSheet(h, 'pune', 'GBP');
		expect(pune.chips.map((c) => c.text)).toEqual(['Locked', 'Valuation check-in answered']);
		expect(stats(pune)?.find((x) => x[0] === 'Gain on paper')).toEqual([
			'Gain on paper',
			'INR 5000000',
			'▲ 76.9% on the price'
		]);
	});

	it('MA-217 AC3: a price paid above the value shows a loss on paper', () => {
		const h = new StubHousehold();
		correctRecord(h, { recordId: 'home', field: 'bought', value: '450000', seen: '330000' }, at);
		const gain = section(buildAssetSheet(h, 'home', 'GBP'), 'stats')?.stats[1];
		expect([gain?.fig?.pre, gain?.up, gain?.note]).toEqual(['▼ ', false, '▼ 7.8% on the price']);
	});
});
