/** What a graph and the columns at its end are drawn from (MA-489). No amount is read here. */
import type { GrewPoint, GrewSection } from '#lib/wealth/pension.ts';
import type { InsidePart } from '#lib/wealth/records.ts';

/** The pattern a part of an account wears in its column; cash is an outline. */
export const swatchOf = (part: Pick<InsidePart, 'name'>, i: number): string =>
	part.name.startsWith('Cash') ? 'shc' : `sh${String(i % 4)}`;

/** The range that reaches back the furthest: it holds every value on record that the others do. */
export function widestOf(section: Pick<GrewSection, 'ranges'>): GrewSection['ranges'][number] | undefined {
	const on = section.ranges.filter((r) => r.off === undefined && r.points.length > 0);
	return on.reduce<(typeof on)[number] | undefined>(
		(a, b) => ((a?.points[0]?.day ?? '9') <= (b.points[0]?.day ?? '9') ? a : b),
		undefined
	);
}

/** Every value on record, oldest first. */
export const valuesOf = (section: Pick<GrewSection, 'ranges'>): readonly GrewPoint[] => widestOf(section)?.points ?? [];
