import { describe, expect, it } from 'vitest';
import type { Shape } from '#lib/world/flat/pen.ts';
import { PicPen } from '../pen.ts';
import type { Look } from '../types.ts';
import { DEPOSITS } from './deposits.ts';
import { flatOf } from './pictures.ts';

type Own = keyof typeof DEPOSITS;
const WHATS = Object.keys(DEPOSITS) as Own[];
const GOLD = new PicPen({ tone: 'c5', night: false, small: false }).c('gold');
const SIZES = [false, true] as const;

const all = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((s) => [s, ...all(s.kids)]);
const draw = (what: Own, look: Look, small = false): Shape[] => all(flatOf(what, { ...look, night: false, small }));
/** What is painted gold, filled or as a line. */
const gold = (shapes: readonly Shape[]): string[] =>
	shapes.filter(({ at }) => at.fill === GOLD || at.stroke === GOLD).map((shape) => JSON.stringify(shape.at));

describe.each(WHATS)('MA-503: the flat %s', (what) => {
	it.each(SIZES)('adds gold for a term that runs, and none where it is not on record: small %s', (small) => {
		const bare = gold(draw(what, {}, small));
		expect(gold(draw(what, { full: 0 }, small))).toEqual(bare);
		const said = [0.3, 0.7, 1].map((full) => gold(draw(what, { full }, small)));
		for (const one of said) expect(one.length).toBeGreaterThan(bare.length);
		expect(new Set(said.map((one) => one.join())).size).toBe(3);
	});

	it.each(SIZES)('wears a padlock only while it is locked: small %s', (small) => {
		const [free, locked] = [draw(what, {}, small), draw(what, { lock: true }, small)];
		/* The passbook is strapped and locked already. */
		expect(locked.length - free.length).toBe(what === 'ppf' ? 0 : 5);
	});

	it.each(SIZES)('makes room for its flag when it pays within the month: small %s', (small) => {
		const flown = draw(what, { soon: true }, small);
		expect(flown.length).toBe(draw(what, {}, small).length + 3);
		expect(flown[0]?.at.transform).toBe('scale(.84)');
		expect(flown.at(-1)?.at.fill).toBe(GOLD);
	});

	it('has fewer shapes when it is small', () => {
		const look = { full: 0.4, lock: true, soon: true };
		expect(draw(what, look, true).length).toBeLessThan(draw(what, look).length);
	});
});

it('MA-503: a ring covers as much of its round as has gone', () => {
	/* The gold is an outline that ends where the term has got to: at a quarter, straight to the right. */
	const [ring] = draw('fixed_saver', { full: 0.25 }).filter(({ at }) => at.fill === GOLD);
	expect(ring?.at.d).toBe('M0 -60A16 16 0 0 1 16 -44L10.4 -44A10.4 10.4 0 0 0 0 -54.4Z');
});
it('MA-503: the calendar has a coin for each twelfth of its term', () => {
	const coins = (full: number): number =>
		draw('mis', { full }).filter(({ tag, at }) => tag === 'ellipse' && at.fill === GOLD).length;
	expect([0, 0.25, 0.5, 1].map(coins)).toEqual([0, 3, 6, 12]);
});
it('MA-503: the passbook’s hoop stands open once it can be reached', () => {
	expect(draw('ppf', { lock: false })).not.toEqual(draw('ppf', { lock: true }));
});
