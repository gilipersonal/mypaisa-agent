import { describe, expect, test } from 'vitest';
import type { Shape } from '#lib/world/flat/pen.ts';
import type { InvestmentLook } from '../gain.ts';
import { PicPen } from '../pen.ts';
import { FLAT_MARKET_HALL, INVESTMENTS } from './investments.ts';

const PICTURES = { ...INVESTMENTS, hall: FLAT_MARKET_HALL };
type Name = keyof typeof PICTURES;
const NAMES = Object.keys(PICTURES) as Name[];

const all = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((s) => [s, ...all(s.kids)]);
interface Paper {
	night?: boolean;
	small?: boolean;
}
function drawn(name: Name, o: InvestmentLook = {}, { night = false, small = false }: Paper = {}): Shape[] {
	const pen = new PicPen({ tone: 'c4', night, small });
	PICTURES[name](pen, o);
	return pen.shapes;
}
const PAPERS: readonly Paper[] = [{}, { small: true }, { night: true }, { night: true, small: true }];

const number = (v: unknown): number => Number(v);
/** What a filled shape covers; a curve is read by its ends, which is enough to tell more from less. */
function covers({ tag, at }: Shape): number {
	if (tag === 'rect') return number(at.width) * number(at.height);
	const corners = [...String(at.d).matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
	return Math.abs(
		corners.reduce((sum, [x = 0, y = 0], i) => {
			const [nx = 0, ny = 0] = corners[(i + 1) % corners.length] ?? [];
			return sum + (x * ny - nx * y) / 2;
		}, 0)
	);
}
function isGreen({ at }: Shape): boolean {
	const fill = String(at.fill);
	if (!fill.startsWith('#')) return false;
	const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16));
	return g > r + 12 && g > b + 12;
}
const green = (name: Name, o: InvestmentLook, paper?: Paper): number =>
	all(drawn(name, o, paper))
		.filter(isGreen)
		.reduce((sum, shape) => sum + covers(shape), 0);

describe.each(NAMES)('MA-503: %s drawn flat', (name) => {
	test.each(PAPERS)('is green for what rose, and for nothing else: %o', (paper) => {
		expect(green(name, { up: 0.9 }, paper)).toBeGreaterThan(green(name, { up: 0.3 }, paper));
		expect(green(name, { up: 0.3 }, paper)).toBeGreaterThan(0);
		for (const o of [{}, { up: 0, down: 0.3 }, { hidden: true, up: 0.4 }, { hidden: false }])
			expect(green(name, o, paper)).toBe(0);
	});
	test.each(PAPERS)(
		'stands apart when it has no gain on record, when it fell and when nothing is left: %o',
		(paper) => {
			const looks: InvestmentLook[] = [{}, { hidden: false }, { down: 0.4 }, { down: 0.4, empty: true }];
			const made = looks.map((o) => JSON.stringify(drawn(name, o, paper)));
			for (const one of made) expect(one).not.toMatch(/NaN|undefined|null|Infinity/);
			/* Metal is metal whatever is known of it, and a basket of nothing is still the basket. */
			expect(new Set(made).size).toBeGreaterThanOrEqual(['share', 'investment_account', 'hall'].includes(name) ? 4 : 3);
		}
	);
});

const TALL: readonly Name[] = ['share', 'etf', 'commodity', 'investment_account', 'hall'];
test.each(TALL)('MA-503: a %s makes room for the frame of a great fall, and for none it does not need', (name) => {
	const scale = (down: number): number => {
		const transform = String(drawn(name, { down })[0]?.at.transform ?? 'scale(1)');
		return Number(/scale\(([\d.]+)\)/.exec(transform)?.[1]);
	};
	expect(scale(0.9)).toBeLessThan(0.8);
	expect(scale(1.2)).toBeLessThan(scale(0.9));
	expect(scale(0)).toBe(1);
});

test('MA-503: metal is gold, or silver when it says so', () => {
	for (const night of [false, true])
		expect(drawn('commodity', { form: 'silver' }, { night })).not.toEqual(drawn('commodity', {}, { night }));
});
test('MA-503: an account shows one more for one more thing it holds', () => {
	for (const name of ['investment_account', 'hall'] as const) {
		const count = (n: number): number => all(drawn(name, { n })).length;
		expect(count(3) - count(2)).toBeGreaterThan(0);
		expect(count(4) - count(3)).toBe(count(3) - count(2));
		expect(drawn(name, { n: 4, hidden: true })).toEqual(drawn(name, { hidden: true }));
	}
});
