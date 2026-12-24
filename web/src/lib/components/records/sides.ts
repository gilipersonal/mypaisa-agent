/** Where each part of a record's page goes when the page has two sides (MA-473, 1a): what it did at the left (its graph,
 * its money trail, its payments and events), what it is at the right (its figures, its details, its files). The parts keep
 * their order within a side, and in one column they keep the order the api sends. */
import type { RecordSheet, SheetSection } from '#lib/wealth/records.ts';

/** A part of the page: a section, by its place in the sheet, or the money trail with its what-if. */
export type Part = number | 'trail';

const RIGHT: ReadonlySet<SheetSection['kind']> = new Set([
	'stats',
	'returns',
	'inside',
	'maturity',
	'details',
	'files'
] as const);

type Parts = Pick<RecordSheet, 'sections' | 'trail'>;

/** Whether it has a money trail: a home, a pension or cash has only its what-if (MA-469). */
export function hasTrail(sheet: Pick<RecordSheet, 'trail'>): boolean {
	return sheet.trail?.steps !== undefined || sheet.trail?.gap !== undefined;
}

/** Every part in one column: the money trail first, or its what-if last, and no "one value so far" where the trail says
 * it. */
export function inOneColumn(sheet: Parts): Part[] {
	const drawn = hasTrail(sheet);
	const sections = sheet.sections.flatMap((s, i) => (drawn && s.kind === 'single' ? [] : [i]));
	if (!sheet.trail) return sections;
	return drawn ? ['trail', ...sections] : [...sections, 'trail'];
}

/** Parts that are only words and lines: beside nothing but these the wide side would stand all but bare. */
const PLAIN: ReadonlySet<SheetSection['kind']> = new Set(['single', 'callout', 'events'] as const);
/** A record's own figures. */
const FIGURES: ReadonlySet<SheetSection['kind']> = new Set(['stats', 'returns', 'maturity'] as const);

/** The same parts on two sides. A record with nothing drawn yet (most cash, shares and deposits) has its figures on the
 * wide side as well, so its details and files alone stand at the right. */
export function onTwoSides(sheet: Parts): { left: Part[]; right: Part[] } {
	const all = inOneColumn(sheet);
	const isIn = (p: Part, kinds: ReadonlySet<SheetSection['kind']>) => {
		const kind = p === 'trail' ? undefined : sheet.sections[p]?.kind;
		return kind !== undefined && kinds.has(kind);
	};
	const plain = all.every((p) => isIn(p, RIGHT) || isIn(p, PLAIN));
	const atRight = (p: Part) => isIn(p, RIGHT) && !(plain && isIn(p, FIGURES));
	return { left: all.filter((p) => !atRight(p)), right: all.filter(atRight) };
}
