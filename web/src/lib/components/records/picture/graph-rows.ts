/** The few rows of each tile round a graph (MA-489), in fewer words than their own list has. An amount stays a figure. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { GrewPoint, GrewSection } from '#lib/wealth/pension.ts';
import type { ChartTick, InsidePart } from '#lib/wealth/records.ts';

/** The pattern a part of an account wears in its column and its row; cash is an outline. */
export const swatchOf = (part: Pick<InsidePart, 'name'>, i: number): string =>
	part.name.startsWith('Cash') ? 'shc' : `sh${String(i % 4)}`;

/** "£500 a month, 18 times" as "£500 × 18 months". */
export const runTitle = (title: readonly Bit[]): Bit[] =>
	title.map((b) => (b.text ? { ...b, text: b.text.replace(/ a month, (\d+) times/, ' × $1 months') } : b));

/** "Tue 1 Jul 2025 to Tue 1 Dec 2026" as "Jul 2025 to Dec 2026"; one day loses only its weekday. */
export function runDays(note: string): string {
	const ends = note.split(' to ');
	const [a, b] = ends.map(monthOnly);
	return ends.length === 2 && a && b ? `${a} to ${b}` : dayOnly(note);
}

/** "Mon 21 Dec 2026" as "21 Dec 2026", and in short as "21 Dec". */
export const dayOnly = (label: string): string => label.replace(/^[A-Z][a-z]{2} (?=\d)/, '');
export const dayShort = (label: string): string =>
	label.includes(' to ') ? runDays(label) : dayOnly(label).replace(/ \d{4}$/, '');

/** "Thu 23 Dec 2021" as "Dec 2021". */
export const monthOnly = (label: string): string => label.split(' ').slice(-2).join(' ');

/** The range that reaches back the furthest: it holds every value on record that the others do. */
export function widestOf(section: GrewSection): GrewSection['ranges'][number] | undefined {
	const on = section.ranges.filter((r) => r.off === undefined && r.points.length > 0);
	return on.reduce<(typeof on)[number] | undefined>(
		(a, b) => ((a?.points[0]?.day ?? '9') <= (b.points[0]?.day ?? '9') ? a : b),
		undefined
	);
}

/** Every value on record, oldest first. */
export const valuesOf = (section: GrewSection): readonly GrewPoint[] => widestOf(section)?.points ?? [];

/** Whether a value stands on the day of the year the newest does, where one year ends and the next begins. */
export const onTheYear = (point: GrewPoint, newest: GrewPoint | undefined): boolean =>
	point.day.slice(5) === newest?.day.slice(5);

/** The least two lines of a scale stand apart, as a part of the plot: their labels are 16 px tall. */
const APART = 0.115;

/** A scale's lines on another scale, `up` it: those on the plot, and none so near the one under it that they touch. */
export function linesOn(ys: readonly ChartTick[], up: (y: number) => number): ChartTick[] {
	const out: ChartTick[] = [];
	for (const y of ys) {
		const at = up(y.at);
		const under = out.at(-1);
		if (at >= -0.001 && at <= 1 && (under === undefined || at - under.at >= APART)) out.push({ ...y, at });
	}
	return out;
}
