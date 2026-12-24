// MA-473: where each part of a record's page goes, on every document the backend writes: nothing is lost or drawn twice.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import { hasTrail, inOneColumn, onTwoSides, type Part } from './sides.ts';

const GOLDEN = fileURLToPath(new URL('../../../../../backend/tests/golden/', import.meta.url));
const SHEETS = ['assets', 'debts', 'pensions', 'investments'].flatMap((folder) =>
	readdirSync(`${GOLDEN}${folder}`)
		.filter((f) => f.endsWith('.json'))
		.map((f) => ({
			name: `${folder}/${f}`,
			sheet: JSON.parse(readFileSync(`${GOLDEN}${folder}/${f}`, 'utf8')) as unknown
		}))
		.filter(
			(d): d is { name: string; sheet: RecordSheet } =>
				typeof d.sheet === 'object' &&
				d.sheet !== null &&
				'sections' in d.sheet &&
				'value' in d.sheet &&
				'over' in d.sheet
		)
);
const kindsOf = (sheet: RecordSheet, parts: readonly Part[]) =>
	parts.map((p) => (p === 'trail' ? p : sheet.sections[p]?.kind));
const section = (kind: SheetSection['kind']) => ({ kind }) as unknown as SheetSection;
const sheetOf = (kinds: SheetSection['kind'][], trail?: 'drawn' | 'what-if') =>
	({
		sections: kinds.map(section),
		...(trail ? { trail: trail === 'drawn' ? { steps: {} } : {} } : {})
	}) as unknown as RecordSheet;

describe('MA-473 AC1: a record on two sides', () => {
	it('MA-473 AC1: the documents are read: assets, debts, pensions and investments', () => {
		expect(SHEETS.length).toBeGreaterThan(60);
		for (const folder of ['assets', 'debts', 'pensions', 'investments'])
			expect(
				SHEETS.some((s) => s.name.startsWith(folder)),
				folder
			).toBe(true);
	});

	it.each(SHEETS)('MA-473 AC1: $name has every part once, in its order, and neither side bare', ({ sheet }) => {
		const { left, right } = onTwoSides(sheet);
		const all = inOneColumn(sheet);
		expect([...left, ...right].sort()).toEqual([...all].sort());
		expect(new Set([...left, ...right]).size).toBe(all.length);
		if (all.length > 1) expect([left.length > 0, right.length > 0]).toEqual([true, true]);
		expect(kindsOf(sheet, left)).not.toContain('details');
		expect(kindsOf(sheet, left)).not.toContain('files');
		for (const kind of ['chart', 'curve', 'grew', 'ledger', 'events', 'trail'] as const)
			expect(kindsOf(sheet, right)).not.toContain(kind);
	});

	it('MA-473 AC4: one column keeps today’s order: a drawn trail first and no “one value” line, a what-if last', () => {
		const drawn = sheetOf(['single', 'stats', 'details'], 'drawn');
		expect(hasTrail(drawn)).toBe(true);
		expect(kindsOf(drawn, inOneColumn(drawn))).toEqual(['trail', 'stats', 'details']);
		const whatIf = sheetOf(['grew', 'details'], 'what-if');
		expect(hasTrail(whatIf)).toBe(false);
		expect(kindsOf(whatIf, inOneColumn(whatIf))).toEqual(['grew', 'details', 'trail']);
		const plain = sheetOf(['chart', 'stats']);
		expect(inOneColumn(plain)).toEqual([0, 1]);
	});

	it('MA-473 AC3: a record with nothing drawn has its figures on the wide side, its details and files at the right', () => {
		const cash = sheetOf(['single', 'stats', 'events', 'details', 'files']);
		const { left, right } = onTwoSides(cash);
		expect([kindsOf(cash, left), kindsOf(cash, right)]).toEqual([
			['single', 'stats', 'events'],
			['details', 'files']
		]);
		const loan = sheetOf(['chart', 'stats', 'events', 'details', 'files']);
		expect([kindsOf(loan, onTwoSides(loan).left), kindsOf(loan, onTwoSides(loan).right)]).toEqual([
			['chart', 'events'],
			['stats', 'details', 'files']
		]);
		const traced = sheetOf(['returns', 'inside', 'details'], 'drawn');
		expect(kindsOf(traced, onTwoSides(traced).left)).toEqual(['trail']);
		const nothing = sheetOf(['details', 'files']);
		expect(kindsOf(nothing, onTwoSides(nothing).left)).toEqual([]);
	});
});
