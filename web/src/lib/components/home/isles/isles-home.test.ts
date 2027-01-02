// MA-497, MA-504: when each loan of Home goes and what is said of it, and the month on its way to another. The page they
// are drawn on is `house/house.test.ts`'s.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { homeSeam } from '#lib/api/wealth-api.ts';
import type { HomeLoan, HomeMonths } from '#lib/wealth/home.ts';
import { Glide, GLIDE_MS } from './glide.svelte.ts';
import { endsOf, namesOf, nextEnd, oweTitle, restOf } from './sky.ts';

const FILE = '../../../../../../backend/tests/golden/home-page/v5.akash.household.GBP.json';
const { page } = homeSeam(
	JSON.parse(readFileSync(fileURLToPath(new URL(FILE, import.meta.url)), 'utf8')) as components['schemas']['Home']
);
if (!page) throw new Error('no page');
const v5: HomeMonths = page;

describe('MA-497: what goes when', () => {
	const ends = endsOf(v5.loans);
	it('MA-497: the months a loan goes, soonest first, two in one month together', () => {
		expect(ends.map((e) => e.at)).toEqual([...new Set(ends.map((e) => e.at))].sort((a, b) => a - b));
		expect(ends.find((e) => e.at === 9)?.loans).toHaveLength(2);
		expect(nextEnd(ends, 3)?.at).toBe(9);
		expect(nextEnd(ends, 226)).toBeUndefined();
	});
	it('MA-497: the names of one, two and more', () => {
		const of = (...names: string[]) => names.map((short) => ({ short }) as HomeLoan);
		expect(namesOf(of('Car'))).toBe('Car');
		expect(namesOf(of('Car', 'Home'))).toBe('Car and Home');
		expect(namesOf(of('Car', 'Home', 'Card', 'Phone'))).toBe('Car, Home and 2 more');
	});
	it('MA-497: with nothing owed, or no end worked out, it says so', () => {
		const bare = { ...v5, noneText: undefined, staysText: undefined, line: undefined } as unknown as HomeMonths;
		expect(restOf({ ...bare, debt: 'none' })).toBe('Nothing is owed');
		expect(restOf({ ...bare, debt: 'stays' })).toBe('No end worked out yet');
		expect(restOf(bare)).toBe('');
		expect(restOf(v5)).toBe(v5.line?.clearText);
	});
	it('MA-497: what is owed is called as what is owned is', () => {
		expect(oweTitle(v5)).toBe('What we owe');
		const [all, ...rest] = v5.picks;
		const called = (title: string) =>
			oweTitle({ ...v5, picks: all ? [{ ...all, own: { ...all.own, title } }, ...rest] : [] });
		expect(called('What Mani owns')).toBe('What Mani owes');
		expect(called('Everything')).toBe('What is owed');
	});
});

describe('MA-497: the month on its way', () => {
	function stage(reduced = false) {
		let step: ((t: number) => void) | undefined;
		const cancel = vi.fn(() => {
			step = undefined;
		});
		const glide = new Glide(0, () => ({
			reduced: () => reduced,
			frame: (s) => {
				step = s;
				return 1;
			},
			cancel
		}));
		return { glide, cancel, at: (t: number) => step?.(t) };
	}
	it('MA-497: it glides to a month pressed for, slow at both ends, and lands on it', () => {
		const { glide, at } = stage();
		glide.to(100, false);
		at(0);
		expect(glide.at).toBe(0);
		at(GLIDE_MS / 2);
		expect(glide.at).toBeCloseTo(50);
		at(GLIDE_MS * 0.9);
		expect(glide.at).toBeLessThan(100);
		at(GLIDE_MS);
		expect(glide.at).toBe(100);
	});
	it('MA-504: the last month is further off, and is given longer', () => {
		const { glide, at } = stage();
		glide.to(100, false, GLIDE_MS * 2);
		at(0);
		at(GLIDE_MS);
		expect(glide.at).toBeCloseTo(50);
	});
	it('MA-497: under a hand, one month along and under Reduce Motion it is there at once', () => {
		const { glide } = stage();
		glide.to(60, true);
		expect(glide.at).toBe(60);
		glide.to(61, false);
		expect(glide.at).toBe(61);
		const calm = stage(true).glide;
		calm.to(200, false);
		expect(calm.at).toBe(200);
	});
	it('MA-497: another month asked for on the way starts from where it is, and the same one does not start again', () => {
		const { glide, at, cancel } = stage();
		glide.to(100, false);
		at(0);
		at(GLIDE_MS / 2);
		glide.to(100, false);
		expect(cancel).not.toHaveBeenCalled();
		glide.to(0, false);
		expect(cancel).toHaveBeenCalledOnce();
		at(0);
		expect(glide.at).toBeCloseTo(50);
	});
});
