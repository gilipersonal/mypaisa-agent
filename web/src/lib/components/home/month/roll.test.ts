// MA-477: owed and net worth roll to another month's together in about 300 ms, and simply change under Reduce Motion.
// MA-492: only the digits that change roll.
import { describe, expect, it, vi } from 'vitest';
import type { Decimal } from '#lib/formatting/money.ts';
import { TURN_MS, digitsAt, rollTo } from './roll.ts';

/** A clock a test turns by hand. */
function clock(reduced = false) {
	const waiting = new Map<number, (t: number) => void>();
	let id = 0;
	return {
		env: {
			reduced: () => reduced,
			frame: (step: (t: number) => void) => {
				waiting.set(++id, step);
				return id;
			},
			cancel: (n: number) => {
				waiting.delete(n);
			}
		},
		waiting,
		turn: (t: number) => {
			const now = [...waiting.values()];
			waiting.clear();
			for (const step of now) step(t);
		}
	};
}
const FROM: Decimal[] = ['319303', '859224'];
const TO: Decimal[] = ['250121', '928406'];

describe('MA-477: the figures roll', () => {
	it('MA-477 AC3: each goes from where it stood towards the month picked, then gives way to the month’s own', () => {
		const { env, waiting, turn } = clock();
		const show = vi.fn<(figures: readonly Decimal[] | undefined) => void>();
		rollTo(FROM, TO, show, env);
		expect(show).toHaveBeenLastCalledWith(FROM);
		turn(1000);
		turn(1000 + TURN_MS / 2);
		expect(show.mock.lastCall?.[0]).toEqual([digitsAt('319303', '250121', 0.5), digitsAt('859224', '928406', 0.5)]);
		turn(1000 + TURN_MS);
		expect(show).toHaveBeenLastCalledWith(undefined);
		expect(waiting.size).toBe(0);
	});

	it('MA-477 AC3: under Reduce Motion they simply change, and the same figures never roll', () => {
		for (const [from, reduced] of [
			[FROM, true],
			[TO, false]
		] as const) {
			const { env, waiting } = clock(reduced);
			const show = vi.fn();
			rollTo(from, TO, show, env)();
			expect(show).toHaveBeenCalledExactlyOnceWith(undefined);
			expect(waiting.size).toBe(0);
		}
	});

	it('MA-477 AC3: stopped, it asks for no more frames', () => {
		const { env, waiting, turn } = clock();
		const show = vi.fn();
		const stop = rollTo(FROM, TO, show, env);
		turn(0);
		stop();
		expect(waiting.size).toBe(0);
	});

	it('MA-477 AC3: a figure with nowhere to roll from stands at its own', () => {
		const { env, turn } = clock();
		const show = vi.fn<(figures: readonly Decimal[] | undefined) => void>();
		rollTo(['319303'], TO, show, env);
		turn(0);
		turn(100);
		expect(show.mock.lastCall?.[0]?.[1]).toBe('928406');
	});
});

describe('MA-492: only the digits that change roll', () => {
	const way = (from: Decimal, to: Decimal) => [0, 0.1, 0.25, 0.5, 0.75, 1].map((gone) => digitsAt(from, to, gone));

	it('MA-492 AC2: a digit both figures have in the same place stands still all the way', () => {
		const frames = way('319303', '309343');
		for (const f of frames) expect(f).toMatch(/^3\d93\d3$/);
		expect(frames.map((f) => Number(f.charAt(1)))).toEqual([1, 1, 0, 0, 0, 0]);
		expect(frames.map((f) => Number(f.charAt(4)))).toEqual([0, 1, 2, 4, 4, 4]);
	});

	it('MA-492 AC2: it is as long as it ends from the first frame, and never leads with nought', () => {
		for (const f of way('859224', '1104797')) expect(f).toHaveLength(7);
		for (const f of way('1004797', '859224')) expect(f).toMatch(/^[1-9]\d{5}$/);
		expect(way('5', '0').at(-1)).toBe('0');
	});

	it('MA-492 AC2: a sign and pence are the ones it ends with', () => {
		expect(way('-1200', '-1350.50').map((f) => f.replace(/\d+/, 'n'))).toEqual(Array(6).fill('-n.50'));
		expect(digitsAt('1200', '-1350', 1)).toBe('-1350');
		expect(digitsAt('1200', '', 0.5)).toBe('');
	});
});
